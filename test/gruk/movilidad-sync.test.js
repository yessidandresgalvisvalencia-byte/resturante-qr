"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createCoordinator } = require(
  "../../public/js/gruk-movilidad-sync"
);

const context = Object.freeze({
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
});

function operation(suffix = "V") {
  return {
    ...context,
    tenantKey: Object.values(context).join(":"),
    eventId: "01ARZ3NDEKTSV4RRFFQ69G5FA" + suffix,
    tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
    schemaVersion: 1,
    syncStatus: "pending",
    payload: {
      placa: "ABC12D"
    }
  };
}

function confirmation(op) {
  return {
    status: "SERVER_CONFIRMED",
    serverConfirmed: true,
    eventId: op.eventId,
    vehicleId: "d".repeat(24),
    operationKey: "e".repeat(64),
    payloadHash: "f".repeat(64)
  };
}

function setup(overrides = {}) {
  const sent = [];
  const committed = [];

  const coordinator = createCoordinator({
    context,
    isSessionCurrent: () => true,
    isOnline: () => true,
    authenticatedFetch: async () => {},
    outbox: {
      listPending: async () => [
        operation("V"),
        operation("W")
      ]
    },
    transport: {
      sendOperation: async ({ operation: op }) => {
        sent.push(op.eventId);
        return confirmation(op);
      }
    },
    persistConfirmation: async ({
      operation: op,
      confirmation: receipt
    }) => {
      committed.push(op.eventId);

      return {
        committed: true,
        eventId: op.eventId,
        vehicleId: receipt.vehicleId
      };
    },
    ...overrides
  });

  return {
    coordinator,
    sent,
    committed
  };
}

test("Sincroniza operaciones secuencialmente", async () => {
  const { coordinator, sent, committed } = setup();

  const report = await coordinator.synchronize();

  assert.equal(report.status, "BATCH_COMPLETED");
  assert.equal(report.processed, 2);
  assert.equal(report.confirmed, 2);
  assert.deepEqual(sent, committed);
});

