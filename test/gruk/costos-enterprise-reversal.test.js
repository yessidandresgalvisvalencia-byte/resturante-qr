"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  validateReversal,
  reverseDistribution
} = require(
  "../../core/costos/costos.reversal.service"
);

const request = Object.freeze({

  operationId:
    "00000000-0000-4000-8000-000000000001",

  distribucionId:
    "507f1f77bcf86cd799439011",

  revisionEsperada: 0,

  motivo: "Correccion administrativa"
});

const actor = {

  usuarioId: "507f1f77bcf86cd799439012",
  empresaId: "507f1f77bcf86cd799439013",
  sedeId: "507f1f77bcf86cd799439014",

  rol: "DUEÑO",
  identityType: "USUARIO",
  tokenVersion: 0
};

test("reversion acepta contrato canonico", () => {

  assert.deepEqual(
    validateReversal(request),
    request
  );
});

test("reversion normaliza motivo", () => {

  assert.equal(
    validateReversal({

      ...request,
      motivo: "  Correccion autorizada  "

    }).motivo,

    "Correccion autorizada"
  );
});

test("reversion exige motivo valido", () => {

  for (const motivo of [
    "",
    "abc",
    null,
    500,
    "a".repeat(1001),
    "texto\u0000oculto"
  ]) {

    assert.throws(
      () => validateReversal({
        ...request,
        motivo
      }),
      /MOTIVO_INVALIDO/
    );
  }
});

test("reversion exige revision valida", () => {

  for (const revisionEsperada of [
    -1, 0.5, null, "0", Infinity
  ]) {

    assert.throws(
      () => validateReversal({
        ...request,
        revisionEsperada
      }),
      /REVISION_INVALIDA/
    );
  }
});

test("reversion rechaza autoridad del cliente", () => {

  for (const field of [
    "empresaId",
    "sedeId",
    "restaurantId",
    "actorId",
    "estado",
    "monto"
  ]) {

    assert.throws(
      () => validateReversal({

        ...request,
        [field]: "manipulado"

      })
    );
  }
});

test("reversion rechaza getters", () => {

  const input = { ...request };

  Object.defineProperty(input, "motivo", {

    get() {
      throw Error("GETTER_NO_AUTORIZADO");
    }
  });

  assert.throws(
    () => validateReversal(input),
    /CAMPO_REVERSO_INVALIDO/
  );
});

test("reversion rechaza identificador inyectado", () => {

  assert.throws(
    () => validateReversal({

      ...request,
      distribucionId: { $ne: null }

    })
  );
});

test("reversion rechaza UUID invalido", () => {

  assert.throws(
    () => validateReversal({

      ...request,
      operationId: "duplicado"

    })
  );
});

test("reversion exige autenticacion", async () => {

  await assert.rejects(
    reverseDistribution(null, request),
    /AUTENTICACION_REQUERIDA/
  );
});

test("reversion rechaza rol empleado", async () => {

  await assert.rejects(
    reverseDistribution({

      ...actor,
      rol: "EMPLEADO"

    }, request),

    /ROL_NO_AUTORIZADO/
  );
});

test("reversion no confirma sin MongoDB", async () => {

  await assert.rejects(
    reverseDistribution(actor, request),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("reversion no establece conexion automatica", () => {

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
