"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  validateExpenseGuard,
  guardExpense
} = require(
  "../../core/costos/costos.expense.guard"
);

const scope = {
  empresaId: "507f1f77bcf86cd799439011",
  sedeId: "507f1f77bcf86cd799439012"
};

const expense = {

  _id: "507f1f77bcf86cd799439013",

  ...scope,

  estado: "registrado",
  monto: 1000.01,

  updatedAt: new Date(
    "2026-12-01T12:00:00Z"
  )
};

test("guardia conserva identidad e importe", () => {

  const filter = validateExpenseGuard(
    scope,
    expense
  );

  assert.equal(
    String(filter.empresaId),
    scope.empresaId
  );

  assert.equal(
    String(filter.sedeId),
    scope.sedeId
  );

  assert.equal(filter.monto, expense.monto);

  assert.equal(
    filter.updatedAt.getTime(),
    expense.updatedAt.getTime()
  );
});

test("guardia rechaza otra empresa", () => {

  assert.throws(() =>
    validateExpenseGuard(scope, {
      ...expense,
      empresaId: expense._id
    })
  );
});

test("guardia rechaza otra sede", () => {

  assert.throws(() =>
    validateExpenseGuard(scope, {
      ...expense,
      sedeId: expense._id
    })
  );
});

test("guardia rechaza gasto anulado", () => {

  assert.throws(() =>
    validateExpenseGuard(scope, {
      ...expense,
      estado: "anulado"
    })
  );
});

test("guardia exige version temporal valida", () => {

  assert.throws(() =>
    validateExpenseGuard(scope, {
      ...expense,
      updatedAt: null
    })
  );
});

test("guardia rechaza importes invalidos", () => {

  for (const monto of [
    null, NaN, Infinity,
    -1, 0, "1000", 1000.001
  ]) {

    assert.throws(() =>
      validateExpenseGuard(scope, {
        ...expense,
        monto
      })
    );
  }
});

test("guardia exige transaccion activa", async () => {

  await assert.rejects(
    guardExpense(scope, expense, null),
    /GUARDIA_NO_TRANSACCIONAL/
  );
});

test("guardia no conecta automaticamente", () => {

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
