"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  MovilidadIngreso
} = require("../../models/MovilidadFinanzas");

const {
  repartir,
  normalizarPorcentajes
} = require("../../core/movilidad/reparto.service");

const oid = () =>
  new mongoose.Types.ObjectId();

function crear(extra = {}) {
  const porcentajes = normalizarPorcentajes({
    gananciaBps: 1000,
    compensacionDuenoBps: 600,
    impuestosBps: 600
  });

  const reparto = repartir({
    montoMinor: 10000000,
    porcentajes
  });

  return new MovilidadIngreso({
    empresaId: oid(),
    sedeId: oid(),
    usuarioId: oid(),
    moneda: "COP",
    tipo: "viaje",
    montoMinor: 10000000,
    porcentajes,
    distribucion: {
      gananciaMinor: reparto.gananciaMinor,
      compensacionDuenoMinor:
        reparto.compensacionDuenoMinor,
      impuestosMinor: reparto.impuestosMinor,
      operacionMinor: reparto.operacionMinor
    },
    ...extra
  });
}

test("Conserva ingresos anteriores sin vinculo", async () => {
  const ingreso = crear();

  await ingreso.validate();

  assert.equal(
    ingreso.vinculoContable,
    undefined
  );
});

test("Acepta vinculo contable completo", async () => {
  const ingreso = crear({
    vinculoContable: {
      ventaId: oid(),
      movimientoId: oid(),
      version: 1
    }
  });

  await ingreso.validate();

  assert.equal(
    ingreso.vinculoContable.version,
    1
  );
});

test("Rechaza vinculo sin venta", async () => {
  await assert.rejects(
    crear({
      vinculoContable: {
        movimientoId: oid(),
        version: 1
      }
    }).validate()
  );
});

test("Rechaza vinculo sin movimiento", async () => {
  await assert.rejects(
    crear({
      vinculoContable: {
        ventaId: oid(),
        version: 1
      }
    }).validate()
  );
});

test("Rechaza version no autorizada", async () => {
  await assert.rejects(
    crear({
      vinculoContable: {
        ventaId: oid(),
        movimientoId: oid(),
        version: 2
      }
    }).validate()
  );
});

test("Rechaza identificador contable invalido", async () => {
  await assert.rejects(
    crear({
      vinculoContable: {
        ventaId: "invalido",
        movimientoId: oid(),
        version: 1
      }
    }).validate()
  );
});

test("Vinculo no modifica distribucion historica", async () => {
  const ingreso = crear();

  const antes =
    ingreso.distribucion.toObject();

  ingreso.vinculoContable = {
    ventaId: oid(),
    movimientoId: oid(),
    version: 1
  };

  await ingreso.validate();

  assert.deepEqual(
    ingreso.distribucion.toObject(),
    antes
  );
});

test("Indice unico parcial para venta", () => {
  const indice =
    MovilidadIngreso.schema.indexes().find(
      ([campos, opciones]) =>
        opciones.name ===
        "uq_movilidad_ingreso_venta"
    );

  assert.ok(indice);
  assert.equal(indice[1].unique, true);

  assert.deepEqual(
    indice[0],
    {
      empresaId: 1,
      sedeId: 1,
      "vinculoContable.ventaId": 1
    }
  );

  assert.deepEqual(
    indice[1].partialFilterExpression,
    {
      "vinculoContable.ventaId": {
        $type: "objectId"
      }
    }
  );
});

test("Indice unico parcial para movimiento", () => {
  const indice =
    MovilidadIngreso.schema.indexes().find(
      ([campos, opciones]) =>
        opciones.name ===
        "uq_movilidad_ingreso_movimiento"
    );

  assert.ok(indice);
  assert.equal(indice[1].unique, true);

  assert.deepEqual(
    indice[0],
    {
      empresaId: 1,
      sedeId: 1,
      "vinculoContable.movimientoId": 1
    }
  );

  assert.deepEqual(
    indice[1].partialFilterExpression,
    {
      "vinculoContable.movimientoId": {
        $type: "objectId"
      }
    }
  );
});

test("Conserva indice de idempotencia original", () => {
  const indice =
    MovilidadIngreso.schema.indexes().find(
      ([campos]) => campos.operationKey === 1
    );

  assert.ok(indice);
  assert.equal(indice[1].unique, true);
});
