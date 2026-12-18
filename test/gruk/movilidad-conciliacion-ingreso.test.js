"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  verificarConciliacion
} = require(
  "../../core/movilidad/conciliacion-ingreso.service"
);

const scope = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  usuarioId: "c".repeat(24),
  moneda: "COP"
};

const ingreso = {
  ...scope,
  _id: "d".repeat(24),
  tipo: "viaje",
  montoMinor: 10000000
};

const evidencia = {
  ...scope,
  movilidadIngresoId: ingreso._id,
  movimientoId: "e".repeat(24),
  naturaleza: "SERVICIO_MOVILIDAD",
  estado: "CONFIRMADO",
  montoMinor: 10000000,
  anulado: false,
  revertido: false,
  fecha: "2026-12-16T12:00:00.000Z"
};

function validar(cambios = {}) {
  return verificarConciliacion({
    scope,
    ingreso,
    evidencia,
    ...cambios
  });
}

test("Acepta evidencia compatible", () => {
  const resultado = validar();

  assert.equal(
    resultado.estado,
    "EVIDENCIA_COMPATIBLE"
  );

  assert.equal(
    resultado.montoMinor,
    10000000
  );
});

test("No genera otro movimiento", () => {
  assert.equal(
    validar().generaMovimiento,
    false
  );
});

test("No declara persistencia inexistente", () => {
  assert.equal(validar().persistido, false);

  assert.equal(
    validar().requiereVerificarUnicidad,
    true
  );
});

test("Rechaza evidencia inexistente", () => {
  assert.throws(
    () => validar({ evidencia: null }),
    { code: "EVIDENCIA_CONTABLE_REQUERIDA" }
  );
});

test("Rechaza empresa ajena", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        empresaId: "f".repeat(24)
      }
    }),
    { code: "ALCANCE_CONTABLE_INCOMPATIBLE" }
  );
});

test("Rechaza sede ajena", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        sedeId: "f".repeat(24)
      }
    }),
    { code: "ALCANCE_CONTABLE_INCOMPATIBLE" }
  );
});

test("Rechaza usuario ajeno", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        usuarioId: "f".repeat(24)
      }
    }),
    { code: "USUARIO_CONTABLE_INCOMPATIBLE" }
  );
});

test("Rechaza ingreso no vinculado", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        movilidadIngresoId: "f".repeat(24)
      }
    }),
    { code: "VINCULO_CONTABLE_INCOMPATIBLE" }
  );
});

test("Detecta diferencia de un centavo", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        montoMinor: 10000001
      }
    }),
    { code: "IMPORTE_CONTABLE_NO_COINCIDE" }
  );
});

test("Rechaza importes invalidos", () => {
  for (const montoMinor of [0, -1, 1.5, NaN]) {
    assert.throws(
      () => validar({
        evidencia: {
          ...evidencia,
          montoMinor
        }
      }),
      { code: "IMPORTE_CONTABLE_INVALIDO" }
    );
  }
});

test("Rechaza moneda diferente", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        moneda: "USD"
      }
    }),
    { code: "MONEDA_CONTABLE_NO_COMPATIBLE" }
  );
});

test("Rechaza cobro pendiente", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        estado: "PENDIENTE"
      }
    }),
    { code: "COBRO_NO_CONFIRMADO" }
  );
});

test("Rechaza cobro anulado", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        anulado: true
      }
    }),
    { code: "COBRO_NO_VIGENTE" }
  );
});

test("Rechaza cobro revertido", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        revertido: true
      }
    }),
    { code: "COBRO_NO_VIGENTE" }
  );
});

test("Rechaza estado de anulacion desconocido", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        anulado: undefined
      }
    }),
    { code: "COBRO_NO_VIGENTE" }
  );
});

test("Propina no se concilia como venta", () => {
  assert.throws(
    () => validar({
      ingreso: {
        ...ingreso,
        tipo: "propina"
      }
    }),
    { code: "NATURALEZA_CONTABLE_INCOMPATIBLE" }
  );
});

test("Propina correctamente clasificada", () => {
  const resultado = validar({
    ingreso: {
      ...ingreso,
      tipo: "propina"
    },
    evidencia: {
      ...evidencia,
      naturaleza: "PROPINA"
    }
  });

  assert.equal(
    resultado.estado,
    "EVIDENCIA_COMPATIBLE"
  );
});

test("Otros ingresos requieren clasificacion", () => {
  assert.throws(
    () => validar({
      ingreso: {
        ...ingreso,
        tipo: "otro"
      }
    }),
    { code: "NATURALEZA_CONTABLE_INCOMPATIBLE" }
  );
});

test("Rechaza fecha invalida", () => {
  assert.throws(
    () => validar({
      evidencia: {
        ...evidencia,
        fecha: "invalida"
      }
    }),
    { code: "FECHA_CONTABLE_INVALIDA" }
  );
});

test("Resultado inmutable", () => {
  assert.ok(Object.isFrozen(validar()));
});
