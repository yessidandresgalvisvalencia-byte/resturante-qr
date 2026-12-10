"use strict";

const { fail } = require("./costos.errors");

const REQUIRED = Object.freeze([
  Object.freeze({
    model: "Centro",
    name: "uq_centro_costo_tenant_sede_codigo",
    keys: Object.freeze({
      empresaId: 1,
      sedeId: 1,
      codigo: 1
    })
  }),

  Object.freeze({
    model: "Distribucion",
    name: "uq_distribucion_tenant_gasto",
    keys: Object.freeze({
      empresaId: 1,
      gastoId: 1
    })
  }),

  Object.freeze({
    model: "Operacion",
    name: "uq_operacion_costo_tenant_uuid",
    keys: Object.freeze({
      empresaId: 1,
      operationId: 1
    })
  }),

  Object.freeze({
    model: "Operacion",
    name: "uq_operacion_costo_revision",
    keys: Object.freeze({
      empresaId: 1,
      sedeId: 1,
      resourceId: 1,
      revisionPosterior: 1
    })
  })
]);

function matchesIndex(index, expected) {
  if (
    !index ||
    index.name !== expected.name ||
    index.unique !== true ||
    index.sparse === true ||
    index.partialFilterExpression ||
    (index.collation && index.collation.locale !== "simple")
  ) {
    return false;
  }

  return JSON.stringify(
    Object.entries(index.key || {})
  ) === JSON.stringify(
    Object.entries(expected.keys)
  );
}

async function assertRequiredIndexes(models) {
  const cache = new Map();

  for (const expected of REQUIRED) {
    const model = models[expected.model];

    if (!model?.collection) {
      fail("COSTOS_MODELO_NO_DISPONIBLE", 503);
    }

    if (!cache.has(expected.model)) {
      let indexes;

      try {
        indexes = await model.collection.indexes();
      } catch {
        fail("COSTOS_INDICES_NO_VERIFICADOS", 503);
      }

      cache.set(expected.model, indexes);
    }

    const indexes = cache.get(expected.model);

    if (!indexes.some(
      index => matchesIndex(index, expected)
    )) {
      fail("COSTOS_INDICE_REQUERIDO_AUSENTE", 503);
    }
  }

  return true;
}

module.exports = Object.freeze({
  REQUIRED,
  matchesIndex,
  assertRequiredIndexes
});
