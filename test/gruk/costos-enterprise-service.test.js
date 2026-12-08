"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  validateScope,
  canonicalId,
  verifyScopeInDatabase
} = require("../../core/costos/costos.security");

const {
  sha256,
  requestFingerprint,
  verifyReplay
} = require("../../core/costos/costos.idempotency");

const {
  REQUIRED,
  matchesIndex,
  assertRequiredIndexes
} = require("../../core/costos/costos.indexes");

const {
  createCenter,
  createDistribution,
  validateCreateCenter,
  sourceExpenseCents,
  allocationState
} = require("../../core/costos/costos.service");

const auth = Object.freeze({
  usuarioId: "507f1f77bcf86cd799439011",
  empresaId: "507f1f77bcf86cd799439012",
  sedeId: "507f1f77bcf86cd799439013",
  rol: "DUEÑO",
  identityType: "USUARIO",
  tokenVersion: 0
});

const center = Object.freeze({
  operationId: "00000000-0000-4000-8000-000000000001",
  codigo: "ADM-01",
  nombre: "Administracion"
});

test("servicio no conecta automaticamente a MongoDB", () => {
  assert.equal(mongoose.connection.readyState, 0);
});

test("contexto empresarial canonico", () => {
  const scope = validateScope(auth);

  assert.equal(scope.empresaId, auth.empresaId);
  assert.equal(scope.sedeId, auth.sedeId);
  assert.equal(scope.actorId, auth.usuarioId);
  assert.equal(scope.actorTipo, "USUARIO");
  assert.ok(Object.isFrozen(scope));
});

test("rechaza contexto no autenticado", () => {
  assert.throws(
    () => validateScope(null),
    /AUTENTICACION_REQUERIDA/
  );
});

test("rechaza empleados sin permiso", () => {
  assert.throws(
    () => validateScope({
      ...auth,
      rol: "EMPLEADO"
    }),
    /ROL_NO_AUTORIZADO/
  );
});

test("rechaza identidad desconocida", () => {
  assert.throws(
    () => validateScope({
      ...auth,
      identityType: "PERSONAL"
    }),
    /ACTOR_NO_ACREDITADO/
  );
});

test("rechaza sede ausente", () => {
  assert.throws(
    () => validateScope({
      ...auth,
      sedeId: null
    }),
    /IDENTIDAD_INVALIDA/
  );
});

test("rechaza operadores MongoDB en identificadores", () => {
  assert.throws(
    () => canonicalId({ $ne: null })
  );
});

test("rechaza version de sesion invalida", () => {
  for (const tokenVersion of [-1, 0.1, null, "1"]) {
    assert.throws(
      () => validateScope({
        ...auth,
        tokenVersion
      })
    );
  }
});

test("creacion valida centro empresarial", () => {
  assert.deepEqual(
    validateCreateCenter(center),
    center
  );
});

test("rechaza autoridad enviada desde formulario", () => {
  for (const key of [
    "empresaId",
    "sedeId",
    "restaurantId",
    "estado",
    "revision",
    "actorId"
  ]) {
    assert.throws(
      () => validateCreateCenter({
        ...center,
        [key]: "manipulado"
      }),
      /CAMPO_NO_PERMITIDO/
    );
  }
});

test("hash independiente del orden de propiedades", () => {
  assert.equal(
    sha256({ a: 1, b: 2 }),
    sha256({ b: 2, a: 1 })
  );
});

test("hash rechaza numeros fraccionarios", () => {
  assert.throws(() => sha256({ monto: 0.1 }));
});

test("hash rechaza getters", () => {
  const value = {};

  Object.defineProperty(value, "monto", {
    get() {
      throw Error("NO_EJECUTAR");
    }
  });

  assert.throws(
    () => sha256(value),
    /ACCESOR_INVALIDO/
  );
});

test("hash rechaza profundidad excesiva", () => {
  let value = {};

  for (let i = 0; i < 30; i++) {
    value = { nested: value };
  }

  assert.throws(() => sha256(value));
});

test("huella cambia entre empresas", () => {
  const scope = validateScope(auth);

  const first = requestFingerprint(
    scope,
    "CENTRO_CREADO",
    center
  );

  const second = requestFingerprint(
    {
      ...scope,
      empresaId: "507f1f77bcf86cd799439014"
    },
    "CENTRO_CREADO",
    center
  );

  assert.notEqual(first, second);
});

test("huella cambia al modificar solicitud", () => {
  const scope = validateScope(auth);

  assert.notEqual(
    requestFingerprint(
      scope,
      "CENTRO_CREADO",
      center
    ),

    requestFingerprint(
      scope,
      "CENTRO_CREADO",
      { ...center, nombre: "Otro" }
    )
  );
});

function replayFixture() {
  const scope = validateScope(auth);
  const action = "CENTRO_CREADO";

  const requestHash = requestFingerprint(
    scope,
    action,
    center
  );

  const expected = {
    ...scope,
    action,
    requestHash
  };

  const record = {
    empresaId: scope.empresaId,
    sedeId: scope.sedeId,
    actorId: scope.actorId,
    actorTipo: scope.actorTipo,
    action,
    requestHash,
    operationId: center.operationId,
    resourceId: auth.usuarioId,
    revisionPosterior: 0
  };

  return { record, expected };
}

test("reintento identico devuelve confirmacion registrada", () => {
  const { record, expected } = replayFixture();

  const result = verifyReplay(record, expected);

  assert.equal(result.repetido, true);
  assert.equal(result.confirmado, true);
  assert.equal(result.revision, 0);
});

