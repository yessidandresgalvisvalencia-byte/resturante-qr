"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  validateCenterUpdate,
  updateCenter
} = require(
  "../../core/costos/costos.center.service"
);

const input = Object.freeze({

  operationId:
    "00000000-0000-4000-8000-000000000001",

  centroId:
    "507f1f77bcf86cd799439011",

  revisionEsperada: 0,

  nombre: "Gestion Corporativa"

});

const auth = {

  usuarioId: "507f1f77bcf86cd799439012",
  empresaId: "507f1f77bcf86cd799439013",
  sedeId: "507f1f77bcf86cd799439014",

  rol: "DUEÑO",
  identityType: "USUARIO",
  tokenVersion: 0

};

test("actualizacion acepta contrato canonico", () => {

  assert.deepEqual(
    validateCenterUpdate(input),
    input
  );
});

test("actualizacion normaliza nombre", () => {

  assert.equal(
    validateCenterUpdate({

      ...input,
      nombre: "  Gestion Corporativa  "

    }).nombre,

    "Gestion Corporativa"
  );
});

test("actualizacion rechaza nombre invalido", () => {

  for (const nombre of [
    "",
    null,
    123,
    "a".repeat(121),
    "texto\u0000invalido"
  ]) {

    assert.throws(
      () => validateCenterUpdate({
        ...input,
        nombre
      })
    );
  }
});

test("actualizacion rechaza cambio de identidad", () => {

  for (const key of [
    "empresaId",
    "sedeId",
    "restaurantId",
    "codigo",
    "estado",
    "actorId"
  ]) {

    assert.throws(
      () => validateCenterUpdate({
        ...input,
        [key]: "CAMBIO_NO_AUTORIZADO"
      })
    );
  }
});

test("actualizacion rechaza revision invalida", () => {

  for (const revisionEsperada of [
    -1, 0.5, null, "0", Infinity
  ]) {

    assert.throws(
      () => validateCenterUpdate({

        ...input,
        revisionEsperada

      }),
      /REVISION_INVALIDA/
    );
  }
});

test("actualizacion rechaza UUID invalido", () => {

  assert.throws(
    () => validateCenterUpdate({
      ...input,
      operationId: "invalido"
    })
  );
});

test("actualizacion rechaza operador MongoDB", () => {

  assert.throws(
    () => validateCenterUpdate({
      ...input,
      centroId: { $ne: null }
    })
  );
});

test("actualizacion rechaza getters", () => {

  const request = { ...input };

  Object.defineProperty(request, "nombre", {

    get() {
      throw Error("GETTER_NO_PERMITIDO");
    }

  });

  assert.throws(
    () => validateCenterUpdate(request),
    /CAMPO_ACTUALIZACION_INVALIDO/
  );
});

test("actualizacion exige autenticacion", async () => {

  await assert.rejects(
    updateCenter(null, input),
    /AUTENTICACION_REQUERIDA/
  );
});

test("actualizacion rechaza empleados", async () => {

  await assert.rejects(

    updateCenter({
      ...auth,
      rol: "EMPLEADO"
    }, input),

    /ROL_NO_AUTORIZADO/
  );
});

test("actualizacion exige persistencia", async () => {

  await assert.rejects(
    updateCenter(auth, input),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("actualizacion no conecta automaticamente", () => {

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
