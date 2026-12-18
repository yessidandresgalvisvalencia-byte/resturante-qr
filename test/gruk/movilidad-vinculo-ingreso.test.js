"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  crearVinculador,
  minor
} = require(
  "../../core/movilidad/vinculo-ingreso.service"
);

test("Conversion exacta de pesos a centavos", () => {
  assert.equal(minor(100000), 10000000);
  assert.equal(minor(25000.01), 2500001);
  assert.equal(minor(0.01), 1);
});

test("Rechaza precision superior a centavos", () => {
  assert.throws(
    () => minor(10.001),
    { code: "PRECISION_CENTRAL_INVALIDA" }
  );
});

test("Rechaza importes invalidos", () => {
  for (const valor of [
    0, -1, NaN, Infinity, "100"
  ]) {
    assert.throws(
      () => minor(valor),
      { code: "IMPORTE_CENTRAL_INVALIDO" }
    );
  }
});

test("Rechaza importes fuera del rango seguro", () => {
  assert.throws(
    () => minor(Number.MAX_SAFE_INTEGER),
    { code: "PRECISION_CENTRAL_INVALIDA" }
  );
});

test("Exige modelos existentes", () => {
  assert.throws(
    () => crearVinculador({}),
    { code: "CONEXION_CONTABLE_INCOMPATIBLE" }
  );
});

test("Rechaza conexiones diferentes", () => {
  assert.throws(
    () => crearVinculador({
      MovilidadIngreso: { db: {} },
      Venta: { db: {} },
      Movimiento: { db: {} }
    }),
    { code: "CONEXION_CONTABLE_INCOMPATIBLE" }
  );
});

test("Expone servicio inmutable", () => {
  const db = {};

  const servicio = crearVinculador({
    MovilidadIngreso: { db },
    Venta: { db },
    Movimiento: { db }
  });

  assert.ok(Object.isFrozen(servicio));

  assert.equal(
    typeof servicio.vincular,
    "function"
  );
});

test("Rechaza moneda antes de abrir transaccion", async () => {
  const db = {};

  const servicio = crearVinculador({
    MovilidadIngreso: { db },
    Venta: { db },
    Movimiento: { db }
  });

  await assert.rejects(
    servicio.vincular({
      scope: { moneda: "USD" }
    }),
    { code: "MONEDA_NO_COMPATIBLE" }
  );
});

test("Rechaza identificadores invalidos", async () => {
  const db = {};

  const servicio = crearVinculador({
    MovilidadIngreso: { db },
    Venta: { db },
    Movimiento: { db }
  });

  await assert.rejects(
    servicio.vincular({
      scope: {
        moneda: "COP",
        empresaId: "incorrecto"
      }
    }),
    { code: "IDENTIFICADOR_INVALIDO" }
  );
});