test("reintento con contenido diferente rechazado", () => {
  const { record, expected } = replayFixture();

  assert.throws(
    () => verifyReplay(
      record,
      {
        ...expected,
        requestHash: "a".repeat(64)
      }
    ),
    /CONFLICTO_IDEMPOTENCIA/
  );
});

test("reintento de otro actor rechazado", () => {
  const { record, expected } = replayFixture();

  assert.throws(
    () => verifyReplay(
      record,
      {
        ...expected,
        actorId: auth.sedeId
      }
    ),
    /CONFLICTO_IDEMPOTENCIA/
  );
});

test("gasto original conserva centavos", () => {
  assert.equal(
    sourceExpenseCents({
      estado: "registrado",
      monto: 100.01,
      updatedAt: new Date()
    }),
    10001n
  );
});

test("gasto anulado rechazado", () => {
  assert.throws(
    () => sourceExpenseCents({
      estado: "anulado",
      monto: 100,
      updatedAt: new Date()
    })
  );
});

test("gasto historico con precision invalida rechazado", () => {
  assert.throws(
    () => sourceExpenseCents({
      estado: "registrado",
      monto: 100.001,
      updatedAt: new Date()
    }),
    /PRECISION_NO_ACREDITADA/
  );
});

test("gasto sin fecha verificable rechazado", () => {
  assert.throws(
    () => sourceExpenseCents({
      estado: "registrado",
      monto: 100
    })
  );
});

test("clasifica cobertura parcial y completa", () => {
  assert.equal(
    allocationState(10000n, "5000"),
    "PARCIAL"
  );

  assert.equal(
    allocationState(10000n, "10000"),
    "COMPLETA"
  );
});

test("impide sobreasignacion de gasto", () => {
  assert.throws(
    () => allocationState(10000n, "10001"),
    /EXCEDE_GASTO_ORIGEN/
  );
});

test("indice unico correcto", () => {
  const expected = REQUIRED[0];

  assert.equal(
    matchesIndex({
      name: expected.name,
      unique: true,
      key: expected.keys
    }, expected),
    true
  );
});

test("indice no unico rechazado", () => {
  const expected = REQUIRED[0];

  assert.equal(
    matchesIndex({
      name: expected.name,
      unique: false,
      key: expected.keys
    }, expected),
    false
  );
});

test("indice parcial no acredita unicidad completa", () => {
  const expected = REQUIRED[0];

  assert.equal(
    matchesIndex({
      name: expected.name,
      unique: true,
      key: expected.keys,
      partialFilterExpression: {
        estado: "ACTIVO"
      }
    }, expected),
    false
  );
});

test("indice disperso rechazado", () => {
  const expected = REQUIRED[0];

  assert.equal(
    matchesIndex({
      name: expected.name,
      unique: true,
      key: expected.keys,
      sparse: true
    }, expected),
    false
  );
});

test("verificacion bloquea indices inexistentes", async () => {
  const fake = {
    collection: {
      indexes: async () => []
    }
  };

  await assert.rejects(
    assertRequiredIndexes({
      Centro: fake,
      Distribucion: fake,
      Operacion: fake
    }),
    /INDICE_REQUERIDO_AUSENTE/
  );
});

test("verificacion admite indices declarados completos", async () => {
  const models = {};

  for (const name of [
    "Centro",
    "Distribucion",
    "Operacion"
  ]) {
    models[name] = {
      collection: {
        indexes: async () =>
          REQUIRED.filter(
            expected => expected.model === name
          ).map(expected => ({
            name: expected.name,
            unique: true,
            key: expected.keys
          }))
      }
    };
  }

  assert.equal(
    await assertRequiredIndexes(models),
    true
  );
});

function fakeModel(value) {
  return {
    findOne() {
      return {
        session() {
          return {
            lean: async () => value
          };
        }
      };
    }
  };
}

test("autorizacion rechaza empresa inexistente", async () => {
  await assert.rejects(
    verifyScopeInDatabase(
      validateScope(auth),
      {
        Empresa: fakeModel(null)
      },
      {}
    ),
    /EMPRESA_NO_AUTORIZADA/
  );
});

test("autorizacion rechaza sede no acreditada", async () => {
  await assert.rejects(
    verifyScopeInDatabase(
      validateScope(auth),
      {
        Empresa: fakeModel({
          configuracion: { moneda: "COP" }
        }),
        Sede: fakeModel(null)
      },
      {}
    ),
    /SEDE_NO_AUTORIZADA/
  );
});

test("autorizacion rechaza sesion revocada", async () => {
  await assert.rejects(
    verifyScopeInDatabase(
      validateScope(auth),
      {
        Empresa: fakeModel({
          configuracion: { moneda: "COP" }
        }),
        Sede: fakeModel({}),
        Usuario: fakeModel({
          tokenVersion: 1
        })
      },
      {}
    ),
    /ACTOR_NO_AUTORIZADO/
  );
});

test("centro no confirma sin persistencia disponible", async () => {
  await assert.rejects(
    createCenter(auth, center),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("distribucion no confirma sin persistencia disponible", async () => {
  await assert.rejects(
    createDistribution(auth, {
      operationId: center.operationId,
      gastoId: auth.usuarioId,
      concepto: "Energia",
      tipo: "servicio_publico",
      valor: "100.01",
      departamento: "ADM-01",
      metodo: "directo",
      observacion: "",
      periodo: "2026-12"
    }),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("pruebas no establecen conexion a MongoDB", () => {
  assert.equal(mongoose.connection.readyState, 0);
});
