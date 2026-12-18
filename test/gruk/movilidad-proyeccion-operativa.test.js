"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  proyectarOperacion
} = require(
  "../../core/movilidad/proyeccion-operativa.service"
);

const perfil = {
  propiedad: "financiado",
  arriendoMensualMinor: 30000000,
  cuotaVehiculoMensualMinor: 40000000,
  liquidacionTerceroMensualMinor: 0,
  saldoPendienteMinor: 500000000,
  costoRecargaMinor: 2000000,
  kilometrosAutonomia: 200,
  kilometrosMensuales: 2000
};

function evaluar(cambios = {}) {
  return proyectarOperacion({
    perfil,
    ingresos30dMinor: 200000000,
    gastos30dMinor: 20000000,
    gastosCombustible30dMinor: 20000000,
    ...cambios
  });
}

test("Proyecta combustible y obligaciones mensuales", () => {
  const r = evaluar();

  assert.equal(
    r.obligaciones.totalMensualMinor,
    70000000
  );

  assert.equal(
    r.combustible.estimadoMensualMinor,
    20000000
  );

  assert.equal(
    r.rangoNecesidadesOperacion.maximoEstimadoMinor,
    90000000
  );
});

test("No duplica combustible real y estimado", () => {
  const r = evaluar();

  assert.equal(
    r.combustible.proyectadoMinor,
    20000000
  );
});

test("Conserva combustible real cuando supera estimacion", () => {
  const r = evaluar({
    gastos30dMinor: 30000000,
    gastosCombustible30dMinor: 30000000
  });

  assert.equal(
    r.combustible.proyectadoMinor,
    30000000
  );
});

test("No confunde deuda total con cuota mensual", () => {
  const r = evaluar();

  assert.equal(
    r.obligaciones.saldoPendienteVehiculoMinor,
    500000000
  );

  assert.equal(
    r.obligaciones.totalMensualMinor,
    70000000
  );
});

test("Identifica posible duplicacion de obligaciones", () => {
  const r = evaluar({
    gastos30dMinor: 60000000
  });

  assert.equal(r.posibleSolapamiento, true);
  assert.equal(r.calidadEvidencia, "PARCIAL");

  assert.equal(
    r.rangoNecesidadesOperacion.minimoEstimadoMinor,
    90000000
  );

  assert.equal(
    r.rangoNecesidadesOperacion.maximoEstimadoMinor,
    130000000
  );
});

test("Vehiculo propio sin cuota financiera", () => {
  const r = evaluar({
    perfil: {
      ...perfil,
      propiedad: "propio",
      cuotaVehiculoMensualMinor: 0,
      saldoPendienteMinor: 0
    }
  });

  assert.equal(
    r.obligaciones.cuotaVehiculoMensualMinor,
    0
  );
});

test("Proyecta liquidacion al propietario", () => {
  const r = evaluar({
    perfil: {
      ...perfil,
      propiedad: "tercero",
      cuotaVehiculoMensualMinor: 0,
      liquidacionTerceroMensualMinor: 50000000
    }
  });

  assert.equal(
    r.obligaciones.totalMensualMinor,
    80000000
  );
});

test("Sin ingresos no inventa capacidad de pago", () => {
  const r = evaluar({
    ingresos30dMinor: 0
  });

  assert.equal(
    r.recomendacion.estado,
    "EVIDENCIA_INSUFICIENTE"
  );
});

test("Sin autonomia reconoce evidencia incompleta", () => {
  const r = evaluar({
    perfil: {
      ...perfil,
      kilometrosAutonomia: 0
    }
  });

  assert.equal(r.calidadEvidencia, "PARCIAL");
});

test("Rechaza valores negativos e inconsistentes", () => {
  assert.throws(() => evaluar({
    gastos30dMinor: -1
  }));

  assert.throws(() => evaluar({
    gastosCombustible30dMinor: 999999999
  }));
});

test("Protege ganancia y no modifica contabilidad", () => {
  const r = evaluar({
    ingresos30dMinor: 100000000
  });

  assert.equal(
    r.naturaleza,
    "PROYECCION_NO_CONTABLE"
  );

  assert.ok(
    r.recomendacion.porcentajesRecomendados
      .gananciaBps >= 1000
  );

  assert.equal(
    r.recomendacion.aplicacionAutomatica,
    false
  );
});
