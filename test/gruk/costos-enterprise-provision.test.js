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
