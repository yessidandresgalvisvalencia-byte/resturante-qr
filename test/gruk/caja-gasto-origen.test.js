"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Gasto = require("../../models/Gasto");
const MovimientoCaja = require(
  "../../core/finanzas/models/MovimientoCaja"
);

const { registrarMovimientoDesdeEvento } =
  require("../../core/finanzas/caja.service");

const empresaId = "111111111111111111111111";
const sedeId = "222222222222222222222222";
const gastoId = "333333333333333333333333";
const version = new Date("2026-12-08T12:00:00Z");

const gasto = {
  _id: gastoId,
  empresaId,
  sedeId,
  estado: "registrado",
  estadoPago: "pagado",
  monto: 1000.25,
  metodoPago: "efectivo",
  updatedAt: version,
  metadata: {}
};

const payload = {
  gastoId,
  empresaId,
  sedeId,
  monto: 1000.25,
  estadoPago: "pagado",
  estadoPagoAnterior: "pendiente",
  metodoPago: "efectivo",
  sourceUpdatedAt: version,
  fecha: version
};

function simularSesion(t) {
  const session = {
    inTransaction: () => true,
    withTransaction: async fn => fn(),
    endSession: async () => {}
  };

  t.mock.method(mongoose, "startSession",
    async () => session);

  t.mock.method(Gasto.collection, "updateOne",
    async (filter, update, options) => {
      assert.equal(options.session, session);
      return { matchedCount: 1, modifiedCount: 1 };
    });
}

function consultaSimulada(value) {
  return {
    session() { return this; },
    sort() { return this; },
    lean: async () => value,
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    }
  };
}

async function ejecutar(datos) {
  return registrarMovimientoDesdeEvento({
    eventName: "GASTO_PAGO_ACTUALIZADO",
    occurredAt: version,
    payload: { ...payload, ...datos }
  }, { emitirEvento: false });
}

test("BS rechaza origen inexistente sin consultar caja",
async t => {
  simularSesion(t);
  t.mock.method(Gasto, "findOne", () => consultaSimulada(null));

  t.mock.method(MovimientoCaja, "find", () => {
    assert.fail("No debe consultar movimientos");
  });

  const resultado = await ejecutar({});

  assert.equal(resultado.creado, false);
  assert.equal(resultado.ignorado, true);
  assert.equal(resultado.motivo,
    "GASTO_ORIGEN_NO_ACREDITADO");
});

test("BS rechaza importe adulterado",
async t => {
  simularSesion(t);
  t.mock.method(Gasto, "findOne", () => consultaSimulada(gasto));

  const resultado = await ejecutar({
    monto: 1000.26
  });

  assert.equal(resultado.creado, false);
  assert.equal(resultado.ignorado, true);
});

test("BS origen legitimo alcanza conciliacion",
async t => {
  simularSesion(t);
  const existente = {
    _id: "444444444444444444444444",
    empresaId,
    sedeId,
    origenTipo: "GASTO",
    origenId: gastoId,
    monto: 1000.25
  };

  t.mock.method(Gasto, "findOne", filtro => {
    assert.equal(filtro.empresaId, empresaId);
    assert.equal(filtro.sedeId, sedeId);
    assert.equal(filtro._id, gastoId);
    assert.equal(+filtro.updatedAt, +version);

    return consultaSimulada(gasto);
  });

  t.mock.method(MovimientoCaja, "find", () => consultaSimulada([existente]));

  t.mock.method(MovimientoCaja, "exists",
    () => consultaSimulada(null));

  t.mock.method(MovimientoCaja, "create", () => {
    assert.fail("No debe duplicar movimientos");
  });

  const resultado = await ejecutar({});

  assert.equal(resultado.ignorado, false);
  assert.equal(resultado.creado, false);
  assert.equal(resultado.deduplicado, true);
  assert.equal(resultado.movimiento._id, existente._id);
});

test("BS pruebas no abren conexiones externas", () => {
  assert.equal(mongoose.connection.readyState, 0);
});
