"use strict";

const mongoose = require("mongoose");

const Centro = require("./models/CentroCosto");
const Distribucion = require("./models/DistribucionCosto");
const Operacion = require("./models/OperacionCosto");

const {
  assertRequiredIndexes
} = require("./costos.indexes");

const { fail } = require("./costos.errors");

const COLLECTION =
  "gruk_costos_historial_redistribucion";

const HISTORY_INDEX =
  "ix_gruk_costos_historial_tenant_distribucion";

const HISTORY_KEY = Object.freeze({

  empresaId: 1,

  sedeId: 1,

  distribucionId: 1,

  _id: 1

});

const models = Object.freeze({

  Centro,

  Distribucion,

  Operacion

});

function validHistoryIndex(index) {

  if (
    !index ||
    index.name !== HISTORY_INDEX ||
    index.hidden === true ||
    index.sparse === true ||
    index.unique === true ||
    index.partialFilterExpression ||
    index.expireAfterSeconds !== undefined
  ) {
    return false;
  }

  if (
    index.collation &&
    index.collation.locale !== "simple"
  ) {
    return false;
  }

  return JSON.stringify(
    Object.entries(index.key ?? {})
  ) === JSON.stringify(
    Object.entries(HISTORY_KEY)
  );
}

function requireConnection() {

  if (
    mongoose.connection.readyState !== 1 ||
    !mongoose.connection.db
  ) {
    fail(
      "COSTOS_PERSISTENCIA_NO_DISPONIBLE",
      503
    );
  }
}

async function assertHistoryIndex() {

  requireConnection();

  let indexes;

  try {

    indexes = await mongoose.connection.db

      .collection(COLLECTION)

      .listIndexes()

      .toArray();

  } catch (error) {

    if (error.code === 26) {

      fail(
        "COSTOS_HISTORIAL_INDICE_NO_ACREDITADO",
        503
      );
    }

    throw error;
  }

  if (!indexes.some(validHistoryIndex)) {

    fail(
      "COSTOS_HISTORIAL_INDICE_NO_ACREDITADO",
      503
    );
  }

  return true;
}

async function assertCostInfrastructure() {

  requireConnection();

  await assertRequiredIndexes(models);

  await assertHistoryIndex();

  return true;
}

async function provisionIsolatedCostIndexes() {

  requireConnection();

  /*
   * Instalador limitado deliberadamente al
   * entorno temporal de integracion.
   *
   * No utilizar syncIndexes: podria eliminar
   * indices existentes.
   */

  const connection = mongoose.connection;

  if (

    process.env.NODE_ENV !== "test" ||

    process.env.GRUK_ISOLATED_TEST_CONFIRMATION !==
      "LOCAL_EPHEMERAL_ONLY" ||

    !/^gruk_costos_test_[a-f0-9]{32}$/
      .test(connection.name) ||

    !["127.0.0.1", "localhost"]
      .includes(connection.host)

  ) {

    fail(
      "COSTOS_PROVISION_NO_AUTORIZADA",
      403
    );
  }

  const hello = await connection.db

    .admin()

    .command({ hello: 1 });

  if (

    hello.setName !== "grukrs" ||

    hello.isWritablePrimary !== true

  ) {

    fail(
      "COSTOS_PROVISION_NO_AUTORIZADA",
      403
    );
  }

  for (const model of Object.values(models)) {

    await model.createIndexes();

  }

  await connection.db

    .collection(COLLECTION)

    .createIndex(

      { ...HISTORY_KEY },

      {
        name: HISTORY_INDEX,
        collation: { locale: "simple" }
      }

    );

  await assertCostInfrastructure();

  return Object.freeze({

    ok: true,

    indicesVerificados: true,

    entorno: "LOCAL_EPHEMERAL_ONLY"

  });
}

module.exports = Object.freeze({

  HISTORY_INDEX,
  HISTORY_KEY,

  validHistoryIndex,

  assertHistoryIndex,

  assertCostInfrastructure,

  provisionIsolatedCostIndexes

});
