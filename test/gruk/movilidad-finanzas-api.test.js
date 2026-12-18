"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const { crearRouter } = require("../../routes/movilidad");
const { crearFinanzasRouter } = require("../../core/movilidad/finanzas.routes");
const { crearStore } = require("../../core/movilidad/ubicacion.socket");

const auth = {
  usuarioId: "a".repeat(24),
  empresaId: "b".repeat(24),
  sedeId: "c".repeat(24),
  identityType: "USUARIO",
  rol: "DUEÑO"
};

const consulta = valor => ({ select() { return this; }, async lean() { return valor; } });

const perfilValido = {
  propiedad: "financiado",
  cuotaVehiculoMensualMinor: 45000000,
  arriendoMensualMinor: 30000000,
  costoRecargaMinor: 1500000,
  kilometrosAutonomia: 120,
  kilometrosMensuales: 3000
};

async function entorno(callback, { authOverride = auth } = {}) {
  const llamadas = [];
  const servicio = {
    async guardarPerfil(scope, datos) { llamadas.push(["guardarPerfil", scope, datos]); return { ...datos }; },
    async obtenerTarifa() { return { tarifaKmMinor: 1 }; },
    async obtenerPerfil() { return null; },
    async registrarIngreso(scope, datos, op) {
      llamadas.push(["registrarIngreso", scope, datos, op]);
      return { ingreso: { distribucion: {} }, repetida: false, explicacion: {} };
    },
    async registrarGasto() { return { gasto: {}, repetida: false }; },
    async listarIngresos() { return []; },
    async listarGastos() { return []; },
    async obtenerCuenta() { return {}; },
    async obtenerProyeccion(scope) {
      llamadas.push(["obtenerProyeccion", scope]);
      return {
        naturaleza: "PROYECCION_NO_CONTABLE",
        moneda: scope.moneda,
        periodoDias: 30,
        recomendacion: {
          aplicacionAutomatica: false
        }
      };
    },
    async cotizar(scope, datos, opts) { llamadas.push(["cotizar", scope, datos, opts]); return { opciones: [] }; }
  };
  const ubicaciones = crearStore();

  const router = crearRouter({
    EmpresaModel: { findOne: () => consulta({ _id: auth.empresaId, configuracion: { moneda: "COP" } }) },
    SedeModel: { findOne: () => consulta({ _id: auth.sedeId }) },
    UsuarioModel: { findOne: () => consulta({ _id: auth.usuarioId }) },
    autenticar: (req, _res, next) => { req.auth = authOverride; next(); },
    finanzasRouter: crearFinanzasRouter({ servicio, ubicaciones })
  });

  const app = express();
  app.use(express.json());
  app.use("/api/movilidad", router);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api/movilidad/finanzas`;

  try {
    await callback({
      llamadas, ubicaciones,
      pedir: (ruta, opciones = {}) => fetch(base + ruta, {
        headers: { "Content-Type": "application/json", ...(opciones.headers || {}) },
        method: opciones.metodo || "GET",
        body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined
      })
    });
  } finally {
    await new Promise(r => server.close(r));
  }
}

test("hereda el control de acceso: un rol no autorizado recibe 403", async () => {
  await entorno(async ({ pedir }) => {
    const r = await pedir("/cuenta");
    assert.equal(r.status, 403);
  }, { authOverride: { ...auth, rol: "MESERO" } });
});

test("PUT perfil: guarda con el alcance del token y rechaza identificadores del cliente", async () => {
  await entorno(async ({ pedir, llamadas }) => {
    const bien = await pedir("/perfil", { metodo: "PUT", cuerpo: perfilValido });
    assert.equal(bien.status, 200);
    const [, scope, datos] = llamadas.find(l => l[0] === "guardarPerfil");
    assert.equal(scope.empresaId, auth.empresaId);
    assert.equal(scope.moneda, "COP");
    assert.equal(datos.porcentajes.gananciaBps, 1000);
    assert.equal(datos.tarifa.factorRecogidaBps, 5000);

    const falsa = await pedir("/perfil", { metodo: "PUT", cuerpo: { ...perfilValido, empresaId: "f".repeat(24) } });
    assert.equal(falsa.status, 400);
  });
});

test("PUT perfil: ganancia menor a 10 % se rechaza", async () => {
  await entorno(async ({ pedir }) => {
    const r = await pedir("/perfil", {
      metodo: "PUT",
      cuerpo: { ...perfilValido, porcentajes: { gananciaBps: 900 } }
    });
    assert.equal(r.status, 400);
  });
});

test("PUT perfil: financiado sin cuota o cuota en vehículo propio se rechaza", async () => {
  await entorno(async ({ pedir }) => {
    const sinCuota = await pedir("/perfil", { metodo: "PUT", cuerpo: { ...perfilValido, cuotaVehiculoMensualMinor: 0 } });
    assert.equal(sinCuota.status, 400);
    const propioConCuota = await pedir("/perfil", { metodo: "PUT", cuerpo: { ...perfilValido, propiedad: "propio" } });
    assert.equal(propioConCuota.status, 400);
    const terceroSinLiquidacion = await pedir("/perfil", {
      metodo: "PUT",
      cuerpo: { ...perfilValido, propiedad: "tercero", cuotaVehiculoMensualMinor: 0 }
    });
    assert.equal(terceroSinLiquidacion.status, 400);
  });
});

test("POST ingresos: valida monto, campos extra e Idempotency-Key", async () => {
  await entorno(async ({ pedir, llamadas }) => {
    const ok = await pedir("/ingresos", {
      metodo: "POST",
      cuerpo: { montoMinor: 2000000 },
      headers: { "Idempotency-Key": "01ARZ3NDEKTSV4RRFFQ69G5FAV" }
    });
    assert.equal(ok.status, 201);
    const [, , datos, operacion] = llamadas.find(l => l[0] === "registrarIngreso");
    assert.equal(datos.tipo, "viaje");
    assert.match(operacion.operationKey, /^[a-f0-9]{64}$/);

    assert.equal((await pedir("/ingresos", { metodo: "POST", cuerpo: { montoMinor: 0 } })).status, 400);
    assert.equal((await pedir("/ingresos", { metodo: "POST", cuerpo: { montoMinor: 1.5 } })).status, 400);
    assert.equal((await pedir("/ingresos", { metodo: "POST", cuerpo: { montoMinor: 100, usuarioId: "x" } })).status, 400);

    const malaClave = await pedir("/ingresos", {
      metodo: "POST",
      cuerpo: { montoMinor: 100 },
      headers: { "Idempotency-Key": "no-es-ulid" }
    });
    assert.equal(malaClave.status, 400);
  });
});

test("POST cotizar: usa la ubicación en vivo guardada cuando no llega origen", async () => {
  await entorno(async ({ pedir, llamadas, ubicaciones }) => {
    const cuerpo = { recogida: { lat: 6.27, lng: -75.57 }, destinos: [{ lat: 6.21, lng: -75.57 }] };

    await pedir("/cotizar", { metodo: "POST", cuerpo });
    assert.equal(llamadas.find(l => l[0] === "cotizar")[3].origenEnVivo, null);

    ubicaciones.guardar(
      { empresaId: auth.empresaId, sedeId: auth.sedeId, usuarioId: auth.usuarioId },
      { lat: 6.24, lng: -75.58 }
    );
    llamadas.length = 0;
    await pedir("/cotizar", { metodo: "POST", cuerpo });
    assert.deepEqual(llamadas.find(l => l[0] === "cotizar")[3].origenEnVivo, { lat: 6.24, lng: -75.58 });
  });
});

test("POST cotizar: coordenadas inválidas y demasiados destinos se rechazan", async () => {
  await entorno(async ({ pedir }) => {
    const mala = await pedir("/cotizar", {
      metodo: "POST",
      cuerpo: { recogida: { lat: 95, lng: 0 }, destinos: [{ lat: 1, lng: 1 }] }
    });
    assert.equal(mala.status, 400);

    const muchos = await pedir("/cotizar", {
      metodo: "POST",
      cuerpo: { recogida: { lat: 1, lng: 1 }, destinos: Array.from({ length: 11 }, () => ({ lat: 1, lng: 1 })) }
    });
    assert.equal(muchos.status, 400);
  });
});

test("ubicación en vivo: vigencia corta y aislada por usuario", () => {
  let reloj = 0;
  const s = crearStore({ ahora: () => reloj });
  const a = { empresaId: "1", sedeId: "1", usuarioId: "1" };
  const b = { empresaId: "1", sedeId: "1", usuarioId: "2" };

  s.guardar(a, { lat: 1, lng: 2 });
  assert.deepEqual(s.obtener(a), { lat: 1, lng: 2 });
  assert.equal(s.obtener(b), null);

  reloj = 121000;
  assert.equal(s.obtener(a), null);
});


test("GET proyeccion: utiliza exclusivamente el alcance autorizado", async () => {
  await entorno(async ({ pedir, llamadas }) => {
    const respuesta = await pedir(
      "/proyeccion?empresaId=" + "f".repeat(24)
      + "&sedeId=" + "e".repeat(24)
      + "&usuarioId=" + "d".repeat(24)
    );

    assert.equal(respuesta.status, 200);
    assert.equal(
      respuesta.headers.get("cache-control"),
      "no-store"
    );

    const datos = await respuesta.json();

    assert.equal(datos.ok, true);
    assert.equal(
      datos.proyeccion.naturaleza,
      "PROYECCION_NO_CONTABLE"
    );
    assert.equal(
      datos.proyeccion.recomendacion.aplicacionAutomatica,
      false
    );

    assert.equal(llamadas.length, 1);

    const [metodo, scope] = llamadas[0];

    assert.equal(metodo, "obtenerProyeccion");
    assert.equal(scope.empresaId, auth.empresaId);
    assert.equal(scope.sedeId, auth.sedeId);
    assert.equal(scope.usuarioId, auth.usuarioId);
    assert.equal(scope.moneda, "COP");
  });
});

test("GET proyeccion: bloquea roles no autorizados", async () => {
  await entorno(async ({ pedir, llamadas }) => {
    const respuesta = await pedir("/proyeccion");

    assert.equal(respuesta.status, 403);
    assert.equal(llamadas.length, 0);
  }, {
    authOverride: { ...auth, rol: "MESERO" }
  });
});

test("POST proyeccion: no permite aplicar recomendaciones", async () => {
  await entorno(async ({ pedir, llamadas }) => {
    const respuesta = await pedir("/proyeccion", {
      metodo: "POST",
      cuerpo: { aplicar: true }
    });

    assert.ok([404, 405].includes(respuesta.status));
    assert.equal(llamadas.length, 0);
  });
});
