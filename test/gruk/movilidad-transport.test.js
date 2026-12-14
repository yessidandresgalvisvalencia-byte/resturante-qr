"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");

const transport = require(
  "../../public/js/gruk-movilidad-transport"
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

const operation = {
  ...context,
  tenantKey: Object.values(context).join(":"),
  eventId: "01ARZ3NDEKTSV4RRFFQ69G5FAV",
  tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
  schemaVersion: 1,
  syncStatus: "pending",
  payload
};

const identity = buildOperationIdentity({
  context,
  eventId: operation.eventId,
  payload
});

function response(status = 201, overrides = {}) {
  return {
    status,
    json: async () => ({
      ok: true,
      replayed: status === 200,
      vehiculo: {
        _id: "d".repeat(24),
        creadoPor: context.actorId,
        operationKey: identity.operationKey,
        payloadHash: identity.payloadHash,
        ...overrides
      }
    })
  };
}

function send(fetcher, overrides = {}) {
  return transport.sendOperation({
    operation,
    context,
    isSessionCurrent: () => true,
    authenticatedFetch: fetcher,
    cryptoSource: webcrypto,
    ...overrides
  });
}

test("Confirma registro persistente HTTP 201", async () => {
  const result = await send(async () => response());

  assert.equal(result.status, "SERVER_CONFIRMED");
  assert.equal(result.serverConfirmed, true);
});

test("Confirma repeticion idempotente HTTP 200", async () => {
  const result = await send(async () => response(200));

  assert.equal(result.serverConfirmed, true);
  assert.equal(result.replayed, true);
});

test("Conserva identificador y payload en cada reintento", async () => {
  const requests = [];

  const fetcher = async (url, options) => {
    requests.push({
      url,
      body: options.body,
      key: options.headers["Idempotency-Key"]
    });

    throw new TypeError("Network unavailable");
  };

  await send(fetcher);
  await send(fetcher);

  assert.deepEqual(requests[0], requests[1]);
  assert.equal(requests[0].key, operation.eventId);
  assert.equal(requests[0].url, "/api/movilidad/vehiculos");
});

test("Fallo de red conserva operacion pendiente", async () => {
  const result = await send(async () => {
    throw new TypeError("Offline");
  });

  assert.equal(result.status, "PENDING_RETRY");
  assert.equal(result.serverConfirmed, false);
});

for (const [code, expected] of [
  [401, "SESSION_BLOCKED"],
  [403, "SESSION_BLOCKED"],
  [409, "CONFLICT_REVIEW"],
  [400, "VALIDATION_REVIEW"],
  [422, "VALIDATION_REVIEW"],
  [429, "PENDING_RETRY"],
  [500, "PENDING_RETRY"],
  [503, "PENDING_RETRY"]
]) {
  test(`HTTP ${code}: ${expected}`, async () => {
    const result = await send(async () => response(code));

    assert.equal(result.status, expected);
    assert.equal(result.serverConfirmed, false);
  });
}

for (const key of ["empresaId", "sedeId", "actorId"]) {
  test(`Bloquea cambio de ${key}`, async () => {
    let called = false;

    await assert.rejects(
      send(async () => {
        called = true;
      }, {
        context: {
          ...context,
          [key]: "e".repeat(24)
        }
      }),
      /MOVILIDAD_SCOPE_MISMATCH/
    );

    assert.equal(called, false);
  });
}

test("Bloquea sesion vencida antes del envio", async () => {
  await assert.rejects(
    send(async () => {
      assert.fail("No debe enviar");
    }, {
      isSessionCurrent: () => false
    }),
    /MOVILIDAD_SESSION_CHANGED/
  );
});

test("Bloquea cambio de sesion durante el envio", async () => {
  let active = true;

  await assert.rejects(
    send(async () => {
      active = false;
      return response();
    }, {
      isSessionCurrent: () => active
    }),
    /MOVILIDAD_SESSION_CHANGED/
  );
});

for (const [key, value] of [
  ["operationKey", "0".repeat(64)],
  ["payloadHash", "0".repeat(64)],
  ["creadoPor", "e".repeat(24)],
  ["_id", "invalid"]
]) {
  test(`Rechaza confirmacion con ${key} incorrecto`, async () => {
    const result = await send(async () =>
      response(201, { [key]: value })
    );

    assert.equal(result.status, "CONFIRMATION_INVALID");
    assert.equal(result.serverConfirmed, false);
  });
}

test("Rechaza HTTP 200 sin confirmacion de replay", async () => {
  const r = response(200);
  const data = await r.json();
  data.replayed = false;
  r.json = async () => data;

  const result = await send(async () => r);

  assert.equal(result.status, "CONFIRMATION_INVALID");
});

test("Rechaza identidad inyectada en payload", async () => {
  await assert.rejects(
    send(async () => {
      assert.fail("No debe enviar");
    }, {
      operation: {
        ...operation,
        payload: {
          ...payload,
          empresaId: "e".repeat(24)
        }
      }
    }),
    /MOVILIDAD_PAYLOAD_INVALID/
  );
});

test("Respuesta ilegible no confirma persistencia", async () => {
  const result = await send(async () => ({
    status: 201,
    json: async () => {
      throw new SyntaxError("Invalid JSON");
    }
  }));

  assert.equal(result.serverConfirmed, false);
  assert.equal(result.status, "PENDING_RETRY");
});
