"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");

const outbox = require(
  "../../public/js/gruk-movilidad-outbox"
);

const { buildOperationIdentity } = require(
  "../../core/offline/offlineMovilidadIdentity.contract"
);

const context = Object.freeze({
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
});

const payload = {
  tipo: "motocicleta",
  marca: "Marca",
  modelo: "Modelo",
  placa: "ABC12D",
  anio: 2025,
  combustible: "gasolina",
  propiedad: "propio",
  kilometrajeInicial: 1000,
  kilometrajeActual: 1200
};

function fixture() {
  const operation = outbox.createOperation({
    context,
    payload,
    cryptoSource: webcrypto
  });

  const identity = buildOperationIdentity({
    context,
    eventId: operation.eventId,
    payload: operation.payload
  });

  const confirmation = {
    status: "SERVER_CONFIRMED",
    serverConfirmed: true,
    eventId: operation.eventId,
    vehicleId: "d".repeat(24),
    operationKey: identity.operationKey,
    payloadHash: identity.payloadHash
  };

  return {
    context,
    operation,
    confirmation,
    cryptoSource: webcrypto,
    isSessionCurrent: () => true
  };
}

test("Valida confirmacion compatible con backend", async () => {
  const args = fixture();

  const verified = await outbox.validateConfirmation(args);

  assert.equal(
    verified.receipt.operationKey,
    args.confirmation.operationKey
  );

  assert.equal(
    verified.receipt.payloadHash,
    args.confirmation.payloadHash
  );

  assert.equal(
    verified.receipt.vehicleId,
    args.confirmation.vehicleId
  );
});

test("Comprobante de confirmacion inmutable", async () => {
  const verified =
    await outbox.validateConfirmation(fixture());

  assert.equal(Object.isFrozen(verified), true);
  assert.equal(Object.isFrozen(verified.receipt), true);
  assert.equal(Object.isFrozen(verified.scope), true);
});

for (const [key, value] of [
  ["operationKey", "0".repeat(64)],
  ["payloadHash", "0".repeat(64)],
  ["eventId", "01ARZ3NDEKTSV4RRFFQ69G5FAV"],
  ["vehicleId", "invalid"],
  ["serverConfirmed", false],
  ["status", "PENDING_RETRY"]
]) {
  test(`Rechaza comprobante alterado: ${key}`, async () => {
    const args = fixture();

    args.confirmation[key] = value;

    await assert.rejects(
      outbox.validateConfirmation(args),
      /MOVILIDAD_CONFIRMATION_/
    );
  });
}

for (const key of [
  "empresaId",
  "sedeId",
  "actorId"
]) {
  test(`Rechaza confirmacion ajena: ${key}`, async () => {
    const args = fixture();

    args.context = {
      ...context,
      [key]: "e".repeat(24)
    };

    await assert.rejects(
      outbox.validateConfirmation(args),
      /MOVILIDAD_RECORD_INVALID/
    );
  });
}

test("Rechaza modificacion posterior del payload", async () => {
  const args = fixture();

  args.operation = {
    ...args.operation,
    payload: {
      ...args.operation.payload,
      kilometrajeActual: 2000
    }
  };

  await assert.rejects(
    outbox.validateConfirmation(args),
    /MOVILIDAD_CONFIRMATION_HASH_MISMATCH/
  );
});

test("Rechaza contenido no canonico", async () => {
  const args = fixture();

  args.operation = {
    ...args.operation,
    payload: {
      ...args.operation.payload,
      placa: "abc12d"
    }
  };

  await assert.rejects(
    outbox.validateConfirmation(args),
    /MOVILIDAD_CONFIRMATION_PAYLOAD_INVALID/
  );
});

test("Rechaza registro con estado incorrecto", async () => {
  const args = fixture();

  args.operation = {
    ...args.operation,
    syncStatus: "confirmed"
  };

  await assert.rejects(
    outbox.validateConfirmation(args),
    /MOVILIDAD_RECORD_INVALID/
  );
});

test("Bloquea confirmacion sin sesion vigente", async () => {
  const args = fixture();

  args.isSessionCurrent = () => false;

  await assert.rejects(
    outbox.markConfirmed(args),
    /MOVILIDAD_SESSION_CHANGED/
  );
});

test("No confirma sin criptografia", async () => {
  const args = fixture();

  args.cryptoSource = {};

  await assert.rejects(
    outbox.validateConfirmation(args),
    /MOVILIDAD_CRYPTO_REQUIRED/
  );
});

test("No confirma si IndexedDB no esta disponible", async () => {
  if (globalThis.indexedDB) return;

  await assert.rejects(
    outbox.markConfirmed(fixture()),
    /MOVILIDAD_INDEXEDDB_UNAVAILABLE/
  );
});

test("Conserva API anterior de captura y consulta", () => {
  for (const key of [
    "identity",
    "tenantKey",
    "newEventId",
    "snapshotPayload",
    "createOperation",
    "validateRecord",
    "enqueue",
    "listPending",
    "markConfirmed"
  ]) {
    assert.equal(typeof outbox[key], "function");
  }
});
