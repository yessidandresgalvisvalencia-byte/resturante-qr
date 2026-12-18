"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { crearSincronizador } = require(
  "../../public/js/gruk-movilidad-finanzas-sync"
);

function entorno(cambios = {}) {
  const context = {
    empresaId: "a".repeat(24),
    sedeId: "b".repeat(24),
    actorId: "c".repeat(24)
  };

  const operaciones = [
    { eventId: "operacion1" },
    { eventId: "operacion2" }
  ];

  const control = {
    lecturas: 0,
    envios: 0,
    eliminaciones: 0
  };

  const storage = {
    async listPending() {
      control.lecturas++;
      return operaciones.slice();
    },

    async confirmarPendiente({ operation }) {
      control.eliminaciones++;

      const indice = operaciones.findIndex(
        item => item.eventId === operation.eventId
      );

      if (indice >= 0) operaciones.splice(indice, 1);
    }
  };

  const sender = async () => {
    control.envios++;

    return {
      status: "SERVER_CONFIRMED",
      serverConfirmed: true
    };
  };

  const sync = crearSincronizador({
    context,
    isSessionCurrent: () => true,
    isOnline: () => true,
    authenticatedFetch: async () => {},
    storage,
    sender,
    lockManager: {
      async request(nombre, opciones, callback) {
        return callback({ name: nombre });
      }
    },
    ...cambios
  });

  return { sync, control };
}

test("01. Procesa operaciones confirmadas", async () => {
  const { sync, control } = entorno();
  const r = await sync.sincronizar();

  assert.equal(r.confirmadas, 2);
  assert.equal(control.eliminaciones, 2);
  assert.equal(r.estado, "COMPLETADO");
});

test("02. Offline no consulta ni envía", async () => {
  const { sync, control } = entorno({
    isOnline: () => false
  });

  const r = await sync.sincronizar();

  assert.equal(r.estado, "OFFLINE");
  assert.equal(control.lecturas, 0);
  assert.equal(control.envios, 0);
});

test("03. Sesión inválida bloquea sincronización", async () => {
  const { sync, control } = entorno({
    isSessionCurrent: () => false
  });

  const r = await sync.sincronizar();

  assert.equal(r.estado, "SESSION_BLOCKED");
  assert.equal(control.lecturas, 0);
});

for (const estado of [
  "PENDING_RETRY",
  "CONFLICT_REVIEW",
  "VALIDATION_REVIEW",
  "CONFIRMATION_INVALID",
  "SESSION_BLOCKED",
  "OFFLINE"
]) {
  test(`Conserva pendiente: ${estado}`, async () => {
    const { sync, control } = entorno({
      sender: async () => ({
        status: estado,
        serverConfirmed: false
      })
    });

    const r = await sync.sincronizar();

    assert.equal(r.confirmadas, 0);
    assert.equal(control.eliminaciones, 0);
  });
}

test("10. Evita ejecuciones concurrentes", async () => {
  const { sync, control } = entorno();

  const a = sync.sincronizar();
  const b = sync.sincronizar();

  assert.equal(a, b);

  await Promise.all([a, b]);

  assert.equal(control.lecturas, 2);
  assert.equal(control.envios, 2);
});

test("11. Revocación durante transporte", async () => {
  let activa = true;

  const { sync, control } = entorno({
    isSessionCurrent: () => activa,

    sender: async () => {
      activa = false;

      return {
        status: "SERVER_CONFIRMED",
        serverConfirmed: true
      };
    }
  });

  const r = await sync.sincronizar();

  assert.equal(r.estado, "SESSION_BLOCKED");
  assert.equal(control.eliminaciones, 0);
});

test("12. Detención explícita", async () => {
  const { sync, control } = entorno();

  sync.detener();

  const r = await sync.sincronizar();

  assert.equal(r.estado, "SESSION_BLOCKED");
  assert.equal(control.envios, 0);
});

