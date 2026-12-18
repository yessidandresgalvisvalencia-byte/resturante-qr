"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");

const api = require(
  "../../public/js/gruk-movilidad-finanzas-offline"
);

const context = Object.freeze({
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
});

const now = Date.UTC(2026, 11, 16, 20);

const base = {
  context,
  tipo: "INGRESO",
  payload: {
    montoMinor: 10000000,
    tipo: "viaje",
    descripcion: "Servicio de mensajería"
  },
  isSessionCurrent: () => true,
  now,
  cryptoSource: webcrypto
};

function crear(cambios = {}) {
  return api.crearOperacion({
    ...base,
    ...cambios
  });
}

function validar(operation, cambios = {}) {
  return api.validarOperacion({
    context,
    operation,
    isSessionCurrent: () => true,
    ...cambios
  });
}

test("01. Ingreso pendiente con identidad válida", () => {
  const o = crear();

  assert.match(o.eventId, /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  assert.equal(o.syncStatus, "pending");
  assert.equal(o.serverConfirmed, false);
  assert.equal(o.payload.montoMinor, 10000000);
});

test("02. Gasto pendiente", () => {
  const o = crear({
    tipo: "GASTO",
    payload: {
      valorMinor: 500000,
      categoria: "combustible",
      descripcion: "Gasolina"
    }
  });

  assert.equal(o.payload.valorMinor, 500000);
  assert.equal(
    validar(o).endpoint,
    "/api/movilidad/finanzas/gastos"
  );
});

test("03. Fecha original conservada", () => {
  const o = crear();

  assert.equal(o.createdAt, new Date(now).toISOString());
  assert.equal(o.payload.fecha, o.createdAt);
});

test("04. Identidades distintas para ingresos legítimos iguales", () => {
  assert.notEqual(crear().eventId, crear().eventId);
});

test("05. Inmutabilidad de operación", () => {
  const o = crear();

  assert.ok(Object.isFrozen(o));
  assert.ok(Object.isFrozen(o.payload));
});

test("06. Rechaza empresa diferente", () => {
  assert.throws(() => validar(crear(), {
    context: {
      ...context,
      empresaId: "d".repeat(24)
    }
  }));
});

test("07. Rechaza sede diferente", () => {
  assert.throws(() => validar(crear(), {
    context: {
      ...context,
      sedeId: "d".repeat(24)
    }
  }));
});

test("08. Rechaza usuario diferente", () => {
  assert.throws(() => validar(crear(), {
    context: {
      ...context,
      actorId: "d".repeat(24)
    }
  }));
});

test("09. Rechaza sesión cerrada", () => {
  assert.throws(() => crear({
    isSessionCurrent: () => false
  }));
});

test("10. Rechaza sincronización con sesión revocada", () => {
  assert.throws(() => validar(crear(), {
    isSessionCurrent: () => false
  }));
});

test("11. No permite confirmar cobros offline", () => {
  assert.throws(() => crear({
    tipo: "COBRO"
  }));
});

test("12. No permite inyectar identidad", () => {
  for (const campo of [
    "empresaId", "sedeId", "usuarioId",
    "actorId", "moneda", "_id"
  ]) {
    assert.throws(() => crear({
      payload: {
        ...base.payload,
        [campo]: "inyectado"
      }
    }));
  }
});

test("13. No permite inyectar confirmación", () => {
  assert.throws(() => crear({
    payload: {
      ...base.payload,
      confirmacionCobro: true
    }
  }));
});

test("14. Rechaza valores monetarios inválidos", () => {
  for (const montoMinor of [
    0, -1, 1.5, NaN, Infinity,
    Number.MAX_SAFE_INTEGER + 1, "100"
  ]) {
    assert.throws(() => crear({
      payload: {
        ...base.payload,
        montoMinor
      }
    }));
  }
});

test("15. Rechaza tipo de ingreso desconocido", () => {
  assert.throws(() => crear({
    payload: {
      ...base.payload,
      tipo: "transferencia_inventada"
    }
  }));
});

test("16. Rechaza categoría desconocida", () => {
  assert.throws(() => crear({
    tipo: "GASTO",
    payload: {
      valorMinor: 100,
      categoria: "invalida",
      descripcion: ""
    }
  }));
});

test("17. No admite modificación de fecha original", () => {
  const o = crear();

  assert.throws(() => validar({
    ...o,
    payload: {
      ...o.payload,
      fecha: new Date(now + 1000).toISOString()
    }
  }));
});

test("18. Rechaza estado confirmado artificialmente", () => {
  const o = crear();

  assert.throws(() => validar({
    ...o,
    serverConfirmed: true
  }));
});

test("19. Rechaza estado de sincronización alterado", () => {
  assert.throws(() => validar({
    ...crear(),
    syncStatus: "confirmed"
  }));
});

test("20. Rechaza identificador manipulado", () => {
  assert.throws(() => validar({
    ...crear(),
    eventId: "invalido"
  }));
});

test("21. Rechaza versión desconocida", () => {
  assert.throws(() => validar({
    ...crear(),
    schemaVersion: 999
  }));
});

test("22. Rechaza campos ejecutables", () => {
  const payload = {
    ...base.payload
  };

  Object.defineProperty(payload, "descripcion", {
    enumerable: true,
    get() {
      throw Error("NO_DEBE_EJECUTARSE");
    }
  });

  assert.throws(
    () => crear({ payload }),
    /FINANZAS_PAYLOAD_INVALID/
  );
});

test("23. No admite fechas impuestas por el formulario", () => {
  assert.throws(() => crear({
    payload: {
      ...base.payload,
      fecha: "2020-01-01T00:00:00.000Z"
    }
  }));
});

test("24. Mantiene la misma identidad al reintentar", () => {
  const o = crear();

  const a = validar(o);
  const b = validar(JSON.parse(JSON.stringify(o)));

  assert.equal(a.eventId, b.eventId);
  assert.deepEqual(a.payload, b.payload);
});

test("25. Endpoint restringido a ingresos", () => {
  const o = crear();

  assert.equal(
    validar(o).endpoint,
    "/api/movilidad/finanzas/ingresos"
  );
});

test("26. Rechaza alteración de clave empresarial", () => {
  assert.throws(() => validar({
    ...crear(),
    tenantKey: "otra-empresa"
  }));
});

test("27. Rechaza mezcla de ingreso y gasto", () => {
  assert.throws(() => crear({
    payload: {
      ...base.payload,
      valorMinor: 100
    }
  }));
});

test("28. No guarda credenciales en la operación", () => {
  const o = crear();

  assert.deepEqual(
    Object.keys(o).sort(),
    [
      "empresaId", "sedeId", "actorId",
      "tenantKey", "eventId", "tipo",
      "schemaVersion", "payload",
      "syncStatus", "serverConfirmed", "createdAt"
    ].sort()
  );
});
