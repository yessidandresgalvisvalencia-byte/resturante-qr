"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateRedistribution,
  redistribute
} = require(
  "../../core/costos/costos.redistribution.service"
);

const request = {

  operationId:
    "00000000-0000-4000-8000-000000000001",

  distribucionId:
    "507f1f77bcf86cd799439011",

  revisionEsperada: 0,

  motivo: "Reorganizacion departamental",

  lineas: [
    {
      codigo: "ADM",
      valor: "400.01",
      observacion: ""
    },
    {
      codigo: "OPS",
      valor: "600.00",
      observacion: ""
    }
  ]
};

test("redistribucion conserva centavos exactos", () => {

  const result = validateRedistribution(request);

  assert.equal(
    result.montoDistribuidoCentavos,
    "100001"
  );
});

test("redistribucion es determinista por codigo", () => {

  const a = validateRedistribution(request);

  const b = validateRedistribution({
    ...request,
    lineas: [...request.lineas].reverse()
  });

  assert.deepEqual(a, b);
});

test("redistribucion rechaza centros duplicados", () => {

  assert.throws(() =>
    validateRedistribution({

      ...request,

      lineas: [
        request.lineas[0],
        {
          ...request.lineas[1],
          codigo: "adm"
        }
      ]
    })
  );
});

test("redistribucion rechaza montos imprecisos", () => {

  for (const valor of [
    400.01, "0.00", "-1", "10.001", "1e3"
  ]) {

    assert.throws(() =>
      validateRedistribution({

        ...request,

        lineas: [{
          ...request.lineas[0],
          valor
        }]
      })
    );
  }
});

test("redistribucion rechaza autoridad del cliente", () => {

  assert.throws(() =>
    validateRedistribution({
      ...request,
      empresaId: request.distribucionId
    })
  );
});

test("redistribucion rechaza revision invalida", () => {

  assert.throws(() =>
    validateRedistribution({
      ...request,
      revisionEsperada: -1
    })
  );
});

test("redistribucion exige autenticacion", async () => {

  await assert.rejects(
    redistribute(null, request),
    /AUTENTICACION_REQUERIDA/
  );
});

test("redistribucion exige persistencia", async () => {

  await assert.rejects(

    redistribute({

      empresaId: "507f1f77bcf86cd799439012",
      sedeId: "507f1f77bcf86cd799439013",
      usuarioId: "507f1f77bcf86cd799439014",

      rol: "DUEÑO",
      identityType: "USUARIO",
      tokenVersion: 0

    }, request),

    /PERSISTENCIA_NO_DISPONIBLE/
  );
});
