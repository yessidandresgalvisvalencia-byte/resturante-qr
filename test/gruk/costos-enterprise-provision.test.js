"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const mongoose = require("mongoose");

const {

  HISTORY_INDEX,
  HISTORY_KEY,

  validHistoryIndex,

  assertCostInfrastructure,

  provisionIsolatedCostIndexes

} = require(
  "../../core/costos/costos.provision"
);

const {

  costsEnabled,

  mountEnterpriseCosts

} = require(
  "../../core/costos/costos.mount"
);

function indexFixture() {

  return {

    name: HISTORY_INDEX,

    key: { ...HISTORY_KEY }

  };
}

test("activacion deshabilitada por defecto", () => {

  for (const value of [
    undefined, "", "false", "1", "TRUE"
  ]) {

    assert.equal(

      costsEnabled({

        GRUK_COSTOS_ENTERPRISE_ENABLED:
          value

      }),

      false
    );
  }
});

test("activacion exige valor explicito", () => {

  assert.equal(

    costsEnabled({

      GRUK_COSTOS_ENTERPRISE_ENABLED:
        "true"

    }),

    true
  );
});

test("montaje deshabilitado no registra rutas", () => {

  let calls = 0;

  assert.equal(

    mountEnterpriseCosts({

      use() {
        calls++;
      }

    }, {}),

    false
  );

  assert.equal(calls, 0);
});

test("montaje habilitado conserva prefijo empresarial", () => {

  const mounts = [];

  assert.equal(

    mountEnterpriseCosts({

      use(path, router) {

        mounts.push({
          path,
          router
        });
      }

    }, {

      GRUK_COSTOS_ENTERPRISE_ENABLED:
        "true"

    }),

    true
  );

  assert.equal(mounts.length, 1);

  assert.equal(
    mounts[0].path,
    "/api/costos"
  );

  assert.equal(
    typeof mounts[0].router,
    "function"
  );
});

test("indice historial tiene orden exacto", () => {

  assert.equal(

    validHistoryIndex(indexFixture()),

    true
  );

  assert.equal(

    validHistoryIndex({

      ...indexFixture(),

      key: { ...HISTORY_KEY, revision: 1 }

    }),

    false
  );
});

test("indice historial rechaza configuracion incompleta", () => {

  for (const extra of [

    { hidden: true },

    { sparse: true },

    { unique: true },

    { expireAfterSeconds: 60 },

    { partialFilterExpression: { estado: 1 } },

    { collation: { locale: "es" } }

  ]) {

    assert.equal(

      validHistoryIndex({

        ...indexFixture(),

        ...extra

      }),

      false
    );
  }
});

test("infraestructura no confirma sin persistencia", async () => {

  await assert.rejects(

    assertCostInfrastructure(),

    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("instalador no abre conexion automaticamente", async () => {

  await assert.rejects(

    provisionIsolatedCostIndexes(),

    /PERSISTENCIA_NO_DISPONIBLE/
  );

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
test("AZ infraestructura disponible permite continuar", async () => {
  const { infrastructureGuard } =
    require("../../core/costos/costos.mount");

  let continued = 0;

  await infrastructureGuard(async () => true)(
    {},
    {
      set(key, value) {
        assert.equal(key, "Cache-Control");
        assert.equal(value, "private, no-store");
      }
    },
    () => { continued++; }
  );

  assert.equal(continued, 1);
});

test("AZ infraestructura fallida bloquea operaciones", async () => {
  const { infrastructureGuard } =
    require("../../core/costos/costos.mount");

  for (const verify of [
    async () => false,
    async () => undefined,
    async () => { throw Error("PRIVATE_INTERNAL_ERROR"); }
  ]) {
    let continued = 0;
    let status = 0;
    let body;

    await infrastructureGuard(verify)(
      {},
      {
        set() {},
        status(value) {
          status = value;
          return this;
        },
        json(value) {
          body = value;
          return this;
        }
      },
      () => { continued++; }
    );

    assert.equal(continued, 0);
    assert.equal(status, 503);
    assert.deepEqual(body, {
      ok: false,
      codigo: "COSTOS_INFRAESTRUCTURA_NO_DISPONIBLE"
    });
  }
});
