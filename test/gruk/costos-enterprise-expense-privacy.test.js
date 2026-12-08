"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const Gasto = require("../../models/Gasto");

test("contador tecnico declarado como privado", () => {

  const field =
    Gasto.schema.path("_grukCostosFence");

  assert.ok(field);

  assert.equal(
    field.options.select,
    false
  );
});

test("serializacion de gasto oculta contador tecnico", () => {

  const doc = Gasto.hydrate({

    _id: "507f1f77bcf86cd799439011",

    empresaId:
      "507f1f77bcf86cd799439012",

    sedeId:
      "507f1f77bcf86cd799439013",

    concepto: "Gasto de prueba",

    categoria: "operaciones",

    monto: 1000.01,

    _grukCostosFence: 7

  });

  assert.equal(
    doc.get("_grukCostosFence"),
    7
  );

  assert.equal(

    Object.hasOwn(
      doc.toJSON(),
      "_grukCostosFence"
    ),

    false
  );

  assert.equal(
    doc.toJSON().monto,
    1000.01
  );
});

test("contador tecnico rechaza numeros invalidos", () => {

  const field =
    Gasto.schema.path("_grukCostosFence");

  const validator = field.validators.find(
    row => row.type === "user defined"
  );

  assert.ok(validator);

  for (const amount of [
    -1, 0.5, Infinity,
    Number.MAX_SAFE_INTEGER + 1
  ]) {

    assert.equal(
      validator.validator(amount),
      false
    );
  }

  assert.equal(
    validator.validator(1),
    true
  );
});
