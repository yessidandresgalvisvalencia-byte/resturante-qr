"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { calcularTarifa, cotizarViaje } =
  require("../../core/movilidad/tarifa.service");
const { repartir } = require("../../core/movilidad/reparto.service");
const geo = require("../../core/movilidad/geo.service");

// Unidad menor = centavos (100 = 1 COP). Moto financiada.
const perfil = {
  propiedad: "financiado",
  arriendoMensualMinor: 30000000, // 300.000 COP
  cuotaVehiculoMensualMinor: 45000000, // 450.000 COP
  liquidacionTerceroMensualMinor: 0,
  costoRecargaMinor: 1500000, // 15.000 COP por tanqueada
  kilometrosAutonomia: 120,
  kilometrosMensuales: 3000
};

test("tarifa por km cubre costos con el 78 % de cada cobro", () => {
  const t = calcularTarifa({ perfil });

  assert.equal(t.desglose.combustibleKmMinor, 12500); // 125 COP/km
  assert.equal(t.desglose.fijoKmMinor, 25000); // 750.000 / 3.000 km = 250 COP/km
  assert.equal(t.desglose.costoKmMinor, 37500);

  // Cobrar un km a tarifaKm deja en operación al menos el costo del km.
  const r = repartir({ montoMinor: t.tarifaKmMinor, porcentajes: t.porcentajes });
  assert.ok(r.operacionMinor >= t.desglose.costoKmMinor);
  assert.ok(r.gananciaMinor * 10000 >= t.tarifaKmMinor * 1000);
});

test("la recogida es más barata pero nunca por debajo del combustible", () => {
  const t = calcularTarifa({ perfil });
  assert.ok(t.tarifaKmRecogidaMinor < t.tarifaKmMinor);

  const r = repartir({ montoMinor: t.tarifaKmRecogidaMinor, porcentajes: t.porcentajes });
  assert.ok(r.operacionMinor >= t.desglose.combustibleKmMinor);
});

test("un factor de recogida muy bajo sube hasta el piso del combustible", () => {
  const t = calcularTarifa({
    perfil: { ...perfil, tarifa: { factorRecogidaBps: 2000, redondeoMinor: 1 } }
  });
  const r = repartir({ montoMinor: t.tarifaKmRecogidaMinor, porcentajes: t.porcentajes });
  assert.ok(r.operacionMinor >= t.desglose.combustibleKmMinor);
});

test("los gastos de los últimos 30 días suben la tarifa", () => {
  const base = calcularTarifa({ perfil });
  const con = calcularTarifa({ perfil, gastosVariables30dMinor: 30000000 });
  assert.ok(con.tarifaKmMinor > base.tarifaKmMinor);
});

test("sin autonomía o kilometraje no hay tarifa", () => {
  assert.throws(() => calcularTarifa({ perfil: { ...perfil, kilometrosAutonomia: 0 } }), { code: "AUTONOMIA_REQUERIDA" });
  assert.throws(() => calcularTarifa({ perfil: { ...perfil, kilometrosMensuales: 0 } }), { code: "KILOMETRAJE_MENSUAL_REQUERIDO" });
});

test("sin ningún costo no inventa una tarifa", () => {
  assert.throws(
    () => calcularTarifa({ perfil: { propiedad: "propio", costoRecargaMinor: 0, kilometrosAutonomia: 100, kilometrosMensuales: 100 } }),
    { code: "SIN_COSTOS_REGISTRADOS" }
  );
});

test("ningún kilómetro se pierde: la cotización cobra recogida y paquete", () => {
  const t = calcularTarifa({ perfil });
  const q = cotizarViaje({ tarifa: t, metrosRecogida: 5000, metrosPaquete: 8000, etiqueta: "A" });

  assert.equal(q.kmRecogida, 5);
  assert.equal(q.kmPaquete, 8);
  assert.ok(q.cobroRecogidaMinor > 0);
  assert.ok(q.cobroPaqueteMinor > q.cobroRecogidaMinor / 5 * 8 - 1);
  assert.ok(q.totalMinor >= q.cobroRecogidaMinor + q.cobroPaqueteMinor);
  assert.equal(q.totalMinor % t.redondeoMinor, 0);

  const s = q.reparto;
  assert.equal(s.gananciaMinor + s.compensacionDuenoMinor + s.impuestosMinor + s.operacionMinor, q.totalMinor);
});

test("recorrido sin recogida (ya estoy ahí) cobra solo el paquete", () => {
  const t = calcularTarifa({ perfil });
  const q = cotizarViaje({ tarifa: t, metrosRecogida: 0, metrosPaquete: 3000, etiqueta: "B" });
  assert.equal(q.cobroRecogidaMinor, 0);
  assert.ok(q.totalMinor > 0);
});

test("respeta la tarifa mínima del viaje", () => {
  const t = calcularTarifa({ perfil: { ...perfil, tarifa: { minimaViajeMinor: 500000 } } });
  const q = cotizarViaje({ tarifa: t, metrosRecogida: 0, metrosPaquete: 100, etiqueta: "C" });
  assert.equal(q.totalMinor, 500000);
});

test("geo: distancia aproximada y validación de coordenadas", async () => {
  const a = { lat: 6.2442, lng: -75.5812 };
  const b = { lat: 6.2700, lng: -75.5700 };
  const m = await geo.distanciaMetros(a, b, { osrmUrl: "" });
  assert.ok(m > 2900 && m < 4500, `distancia inesperada: ${m}`);

  assert.throws(() => geo.validarPunto({ lat: 91, lng: 0 }), /COORDENADAS_INVALIDAS/);
  assert.throws(() => geo.validarPunto({ lat: "6", lng: 0 }), /COORDENADAS_INVALIDAS/);
});

test("geo: si OSRM falla cae al cálculo aproximado, nunca bloquea", async () => {
  const a = { lat: 6.2442, lng: -75.5812 };
  const b = { lat: 6.2700, lng: -75.5700 };
  const m = await geo.distanciaMetros(a, b, {
    osrmUrl: "https://osrm.ejemplo.test",
    fetchImpl: async () => { throw new Error("red caída"); }
  });
  assert.ok(m > 0);
});

test("geo: usa la distancia por ruta cuando OSRM responde", async () => {
  const m = await geo.distanciaMetros({ lat: 1, lng: 1 }, { lat: 2, lng: 2 }, {
    osrmUrl: "https://osrm.ejemplo.test",
    fetchImpl: async () => ({ json: async () => ({ routes: [{ distance: 4321.2 }] }) })
  });
  assert.equal(m, 4322);
});
