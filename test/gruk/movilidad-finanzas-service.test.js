"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { crearServicio } = require("../../core/movilidad/finanzas.service");
const {
  buildOperationIdentity
} = require("../../core/offline/offlineMovilidadIdentity.contract");

const scope = {
  empresaId: "b".repeat(24),
  sedeId: "c".repeat(24),
  usuarioId: "a".repeat(24),
  moneda: "COP"
};

const ULID = "01ARZ3NDEKTSV4RRFFQ69G5FAV";

// Modelos en memoria con la misma superficie que usa el servicio.
function modelos() {
  const estado = { perfil: null, ingresos: [], gastos: [] };

  const perfil = {
    findOne() { return { lean: async () => estado.perfil }; },
    findOneAndUpdate(_f, update) {
      estado.perfil = { ...(estado.perfil || {}), ...update.$set };
      return { lean: async () => estado.perfil };
    }
  };

  const crearColeccion = (lista, duplicadoPor) => ({
    findOne(filtro) {
      return {
        lean: async () => lista.find(d => d.operationKey && d.operationKey === filtro.operationKey) || null
      };
    },
    async create(doc) {
      if (doc.operationKey && lista.some(d => d.operationKey === doc.operationKey)) {
        const e = new Error("duplicado");
        e.code = 11000;
        throw e;
      }
      lista.push({ ...doc });
      return { toObject: () => ({ ...doc }) };
    },
    find() {
      const consulta = { sort: () => consulta, limit: () => consulta, lean: async () => [...lista] };
      return consulta;
    },
    async aggregate(pipeline) {
      const match = pipeline[0].$match || {};
      let filas = lista;
      if (match.categoria?.$ne) filas = filas.filter(g => g.categoria !== match.categoria.$ne);
      if (match.fecha?.$gte) filas = filas.filter(g => g.fecha >= match.fecha.$gte);
      if (!filas.length) return [];
      if (duplicadoPor === "ingreso") {
        const suma = campo => filas.reduce((s, d) => s + d.distribucion[campo], 0);
        return [{
          cantidad: filas.length,
          total: filas.reduce((s, d) => s + d.montoMinor, 0),
          ganancia: suma("gananciaMinor"),
          dueno: suma("compensacionDuenoMinor"),
          impuestos: suma("impuestosMinor"),
          operacion: suma("operacionMinor")
        }];
      }
      return [{ cantidad: filas.length, total: filas.reduce((s, d) => s + d.valorMinor, 0) }];
    }
  });

  return {
    estado,
    models: {
      MovilidadPerfil: perfil,
      MovilidadIngreso: crearColeccion(estado.ingresos, "ingreso"),
      MovilidadGasto: crearColeccion(estado.gastos, "gasto")
    }
  };
}

const perfilBase = {
  propiedad: "financiado",
  arriendoMensualMinor: 30000000,
  cuotaVehiculoMensualMinor: 45000000,
  liquidacionTerceroMensualMinor: 0,
  saldoPendienteMinor: 0,
  acreedor: "",
  costoRecargaMinor: 1500000,
  kilometrosAutonomia: 120,
  kilometrosMensuales: 3000,
  porcentajes: { gananciaBps: 1000, compensacionDuenoBps: 600, impuestosBps: 600 },
  tarifa: { factorRecogidaBps: 5000, minimaViajeMinor: 0, redondeoMinor: 10000 }
};

test("sin perfil no se puede registrar ingresos", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await assert.rejects(
    s.registrarIngreso(scope, { montoMinor: 100000, tipo: "viaje", descripcion: "" }, null),
    { code: "PERFIL_FINANCIERO_REQUERIDO", estado: 404 }
  );
});

test("guardar perfil rechaza ganancia menor a 10 %", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await assert.rejects(
    s.guardarPerfil(scope, { ...perfilBase, porcentajes: { gananciaBps: 900, compensacionDuenoBps: 600, impuestosBps: 600 } }),
    { code: "GANANCIA_MINIMA_10_POR_CIENTO" }
  );
});

test("registra ingresos, los reparte y la cuenta cuadra al centavo", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  await s.registrarIngreso(scope, { montoMinor: 2000000, tipo: "viaje", descripcion: "" }, null);
  await s.registrarIngreso(scope, { montoMinor: 3333, tipo: "propina", descripcion: "" }, null);
  await s.registrarGasto(scope, { categoria: "mantenimiento", valorMinor: 500000, descripcion: "" }, null);

  const c = await s.obtenerCuenta(scope);
  assert.equal(c.naturaleza, "DISTRIBUCION_VIRTUAL");
  assert.equal(c.totalIngresosMinor, 2003333);
  assert.equal(
    c.saldos.gananciaMinor + c.saldos.compensacionDuenoMinor + c.saldos.impuestosMinor + c.saldos.operacionMinor + c.totalGastosMinor,
    c.totalIngresosMinor
  );
  assert.equal(c.saldos.gananciaMinor, 200000 + 334);
  assert.equal(c.explicacion.mayorAsignacion.clave, "operacion");
});

