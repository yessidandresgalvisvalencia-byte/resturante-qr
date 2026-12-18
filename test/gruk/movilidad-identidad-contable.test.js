"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  construirIdentidadContable,
  verificarRepeticion
} = require(
  "../../core/movilidad/identidad-contable.service"
);

const base = {
  scope: {
    empresaId: "a".repeat(24),
    sedeId: "b".repeat(24),
    usuarioId: "c".repeat(24)
  },
  operacion: {
    operationKey: "d".repeat(64),
    payloadHash: "e".repeat(64)
  },
  tipo: "GASTO"
};

const crear = cambios =>
  construirIdentidadContable({
    ...base,
    ...cambios
  });

test("identidad determinista", () => {
  assert.deepEqual(crear(), crear());
});

test("identificador compatible con ObjectId", () => {
  assert.match(crear().origenId, /^[a-f0-9]{24}$/);
});

test("clave contable completa SHA256", () => {
  assert.match(crear().clave, /^[a-f0-9]{64}$/);
});

test("aislamiento entre empresas", () => {
  assert.notEqual(
    crear().clave,
    crear({
      scope: {
        ...base.scope,
        empresaId: "1".repeat(24)
      }
    }).clave
  );
});

test("aislamiento entre sedes", () => {
  assert.notEqual(
    crear().clave,
    crear({
      scope: {
        ...base.scope,
        sedeId: "2".repeat(24)
      }
    }).clave
  );
});

test("aislamiento entre usuarios", () => {
  assert.notEqual(
    crear().clave,
    crear({
      scope: {
        ...base.scope,
        usuarioId: "3".repeat(24)
      }
    }).clave
  );
});

test("ingreso y gasto tienen identidades distintas", () => {
  assert.notEqual(
    crear().clave,
    crear({ tipo: "INGRESO" }).clave
  );
});

test("operaciones diferentes no comparten clave", () => {
  assert.notEqual(
    crear().clave,
    crear({
      operacion: {
        ...base.operacion,
        operationKey: "4".repeat(64)
      }
    }).clave
  );
});

test("reintento legitimo conserva identidad", () => {
  const resultado = verificarRepeticion(
    crear(), crear()
  );

  assert.equal(resultado.repetida, true);
});

test("payload diferente genera conflicto", () => {
  const otra = crear({
    operacion: {
      ...base.operacion,
      payloadHash: "5".repeat(64)
    }
  });

  assert.equal(crear().clave, otra.clave);

  assert.throws(
    () => verificarRepeticion(crear(), otra),
    { code: "MOVILIDAD_EVENT_CONFLICT" }
  );
});

test("rechaza evidencia de otra empresa", () => {
  const otra = crear({
    scope: {
      ...base.scope,
      empresaId: "6".repeat(24)
    }
  });

  assert.throws(
    () => verificarRepeticion(crear(), otra),
    { code: "IDENTIDAD_CONTABLE_INCONSISTENTE" }
  );
});

test("rechaza alcance incompleto", () => {
  assert.throws(
    () => crear({ scope: {} }),
    { code: "IDENTIDAD_CONTABLE_INVALIDA" }
  );
});

test("rechaza operacion sin clave", () => {
  assert.throws(
    () => crear({ operacion: {} }),
    { code: "IDENTIDAD_CONTABLE_INVALIDA" }
  );
});

test("rechaza tipo contable desconocido", () => {
  assert.throws(
    () => crear({ tipo: "OTRO" }),
    /TIPO_CONTABLE_INVALIDO/
  );
});

test("rechaza evidencia inexistente", () => {
  assert.throws(
    () => verificarRepeticion(null, crear()),
    /EVIDENCIA_CONTABLE_REQUERIDA/
  );
});

test("identidad inmutable", () => {
  assert.equal(Object.isFrozen(crear()), true);
});

test("10000 operaciones con identidades distintas", () => {
  const claves = new Set();
  const origenes = new Set();

  for (let i = 0; i < 10000; i++) {
    const identidad = crear({
      operacion: {
        ...base.operacion,
        operationKey: i.toString(16).padStart(64, "0")
      }
    });

    assert.equal(
      claves.has(identidad.clave), false
    );

    assert.equal(
      origenes.has(identidad.origenId), false
    );

    claves.add(identidad.clave);
    origenes.add(identidad.origenId);
  }

  assert.equal(claves.size, 10000);
  assert.equal(origenes.size, 10000);
});
