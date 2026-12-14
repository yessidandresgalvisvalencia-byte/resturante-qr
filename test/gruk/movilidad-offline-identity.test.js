"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildOperationIdentity,
  classifyReplay
} = require(
  "../../core/offline/offlineMovilidadIdentity.contract"
);

const context = {
  empresaId: "507f1f77bcf86cd799439011",
  sedeId: "507f1f77bcf86cd799439012",
  actorId: "507f1f77bcf86cd799439013"
};

const eventId = "01ARZ3NDEKTSV4RRFFQ69G5FAV";

const payload = {
  placa: "ABC12D",
  kilometrajeInicial: 1000,
  kilometrajeActual: 1200,
  tipo: "motocicleta"
};

function identity(overrides = {}) {
  return buildOperationIdentity({
    context,
    eventId,
    payload,
    ...overrides
  });
}

test("Genera identidad determinista", () => {
  assert.deepEqual(identity(), identity());
});

test("Orden de campos no altera identidad", () => {
  const reordered = Object.fromEntries(
    Object.entries(payload).reverse()
  );

  assert.deepEqual(
    identity(),
    identity({ payload: reordered })
  );
});

test("Operacion nueva", () => {
  assert.equal(
    classifyReplay(null, identity()),
    "NUEVA"
  );
});

test("Reenvio identico", () => {
  assert.equal(
    classifyReplay(identity(), identity()),
    "REPETIDA"
  );
});

test("Mismo evento con contenido diferente", () => {
  assert.throws(
    () => classifyReplay(
      identity(),
      identity({
        payload: {
          ...payload,
          kilometrajeActual: 1300
        }
      })
    ),
    { code: "MOVILIDAD_EVENT_CONFLICT" }
  );
});

for (const field of [
  "empresaId",
  "sedeId",
  "actorId"
]) {
  test(`Aislamiento de ${field}`, () => {
    const other = identity({
      context: {
        ...context,
        [field]: "507f1f77bcf86cd799439099"
      }
    });

    assert.notEqual(
      identity().operationKey,
      other.operationKey
    );

    assert.throws(
      () => classifyReplay(identity(), other),
      { code: "MOVILIDAD_OPERATION_MISMATCH" }
    );
  });
}

test("Rechaza ausencia de contexto", () => {
  assert.throws(
    () => identity({ context: null }),
    { code: "MOVILIDAD_AUTH_REQUIRED" }
  );
});

test("Rechaza evento invalido", () => {
  assert.throws(
    () => identity({ eventId: "invalido" }),
    { code: "MOVILIDAD_INVALID_EVENT" }
  );
});

for (const field of [
  "empresaId",
  "sedeId",
  "actorId",
  "usuarioId",
  "creadoPor",
  "moneda",
  "_id",
  "estado"
]) {
  test(`Protege campo ${field}`, () => {
    assert.throws(
      () => identity({
        payload: {
          ...payload,
          [field]: "manipulado"
        }
      }),
      { code: "MOVILIDAD_PROTECTED_FIELD" }
    );
  });
}

test("Rechaza operadores MongoDB", () => {
  assert.throws(
    () => identity({
      payload: { "$set": { placa: "ABC12D" } }
    }),
    { code: "MOVILIDAD_UNSAFE_KEY" }
  );
});

test("Rechaza contaminacion de prototipo", () => {
  assert.throws(
    () => identity({
      payload: JSON.parse(
        '{"__proto__":{"admin":true}}'
      )
    }),
    { code: "MOVILIDAD_UNSAFE_KEY" }
  );
});

test("Rechaza numeros inseguros", () => {
  assert.throws(
    () => identity({
      payload: {
        ...payload,
        kilometrajeActual: Infinity
      }
    }),
    { code: "MOVILIDAD_INVALID_NUMBER" }
  );
});

test("Rechaza contenido excesivo", () => {
  assert.throws(
    () => identity({
      payload: { marca: "x".repeat(17000) }
    }),
    { code: "MOVILIDAD_PAYLOAD_TOO_LARGE" }
  );
});

test("Identidad inmutable", () => {
  assert.equal(
    Object.isFrozen(identity()),
    true
  );
});