test("un gasto mayor a la reserva de operación genera alerta de déficit", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);
  await s.registrarIngreso(scope, { montoMinor: 100000, tipo: "viaje", descripcion: "" }, null);
  await s.registrarGasto(scope, { categoria: "repuestos", valorMinor: 900000, descripcion: "" }, null);

  const c = await s.obtenerCuenta(scope);
  assert.ok(c.saldos.operacionMinor < 0);
  assert.equal(c.alertas.length, 1);
});

test("idempotencia: repetir la misma operación no duplica el ingreso", async () => {
  const { models, estado } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  const payload = { montoMinor: 500000, tipo: "viaje", descripcion: "" };
  const op = () => buildOperationIdentity({
    context: { empresaId: scope.empresaId, sedeId: scope.sedeId, actorId: scope.usuarioId },
    eventId: ULID,
    payload
  });

  const a = await s.registrarIngreso(scope, payload, op());
  const b = await s.registrarIngreso(scope, payload, op());

  assert.equal(a.repetida, false);
  assert.equal(b.repetida, true);
  assert.equal(estado.ingresos.length, 1);
});

test("idempotencia: misma clave con datos distintos es conflicto", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  const contexto = { empresaId: scope.empresaId, sedeId: scope.sedeId, actorId: scope.usuarioId };
  const p1 = { montoMinor: 500000, tipo: "viaje", descripcion: "" };
  const p2 = { montoMinor: 900000, tipo: "viaje", descripcion: "" };

  await s.registrarIngreso(scope, p1, buildOperationIdentity({ context: contexto, eventId: ULID, payload: p1 }));
  await assert.rejects(
    s.registrarIngreso(scope, p2, buildOperationIdentity({ context: contexto, eventId: ULID, payload: p2 })),
    { code: "MOVILIDAD_EVENT_CONFLICT" }
  );
});

test("la tarifa sube cuando se registran gastos del vehículo", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  const antes = await s.obtenerTarifa(scope);
  await s.registrarGasto(scope, { categoria: "mantenimiento", valorMinor: 30000000, descripcion: "", fecha: new Date() }, null);
  const despues = await s.obtenerTarifa(scope);

  assert.ok(despues.tarifaKmMinor > antes.tarifaKmMinor);
});

test("el combustible no se cuenta dos veces en la tarifa", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  const antes = await s.obtenerTarifa(scope);
  await s.registrarGasto(scope, { categoria: "combustible", valorMinor: 30000000, descripcion: "", fecha: new Date() }, null);
  const despues = await s.obtenerTarifa(scope);

  assert.equal(despues.tarifaKmMinor, antes.tarifaKmMinor);
});

test("cotiza con origen en vivo; recogida cobra menos por km que el pedido", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  const distancia = async (a, b) => (a.lat === 0 ? 5000 : 8000);
  const q = await s.cotizar(
    scope,
    {
      recogida: { lat: 1, lng: 1 },
      destinos: [{ lat: 2, lng: 2, nombre: "Destino A" }, { lat: 3, lng: 3 }],
      modo: "opciones"
    },
    { origenEnVivo: { lat: 0, lng: 0 }, distancia }
  );

  assert.equal(q.opciones.length, 2);
  assert.ok(q.tarifas.tarifaKmRecogidaMinor < q.tarifas.tarifaKmMinor);
  assert.equal(q.opciones[0].kmRecogida, 5);
  assert.equal(q.opciones[0].kmPaquete, 8);
  assert.equal(q.opciones[0].etiqueta, "Destino A");
});

test("modo ruta encadena los destinos y cobra la recogida una sola vez", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  const distancia = async () => 2000;
  const q = await s.cotizar(
    scope,
    {
      recogida: { lat: 1, lng: 1 },
      destinos: [{ lat: 2, lng: 2 }, { lat: 3, lng: 3 }, { lat: 4, lng: 4 }],
      modo: "ruta"
    },
    { origenEnVivo: { lat: 0, lng: 0 }, distancia }
  );

  assert.equal(q.opciones.length, 1);
  assert.equal(q.opciones[0].kmRecogida, 2);
  assert.equal(q.opciones[0].kmPaquete, 6);
  assert.equal(q.opciones[0].paradas.length, 3);
});

test("sin ubicación actual no cotiza", async () => {
  const { models } = modelos();
  const s = crearServicio({ models });
  await s.guardarPerfil(scope, perfilBase);

  await assert.rejects(
    s.cotizar(scope, { recogida: { lat: 1, lng: 1 }, destinos: [{ lat: 2, lng: 2 }], modo: "opciones" }, {}),
    { code: "UBICACION_ACTUAL_REQUERIDA", estado: 409 }
  );
});

test.after(() => mongoose.disconnect());