test("No opera sin conexion", async () => {
  const { coordinator, sent } = setup({
    isOnline: () => false
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "OFFLINE");
  assert.equal(sent.length, 0);
});

test("No opera con sesion invalida", async () => {
  const { coordinator, sent } = setup({
    isSessionCurrent: () => false
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "SESSION_BLOCKED");
  assert.equal(sent.length, 0);
});

test("Impide sincronizaciones simultaneas del mismo contexto", async () => {
  let release;

  const waiting = new Promise(resolve => {
    release = resolve;
  });

  const first = setup({
    outbox: {
      listPending: async () => {
        await waiting;
        return [];
      }
    }
  });

  const second = setup();

  const running = first.coordinator.synchronize();

  try {
    const report = await second.coordinator.synchronize();

    assert.equal(report.status, "ALREADY_RUNNING");
    assert.equal(second.sent.length, 0);
  } finally {
    release();
    await running;
  }
});

test("Libera bloqueo despues de sincronizar", async () => {
  const { coordinator } = setup();

  await coordinator.synchronize();

  const report = await coordinator.synchronize();

  assert.equal(report.status, "BATCH_COMPLETED");
});

for (const key of ["empresaId", "sedeId", "actorId"]) {
  test(`Bloquea operacion ajena por ${key}`, async () => {
    const { coordinator, sent } = setup({
      outbox: {
        listPending: async () => [
          operation(),
          {
            ...operation("W"),
            [key]: "9".repeat(24)
          }
        ]
      }
    });

    const report = await coordinator.synchronize();

    assert.equal(report.status, "OUTBOX_INVALID");
    assert.equal(sent.length, 0);
  });
}

test("Rechaza eventos repetidos dentro del lote", async () => {
  const { coordinator, sent } = setup({
    outbox: {
      listPending: async () => [
        operation(),
        operation()
      ]
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "OUTBOX_INVALID");
  assert.equal(sent.length, 0);
});

test("Rechaza tenantKey manipulado", async () => {
  const { coordinator, sent } = setup({
    outbox: {
      listPending: async () => [{
        ...operation(),
        tenantKey: "otro"
      }]
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "OUTBOX_INVALID");
  assert.equal(sent.length, 0);
});

test("No confirma si falla persistencia local", async () => {
  const { coordinator, sent } = setup({
    persistConfirmation: async () => {
      throw new Error("IndexedDB unavailable");
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "LOCAL_CONFIRMATION_FAILED");
  assert.equal(report.confirmed, 0);
  assert.equal(report.pending, 1);
  assert.equal(sent.length, 1);
});

test("Exige confirmacion de transaccion local", async () => {
  const { coordinator } = setup({
    persistConfirmation: async () => ({
      committed: false
    })
  });

  const report = await coordinator.synchronize();

  assert.equal(report.confirmed, 0);
  assert.equal(report.status, "LOCAL_CONFIRMATION_FAILED");
});

test("Rechaza comprobante local de otro evento", async () => {
  const { coordinator } = setup({
    persistConfirmation: async () => ({
      committed: true,
      eventId: operation("Z").eventId,
      vehicleId: "d".repeat(24)
    })
  });

  const report = await coordinator.synchronize();

  assert.equal(report.confirmed, 0);
  assert.equal(report.status, "LOCAL_CONFIRMATION_FAILED");
});

test("Rechaza confirmacion remota de otro evento", async () => {
  const { coordinator, committed } = setup({
    transport: {
      sendOperation: async () =>
        confirmation(operation("Z"))
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "CONFIRMATION_INVALID");
  assert.equal(committed.length, 0);
});

for (const status of [
  "PENDING_RETRY",
  "SESSION_BLOCKED",
  "CONFLICT_REVIEW",
  "VALIDATION_REVIEW",
  "CONFIRMATION_INVALID"
]) {
  test(`Detiene lote ante ${status}`, async () => {
    const { coordinator, committed } = setup({
      transport: {
        sendOperation: async () => ({
          status,
          serverConfirmed: false
        })
      }
    });

    const report = await coordinator.synchronize();

    assert.equal(report.status, status);
    assert.equal(report.processed, 1);
    assert.equal(report.confirmed, 0);
    assert.equal(committed.length, 0);
  });
}

test("Detecta cambio de sesion durante envio", async () => {
  let active = true;

  const { coordinator, committed } = setup({
    isSessionCurrent: () => active,
    transport: {
      sendOperation: async ({ operation: op }) => {
        active = false;
        return confirmation(op);
      }
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "SESSION_BLOCKED");
  assert.equal(committed.length, 0);
});

test("Detiene lote al perder conexion", async () => {
  let online = true;

  const { coordinator } = setup({
    isOnline: () => online,
    persistConfirmation: async ({
      operation: op,
      confirmation: receipt
    }) => {
      online = false;

      return {
        committed: true,
        eventId: op.eventId,
        vehicleId: receipt.vehicleId
      };
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "OFFLINE");
  assert.equal(report.confirmed, 1);
  assert.equal(report.processed, 1);
});

test("Dispose bloquea nuevas sincronizaciones", async () => {
  const { coordinator, sent } = setup();

  coordinator.dispose();

  const report = await coordinator.synchronize();

  assert.equal(report.status, "SESSION_BLOCKED");
  assert.equal(sent.length, 0);
});

test("Rechaza limite excesivo", async () => {
  const { coordinator } = setup();

  await assert.rejects(
    coordinator.synchronize({ limit: 101 }),
    /MOVILIDAD_SYNC_LIMIT_INVALID/
  );
});

test("Rechaza respuesta de outbox superior al limite", async () => {
  const { coordinator, sent } = setup();

  const report = await coordinator.synchronize({
    limit: 1
  });

  assert.equal(report.status, "OUTBOX_INVALID");
  assert.equal(sent.length, 0);
});

test("Outbox vacio finaliza sin enviar", async () => {
  const { coordinator, sent } = setup({
    outbox: {
      listPending: async () => []
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "BATCH_COMPLETED");
  assert.equal(report.confirmed, 0);
  assert.equal(sent.length, 0);
});

test("Bloquea fallo de lectura IndexedDB", async () => {
  const { coordinator, sent } = setup({
    outbox: {
      listPending: async () => {
        throw new Error("IndexedDB unavailable");
      }
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "OUTBOX_UNAVAILABLE");
  assert.equal(sent.length, 0);
});

test("Bloquea excepcion de transporte", async () => {
  const { coordinator, committed } = setup({
    transport: {
      sendOperation: async () => {
        throw new Error("Transport failure");
      }
    }
  });

  const report = await coordinator.synchronize();

  assert.equal(report.status, "TRANSPORT_BLOCKED");
  assert.equal(report.confirmed, 0);
  assert.equal(committed.length, 0);
});

test("Exige adaptador de persistencia real", () => {
  assert.throws(
    () => setup({
      persistConfirmation: undefined
    }),
    /MOVILIDAD_SYNC_CONFIGURATION_INVALID/
  );
});
