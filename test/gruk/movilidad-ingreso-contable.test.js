"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  prepararIngresoContable,
  verificarDistribucion
} = require(
  "../../core/movilidad/ingreso-contable.contract"
);

const scope = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  usuarioId: "c".repeat(24),
  moneda: "COP"
};

const operacion = {
  operationKey: "d".repeat(64),
  payloadHash: "e".repeat(64)
};

const porcentajes = {
  gananciaBps: 1000,
  compensacionDuenoBps: 600,
  impuestosBps: 600
};

const datos = {
  tipo: "viaje",
  montoMinor: 10000000,
  descripcion: "Servicio de mensajeria",
  fecha: "2026-12-16T12:00:00.000Z"
};

function preparar(cambios = {}) {
  return prepararIngresoContable({
    scope,
    operacion,
    porcentajes,
    datos,
    ...cambios
  });
}

test("Distribucion base exacta 10/6/6/78", () => {
  const resultado = preparar();

  assert.deepEqual(
    resultado.distribucion,
    {
      gananciaMinor: 1000000,
      compensacionDuenoMinor: 600000,
      impuestosMinor: 600000,
      operacionMinor: 7800000
    }
  );

  assert.equal(resultado.montoPesos, 100000);
});

test("Identidad determinista de ingreso", () => {
  assert.deepEqual(
    preparar().identidad,
    preparar().identidad
  );
});

test("Clasifica ingreso por viaje", () => {
  assert.equal(
    preparar().naturaleza,
    "INGRESO_OPERATIVO"
  );
});

test("Propina no se convierte en venta ficticia", () => {
  const resultado = preparar({
    datos: { ...datos, tipo: "propina" }
  });

  assert.equal(
    resultado.requiereClasificacionContable,
    true
  );
});

test("Otros ingresos requieren clasificacion", () => {
  const resultado = preparar({
    datos: { ...datos, tipo: "otro" }
  });

  assert.equal(
    resultado.requiereClasificacionContable,
    true
  );
});

test("No inventa evidencia de cobro", () => {
  const resultado = preparar();

  assert.equal(
    resultado.requiereEvidenciaDeCobro,
    true
  );

  assert.equal(
    resultado.contabilizacionAutomaticaAutorizada,
    false
  );
});

test("Rechaza importes invalidos", () => {
  for (const montoMinor of [
    0, -1, 1.5, NaN, Infinity,
    Number.MAX_SAFE_INTEGER + 1
  ]) {
    assert.throws(
      () => preparar({
        datos: { ...datos, montoMinor }
      }),
      { code: "IMPORTE_CONTABLE_INVALIDO" }
    );
  }
});

test("Rechaza moneda incompatible", () => {
  assert.throws(
    () => preparar({
      scope: { ...scope, moneda: "USD" }
    }),
    { code: "MONEDA_CONTABLE_NO_COMPATIBLE" }
  );
});

test("Rechaza tipos desconocidos", () => {
  assert.throws(
    () => preparar({
      datos: { ...datos, tipo: "prestamo" }
    }),
    { code: "TIPO_INGRESO_INVALIDO" }
  );
});

test("Rechaza fecha invalida", () => {
  assert.throws(
    () => preparar({
      datos: { ...datos, fecha: "invalida" }
    }),
    { code: "FECHA_CONTABLE_INVALIDA" }
  );
});

test("Rechaza distribucion descuadrada", () => {
  const resultado = preparar();

  assert.throws(
    () => verificarDistribucion(
      resultado.montoMinor,
      {
        ...resultado.distribucion,
        operacionMinor: 1
      },
      porcentajes
    ),
    { code: "DISTRIBUCION_DESCUADRADA" }
  );
});

test("Detecta ganancia inferior al minimo", () => {
  assert.throws(
    () => verificarDistribucion(
      10000,
      {
        gananciaMinor: 900,
        compensacionDuenoMinor: 600,
        impuestosMinor: 600,
        operacionMinor: 7900
      },
      porcentajes
    ),
    { code: "GANANCIA_MINIMA_NO_PROTEGIDA" }
  );
});

test("Detecta manipulacion de reservas", () => {
  assert.throws(
    () => verificarDistribucion(
      10000,
      {
        gananciaMinor: 1000,
        compensacionDuenoMinor: 500,
        impuestosMinor: 600,
        operacionMinor: 7900
      },
      porcentajes
    ),
    { code: "DISTRIBUCION_NO_COINCIDE" }
  );
});

test("Conserva ganancia superior al minimo", () => {
  const resultado = preparar({
    porcentajes: {
      ...porcentajes,
      gananciaBps: 1500
    }
  });

  assert.equal(
    resultado.distribucion.gananciaMinor,
    1500000
  );
});

test("Integridad exacta en 10000 ingresos", () => {
  for (let i = 1; i <= 10000; i++) {
    const resultado = preparar({
      datos: {
        ...datos,
        montoMinor: i
      }
    });

    const distribucion =
      resultado.distribucion;

    const suma = Object.values(
      distribucion
    ).reduce((a, b) => a + b, 0);

    assert.equal(suma, i);

    assert.ok(
      distribucion.gananciaMinor >=
      Math.ceil(i / 10)
    );

    for (const valor of Object.values(
      distribucion
    )) {
      assert.ok(
        Number.isSafeInteger(valor)
      );

      assert.ok(valor >= 0);
    }
  }
});

test("Contrato y reservas inmutables", () => {
  const resultado = preparar();

  assert.ok(Object.isFrozen(resultado));

  assert.ok(
    Object.isFrozen(resultado.distribucion)
  );

  assert.ok(
    Object.isFrozen(resultado.porcentajes)
  );
});