test("13. Error de persistencia no confirma localmente", async () => {
  const { sync } = entorno({
    storage: {
      async listPending() {
        return [{ eventId: "operacion1" }];
      },

      async confirmarPendiente() {
        throw Error("INDEXEDDB_ERROR");
      }
    }
  });

  const r = await sync.sincronizar();

  assert.equal(r.confirmadas, 0);
  assert.equal(r.estado, "PENDING_RETRY");
});

test("14. Estado confirmado sin evidencia no elimina", async () => {
  const { sync, control } = entorno({
    sender: async () => ({
      status: "SERVER_CONFIRMED",
      serverConfirmed: false
    })
  });

  const r = await sync.sincronizar();

  assert.equal(r.confirmadas, 0);
  assert.equal(control.eliminaciones, 0);
});

test("15. Permite continuar después de una revisión", async () => {
  let contador = 0;

  const { sync, control } = entorno({
    sender: async () => {
      contador++;

      return contador === 1
        ? {
            status: "CONFLICT_REVIEW",
            serverConfirmed: false
          }
        : {
            status: "SERVER_CONFIRMED",
            serverConfirmed: true
          };
    }
  });

  const r = await sync.sincronizar();

  assert.equal(r.revision, 1);
  assert.equal(r.confirmadas, 1);
  assert.equal(control.eliminaciones, 1);
});

test("16. Recuperación después de error de red", async () => {
  let disponible = false;

  const { sync, control } = entorno({
    sender: async () => disponible
      ? {
          status: "SERVER_CONFIRMED",
          serverConfirmed: true
        }
      : {
          status: "PENDING_RETRY",
          serverConfirmed: false
        }
  });

  const primero = await sync.sincronizar();

  assert.equal(primero.confirmadas, 0);

  disponible = true;

  const segundo = await sync.sincronizar();

  assert.equal(segundo.confirmadas, 2);
  assert.equal(control.eliminaciones, 2);
});

test("17. Error inesperado conserva operaciones", async () => {
  const { sync, control } = entorno({
    sender: async () => {
      throw Error("TRANSPORT_ERROR");
    }
  });

  const r = await sync.sincronizar();

  assert.equal(r.estado, "PENDING_RETRY");
  assert.equal(control.eliminaciones, 0);
});

test("18. Cola vacía no genera movimientos", async () => {
  const { sync, control } = entorno({
    storage: {
      async listPending() {
        return [];
      },

      async confirmarPendiente() {
        throw Error("NO_DEBE_EJECUTARSE");
      }
    }
  });

  const r = await sync.sincronizar();

  assert.equal(r.examinadas, 0);
  assert.equal(r.confirmadas, 0);
  assert.equal(control.envios, 0);
});


test("19. Sin Web Locks conserva operaciones", async () => {
  const { sync, control } = entorno({
    lockManager: null
  });

  const r = await sync.sincronizar();

  assert.equal(r.estado, "LOCK_UNAVAILABLE");
  assert.equal(control.envios, 0);
  assert.equal(control.eliminaciones, 0);
});

test("20. Bloqueo ocupado impide sincronización", async () => {
  const { sync, control } = entorno({
    lockManager: {
      async request(nombre, opciones, callback) {
        return callback(null);
      }
    }
  });

  const r = await sync.sincronizar();

  assert.equal(r.estado, "SYNC_BUSY");
  assert.equal(control.envios, 0);
});

test("21. Detecta operaciones restantes después del lote", async () => {
  const operaciones = Array.from(
    { length: 101 },
    (_, i) => ({ eventId: String(i) })
  );

  const { sync } = entorno({
    storage: {
      async listPending({ limit }) {
        return operaciones.slice(0, limit);
      },
      async confirmarPendiente({ operation }) {
        const i = operaciones.findIndex(
          item => item.eventId === operation.eventId
        );

        if (i >= 0) operaciones.splice(i, 1);
      }
    }
  });

  const primero = await sync.sincronizar();

  assert.equal(primero.confirmadas, 100);
  assert.equal(primero.estado, "PENDIENTES_RESTANTES");

  const segundo = await sync.sincronizar();

  assert.equal(segundo.confirmadas, 1);
  assert.equal(segundo.estado, "COMPLETADO");
});
