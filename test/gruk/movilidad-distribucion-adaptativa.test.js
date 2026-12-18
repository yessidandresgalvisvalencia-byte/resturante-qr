"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  recomendarDistribucion,
  repartir
} = require("../../core/movilidad/reparto.service");

const evaluar = (ingresosMinor, necesidadesOperacionMinor) =>
  recomendarDistribucion({
    ingresosMinor,
    necesidadesOperacionMinor
  });

test("Sin ingresos no inventa recomendaciones", () => {
  const r = evaluar(0, 100000);

  assert.equal(r.estado, "EVIDENCIA_INSUFICIENTE");
  assert.equal(r.porcentajesRecomendados.gananciaBps, 1000);
});

test("Conserva distribucion base cuando es sostenible", () => {
  const r = evaluar(10000000, 7000000);

  assert.equal(r.estado, "DISTRIBUCION_SOSTENIBLE");

  assert.deepEqual(r.porcentajesRecomendados, {
    gananciaBps: 1000,
    compensacionDuenoBps: 600,
    impuestosBps: 600,
    operacionBps: 7800
  });
});

test("Recomienda ajustar operacion cuando necesita 82%", () => {
  const r = evaluar(10000000, 8200000);

  assert.equal(r.estado, "AJUSTE_RECOMENDADO");

  assert.deepEqual(r.porcentajesRecomendados, {
    gananciaBps: 1000,
    compensacionDuenoBps: 200,
    impuestosBps: 600,
    operacionBps: 8200
  });

  assert.equal(r.deficitProyectadoMinor, 0);
  assert.equal(r.aplicacionAutomatica, false);
  assert.equal(r.requiereAutorizacion, true);
});

test("No reduce impuestos automaticamente", () => {
  const r = evaluar(10000000, 8700000);

  assert.equal(
    r.estado,
    "REQUIERE_REVISION_DE_OBLIGACIONES"
  );

  assert.equal(
    r.porcentajesRecomendados.impuestosBps,
    600
  );
});

test("Identifica cuando ni el 90% cubre operacion", () => {
  const r = evaluar(10000000, 9500000);

  assert.equal(r.estado, "INGRESOS_INSUFICIENTES");
  assert.equal(r.porcentajesRecomendados.gananciaBps, 1000);
});

test("No reduce ganancias superiores al minimo", () => {
  const r = recomendarDistribucion({
    ingresosMinor: 10000000,
    necesidadesOperacionMinor: 8000000,
    porcentajes: {
      gananciaBps: 1500,
      compensacionDuenoBps: 600,
      impuestosBps: 600
    }
  });

  assert.equal(r.porcentajesRecomendados.gananciaBps, 1500);
});

test("Rechaza evidencia financiera invalida", () => {
  for (const valor of [-1, NaN, Infinity, 1.5]) {
    assert.throws(() => evaluar(valor, 100));
    assert.throws(() => evaluar(100, valor));
  }
});

test("La recomendacion nunca altera ingresos anteriores", () => {
  const anterior = repartir({
    montoMinor: 10000000
  });

  evaluar(10000000, 8200000);

  assert.equal(anterior.gananciaMinor, 1000000);
  assert.equal(anterior.operacionMinor, 7800000);
});

test("Mantiene integridad monetaria en 10000 escenarios", () => {
  for (let i = 1; i <= 10000; i++) {
    const ingresos = i * 137;
    const costos = (i * 317) % (ingresos * 2 + 1);

    const r = evaluar(ingresos, costos);
    const p = r.porcentajesRecomendados;

    assert.ok(p.gananciaBps >= 1000);
    assert.equal(p.impuestosBps, 600);

    assert.equal(
      p.gananciaBps +
      p.compensacionDuenoBps +
      p.impuestosBps +
      p.operacionBps,
      10000
    );

    const reparto = repartir({
      montoMinor: ingresos,
      porcentajes: p
    });

    assert.ok(reparto.gananciaMinor * 10 >= ingresos);

    assert.equal(
      reparto.gananciaMinor +
      reparto.compensacionDuenoMinor +
      reparto.impuestosMinor +
      reparto.operacionMinor,
      ingresos
    );

    if (r.estado === "AJUSTE_RECOMENDADO") {
      assert.ok(reparto.operacionMinor >= costos);
    }
  }
});
