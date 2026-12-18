"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizarPorcentajes,
  repartir,
  explicarDistribucion
} = require("../../core/movilidad/reparto.service");

test("porcentajes base: 10 / 6 / 6 / 78 y suman 100", () => {
  const p = normalizarPorcentajes();
  assert.deepEqual({ ...p }, {
    gananciaBps: 1000,
    compensacionDuenoBps: 600,
    impuestosBps: 600,
    operacionBps: 7800
  });
});

test("la ganancia es innegociable: menos de 10 % se rechaza", () => {
  assert.throws(
    () => normalizarPorcentajes({ gananciaBps: 999 }),
    { code: "GANANCIA_MINIMA_10_POR_CIENTO" }
  );
});

test("los porcentajes no pueden superar 100 %", () => {
  assert.throws(
    () => normalizarPorcentajes({ gananciaBps: 5000, compensacionDuenoBps: 4000, impuestosBps: 2000 }),
    { code: "PORCENTAJES_SUPERAN_100" }
  );
});

test("operación se calcula sola cuando cambian los otros porcentajes", () => {
  const p = normalizarPorcentajes({ gananciaBps: 1500, compensacionDuenoBps: 500, impuestosBps: 500 });
  assert.equal(p.operacionBps, 7500);
});

test("reparte un ingreso exacto", () => {
  const r = repartir({ montoMinor: 2000000, porcentajes: {} });
  assert.equal(r.gananciaMinor, 200000);
  assert.equal(r.compensacionDuenoMinor, 120000);
  assert.equal(r.impuestosMinor, 120000);
  assert.equal(r.operacionMinor, 1560000);
});

test("nunca se pierde un centavo y la ganancia nunca baja del 10 %", () => {
  for (const monto of [1, 2, 3, 7, 99, 101, 3333, 999999, 12345678901]) {
    const r = repartir({ montoMinor: monto, porcentajes: {} });
    assert.equal(
      r.gananciaMinor + r.compensacionDuenoMinor + r.impuestosMinor + r.operacionMinor,
      monto
    );
    assert.ok(r.gananciaMinor * 10000 >= monto * 1000, `ganancia < 10 % en ${monto}`);
    assert.ok(r.operacionMinor >= 0);
  }
});

test("con operación en 0 % el redondeo no deja saldos negativos", () => {
  const r = repartir({
    montoMinor: 3,
    porcentajes: { gananciaBps: 5000, compensacionDuenoBps: 2500, impuestosBps: 2500 }
  });
  assert.equal(r.gananciaMinor + r.compensacionDuenoMinor + r.impuestosMinor + r.operacionMinor, 3);
  assert.ok(r.operacionMinor >= 0 && r.impuestosMinor >= 0 && r.compensacionDuenoMinor >= 0);
});

test("rechaza montos inválidos", () => {
  for (const monto of [0, -5, 1.5, "100", null, Number.MAX_SAFE_INTEGER + 2]) {
    assert.throws(() => repartir({ montoMinor: monto, porcentajes: {} }), { code: "MONTO_INVALIDO" });
  }
});

test("explica la prioridad y a qué se le atribuye más porcentaje", () => {
  const e = explicarDistribucion({});
  assert.equal(e.prioridad[0].clave, "ganancia");
  assert.equal(e.prioridad[0].innegociable, true);
  assert.equal(e.mayorAsignacion.clave, "operacion");
  assert.equal(e.mayorAsignacion.porcentaje, 78);
  assert.match(e.resumen, /Prioridad 1/);
});
