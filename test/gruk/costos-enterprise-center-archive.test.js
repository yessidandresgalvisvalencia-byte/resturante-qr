"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  validateArchive,
  archiveCenter
} = require(
  "../../core/costos/costos.center.archive"
);

const {
  guardActiveCenter
} = require(
  "../../core/costos/costos.center.guard"
);

const request = Object.freeze({

  operationId:
    "00000000-0000-4000-8000-000000000001",

  centroId:
    "507f1f77bcf86cd799439011",

  revisionEsperada: 0,

  motivo: "Departamento fuera de operacion"
});

const auth = {

  empresaId: "507f1f77bcf86cd799439012",
  sedeId: "507f1f77bcf86cd799439013",
  usuarioId: "507f1f77bcf86cd799439014",

  rol: "DUEÑO",
  identityType: "USUARIO",
  tokenVersion: 0
};

test("archivado valida contrato canonico", () => {

  assert.deepEqual(
    validateArchive(request),
    request
  );
});

test("archivado exige motivo valido", () => {

  for (const motivo of [
    "", null, 123, "abc",
    "a".repeat(1001),
    "texto\u0000invalido"
  ]) {

    assert.throws(
      () => validateArchive({
        ...request,
        motivo
      })
    );
  }
});

test("archivado rechaza autoridades externas", () => {

  for (const key of [
    "empresaId",
    "sedeId",
    "estado",
    "codigo",
    "actorId"
  ]) {

    assert.throws(
      () => validateArchive({
        ...request,
        [key]: "NO_AUTORIZADO"
      })
    );
  }
});

test("archivado rechaza revision invalida", () => {

  for (const revisionEsperada of [
    -1, null, 0.5, "0", Infinity
  ]) {

    assert.throws(
      () => validateArchive({
        ...request,
        revisionEsperada
      })
    );
  }
});

test("archivado rechaza UUID invalido", () => {

  assert.throws(
    () => validateArchive({
      ...request,
      operationId: "invalido"
    })
  );
});

test("archivado rechaza operador MongoDB", () => {

  assert.throws(
    () => validateArchive({
      ...request,
      centroId: { $ne: null }
    })
  );
});

test("archivado exige autenticacion", async () => {

  await assert.rejects(
    archiveCenter(null, request),
    /AUTENTICACION_REQUERIDA/
  );
});

test("archivado rechaza empleados", async () => {

  await assert.rejects(

    archiveCenter({
      ...auth,
      rol: "EMPLEADO"
    }, request),

    /ROL_NO_AUTORIZADO/
  );
});

test("archivado exige persistencia", async () => {

  await assert.rejects(
    archiveCenter(auth, request),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("guardia exige transaccion activa", async () => {

  await assert.rejects(
    guardActiveCenter(
      auth,
      { _id: request.centroId },
      null
    ),
    /GUARDIA_NO_TRANSACCIONAL/
  );
});

test("archivado no conecta automaticamente", () => {

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
