"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateHistoryQuery,
  verifyHistoryRecord,
  listHistory
} = require(
  "../../core/costos/costos.history.service"
);

const id = "507f1f77bcf86cd799439011";

test("historial acepta filtro empresarial canonico", () => {

  const result = validateHistoryQuery({
    distribucionId: id
  });

  assert.equal(result.distribucionId, id);
  assert.equal(result.limite, 20);
  assert.equal(result.cursor, null);
});

test("historial rechaza autoridad del cliente", () => {

  assert.throws(() =>
    validateHistoryQuery({
      distribucionId: id,
      empresaId: id
    })
  );
});

test("historial rechaza operadores de consulta", () => {

  assert.throws(() =>
    validateHistoryQuery({
      distribucionId: { $ne: null }
    })
  );
});

test("historial limita paginacion", () => {

  for (const limite of [
    "0", "51", "1.5", "-1", "1e2", 20
  ]) {

    assert.throws(() =>
      validateHistoryQuery({
        distribucionId: id,
        limite
      })
    );
  }
});

test("historial rechaza evidencia inexistente", () => {

  assert.equal(
    verifyHistoryRecord({}, null, {}),
    false
  );
});

test("historial exige autenticacion", async () => {

  await assert.rejects(
    listHistory(null, {
      distribucionId: id
    }),
    /AUTENTICACION_REQUERIDA/
  );
});
