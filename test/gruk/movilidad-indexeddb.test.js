"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const outbox = require(
  "../../public/js/gruk-movilidad-outbox.js"
);

const context = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

const payload = {
  tipo: "motocicleta",
  marca: "Marca",
  modelo: "Modelo",
  placa: "abc12d",
  anio: 2025,
  combustible: "gasolina",
  cilindrajeCC: 150,
  propiedad: "propio",
  kilometrajeInicial: 1000,
  kilometrajeActual: 1200,
  valorComercialMinor: 700000000,
  valorAdquisicionMinor: null,
  fechaAdquisicion: "2025-01-01"
};

const source = fs.readFileSync(
  path.join(
    __dirname,
    "../../public/js/gruk-movilidad-outbox.js"
  ),
  "utf8"
);

test("Genera ULID valido con criptografia", () => {
  const id = outbox.newEventId();

  assert.match(id, /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
});

test("Genera identidades diferentes", () => {
  const ids = Array.from(
    { length: 100 },
    () => outbox.newEventId()
  );

  assert.equal(new Set(ids).size, 100);
});

test("No permite generador inseguro", () => {
  assert.throws(
    () => outbox.newEventId(Date.now(), {}),
    /CRYPTO_REQUIRED/
  );
});

test("Captura vehicular pendiente", () => {
  const operation = outbox.createOperation({
    context,
    payload
  });

  assert.equal(operation.syncStatus, "pending");
  assert.equal(operation.payload.placa, "ABC12D");
  assert.equal(
    operation.tipo,
    "MOVILIDAD_VEHICULO_REGISTRADO"
  );

  assert.equal(
    outbox.validateRecord(operation, context),
    true
  );
});

test("Captura independiente del objeto original", () => {
  const input = { ...payload };

  const operation = outbox.createOperation({
    context,
    payload: input
  });

  input.placa = "XYZ98A";

  assert.equal(operation.payload.placa, "ABC12D");
  assert.equal(Object.isFrozen(operation.payload), true);
});

for (const field of ["empresaId", "sedeId", "actorId"]) {
  test(`Aislamiento IndexedDB por ${field}`, () => {
    const operation = outbox.createOperation({
      context,
      payload
    });

    const foreign = {
      ...context,
      [field]: "d".repeat(24)
    };

    assert.notEqual(
      outbox.tenantKey(context),
      outbox.tenantKey(foreign)
    );

    assert.throws(
      () => outbox.validateRecord(operation, foreign),
      /RECORD_INVALID/
    );
  });
}

for (const field of [
  "empresaId",
  "sedeId",
  "actorId",
  "usuarioId",
  "creadoPor",
  "moneda",
  "token",
  "password",
  "operationKey",
  "payloadHash",
  "_id",
  "$set"
]) {
  test(`Rechaza campo no autorizado: ${field}`, () => {
    assert.throws(
      () => outbox.snapshotPayload({
        ...payload,
        [field]: "manipulado"
      }),
      /FIELD_NOT_ALLOWED/
    );
  });
}

test("Rechaza getters manipulables", () => {
  const input = { ...payload };

  Object.defineProperty(input, "placa", {
    enumerable: true,
    get() {
      throw Error("NO_DEBE_EJECUTARSE");
    }
  });

  assert.throws(
    () => outbox.snapshotPayload(input),
    /PAYLOAD_INVALID/
  );
});

test("Rechaza retroceso de kilometraje", () => {
  assert.throws(
    () => outbox.snapshotPayload({
      ...payload,
      kilometrajeActual: 900
    }),
    /ODOMETER_INVALID/
  );
});

test("Rechaza importes inseguros", () => {
  assert.throws(
    () => outbox.snapshotPayload({
      ...payload,
      valorComercialMinor: Number.MAX_SAFE_INTEGER + 1
    }),
    /NUMBER_INVALID/
  );
});

test("Rechaza fechas inexistentes", () => {
  assert.throws(
    () => outbox.snapshotPayload({
      ...payload,
      fechaAdquisicion: "2025-02-30"
    }),
    /DATE_INVALID/
  );
});

test("Rechaza identidad ausente", () => {
  assert.throws(
    () => outbox.identity(null),
    /CONTEXT_REQUIRED/
  );
});

test("No permite captura sin sesion vigente", async () => {
  await assert.rejects(
    outbox.enqueue({
      context,
      payload,
      isSessionCurrent: () => false
    }),
    /SESSION_CHANGED/
  );
});

test("No permite lectura sin sesion vigente", async () => {
  await assert.rejects(
    outbox.listPending({
      context,
      isSessionCurrent: () => false
    }),
    /SESSION_CHANGED/
  );
});

test("No interpreta registros como ventas", () => {
  assert.doesNotMatch(
    source,
    /\/api\/sync\/batch|PEDIDO_REGISTRADO|VENTA_REGISTRADA/
  );
});

test("No utiliza almacenamiento local de credenciales", () => {
  assert.doesNotMatch(
    source,
    /localStorage|sessionStorage/
  );
});

test("Almacen vehicular independiente", () => {
  assert.match(
    source,
    /gruk-movilidad-offline-v1/
  );

  assert.match(
    source,
    /keyPath: \["tenantKey", "eventId"\]/
  );
});

test("Espera confirmacion de transaccion IndexedDB", () => {
  assert.match(
    source,
    /tx\.oncomplete = \(\) => resolve/
  );

  assert.match(
    source,
    /serverConfirmed: false/
  );
});

test("No elimina operaciones pendientes", () => {
  assert.doesNotMatch(
    source,
    /store\.delete|store\.clear|deleteDatabase/
  );
});
