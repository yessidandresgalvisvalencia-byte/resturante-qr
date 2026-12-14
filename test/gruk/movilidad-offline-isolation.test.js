"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateBatch
} = require("../../core/offline/offlineBatch.contract");

const context = Object.freeze({
  empresaId: "507f1f77bcf86cd799439011",
  sedeId: "507f1f77bcf86cd799439012",
  actorId: "507f1f77bcf86cd799439013"
});

function event(tipo, overrides = {}) {
  return {
    eventId: "01ARZ3NDEKTSV4RRFFQ69G5FAV",
    ...context,
    deviceId: "gruk_test_device",
    tipo,
    occurredAt: "2026-12-14T12:00:00.000Z",
    schemaVersion: 1,
    payload: { referencia: "prueba" },
    ...overrides
  };
}

for (const tipo of [
  "PEDIDO_REGISTRADO",
  "VENTA_REGISTRADA",
  "INVENTARIO_AJUSTADO"
]) {
  test(`Conserva contrato existente: ${tipo}`, () => {
    const result = validateBatch([event(tipo)], context);
    assert.equal(result.length, 1);
    assert.equal(result[0].tipo, tipo);
  });
}

for (const tipo of [
  "VEHICULO_REGISTRADO",
  "VEHICULO_ACTUALIZADO",
  "MOVILIDAD_VEHICULO_REGISTRADO",
  "MOVILIDAD_GASTO_REGISTRADO",
  "MOVILIDAD_SERVICIO_REGISTRADO"
]) {
  test(`Impide procesamiento financiero indebido: ${tipo}`, () => {
    assert.throws(
      () => validateBatch([event(tipo)], context),
      { code: "OFFLINE_INVALID_TYPE" }
    );
  });
}

for (const field of [
  "empresaId",
  "sedeId",
  "actorId"
]) {
  test(`Rechaza identidad alterada: ${field}`, () => {
    assert.throws(
      () => validateBatch([
        event("VEHICULO_REGISTRADO", {
          [field]: "507f1f77bcf86cd799439099"
        })
      ], context),
      { code: "OFFLINE_TENANT_MISMATCH" }
    );
  });
}

test("Rechaza lote mixto con operación vehicular", () => {
  assert.throws(
    () => validateBatch([
      event("VENTA_REGISTRADA"),
      event("VEHICULO_REGISTRADO", {
        eventId: "01ARZ3NDEKTSV4RRFFQ69G5FAW"
      })
    ], context),
    { code: "OFFLINE_INVALID_TYPE" }
  );
});

test("Rechaza sincronización sin contexto autenticado", () => {
  assert.throws(
    () => validateBatch([
      event("VEHICULO_REGISTRADO")
    ], null),
    { code: "OFFLINE_AUTH_REQUIRED" }
  );
});
