"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(
  __dirname, "../.."
);

const source = fs.readFileSync(

  path.join(root, "public/js/costos.js"),

  "utf8"
);

const box = {
  module: { exports: {} }
};

vm.runInNewContext(source, box);

const api =
  box.module.exports.grukCostosAdminWrite;

const uuid =
  "a8bc2700-19ca-4b04-81ac-106c5674e999";

const resource =
  "507f1f77bcf86cd799439011";

test("escrituras conserva centavos exactos", () => {

  assert.equal(
    api.money("1000.01"),
    "1000.01"
  );

  assert.equal(
    api.money("1000.1"),
    "1000.10"
  );
});

test("escrituras rechaza importe ambiguo", () => {

  for (const value of [

    "1,000",

    "1e3",

    "0",

    "-1",

    "1.001",

    100,

    "90071992547409.92"

  ]) {

    assert.throws(() => api.money(value));

  }
});

test("creacion visual no transmite autoridad empresarial", () => {

  const operation = api.makeOperation(

    "createCenter",

    {

      codigo: "ADM",

      nombre: "Administración",

      empresaId: resource

    },

    uuid
  );

  const body = JSON.parse(operation.body);

  assert.equal(operation.method, "POST");
  assert.equal(operation.path, "/centros");

  assert.equal(body.operationId, uuid);

  assert.equal(
    Object.hasOwn(body, "empresaId"),
    false
  );
});

test("edicion visual conserva revision", () => {

  const operation = api.makeOperation(

    "updateCenter",

    {

      centroId: resource,

      revisionEsperada: 3,

      nombre: "Operaciones"

    },

    uuid
  );

  assert.equal(operation.method, "PATCH");

  assert.equal(

    JSON.parse(operation.body).revisionEsperada,

    3
  );
});

test("archivado visual exige motivo", () => {

  assert.throws(() => api.makeOperation(

    "archiveCenter",

    {

      centroId: resource,

      revisionEsperada: 0,

      motivo: "x"

    },

    uuid
  ));
});

test("distribucion visual referencia gasto original", () => {

  const operation = api.makeOperation(

    "createDistribution",

    {

      gastoId: resource,

      concepto: "Servicios públicos",

      tipo: "servicio_publico",

      valor: "500.01",

      departamento: "ADM",

      metodo: "directo",

      periodo: "2026-12",

      observacion: ""

    },

    uuid
  );

  const data = JSON.parse(operation.body);

  assert.equal(
    operation.path,
    "/distribuciones"
  );

  assert.equal(data.gastoId, resource);
  assert.equal(data.valor, "500.01");
});

test("redistribucion visual admite varios centros", () => {

  const operation = api.makeOperation(

    "redistribute",

    {

      distribucionId: resource,

      revisionEsperada: 1,

      motivo: "Ajuste empresarial",

      lineas: [

        {

          codigo: "ADM",

          valor: "400.01"

        },

        {

          codigo: "OPE",

          valor: "600.00"

        }

      ]

    },

    uuid
  );

  const data = JSON.parse(operation.body);

  assert.equal(operation.method, "PATCH");
  assert.equal(data.lineas.length, 2);
  assert.equal(data.lineas[0].valor, "400.01");
});

test("redistribucion visual rechaza centro duplicado", () => {

  assert.throws(() => api.makeOperation(

    "redistribute",

    {

      distribucionId: resource,

      revisionEsperada: 0,

      motivo: "Ajuste empresarial",

      lineas: [

        { codigo: "ADM", valor: "1" },

        { codigo: "adm", valor: "2" }

      ]

    },

    uuid
  ));
});

test("reversion visual conserva revision y motivo", () => {

  const operation = api.makeOperation(

    "reverse",

    {

      distribucionId: resource,

      revisionEsperada: 2,

      motivo: "Reversión autorizada"

    },

    uuid
  );

  assert.equal(

    operation.path,

    "/distribuciones/reversion"
  );

  assert.equal(

    JSON.parse(operation.body).revisionEsperada,

    2
  );
});

test("operacion pendiente mantiene cuerpo inmutable", () => {

  const operation = api.makeOperation(

    "createCenter",

    {

      codigo: "ADM",

      nombre: "Administración"

    },

    uuid
  );

  assert.equal(
    Object.isFrozen(operation),
    true
  );

  assert.equal(
    JSON.parse(operation.body).operationId,
    uuid
  );
});

test("escritura exige confirmacion explicita del servidor", () => {

  const operation = {
    operationId: uuid
  };

  const response = {

    ok: true,

    confirmado: true,

    operationId: uuid,

    resourceId: resource,

    revision: 0

  };

  assert.equal(
    api.confirmed(response, operation),
    true
  );

  assert.equal(

    api.confirmed({

      ...response,

      confirmado: false

    }, operation),

    false
  );

  assert.equal(

    api.confirmed({

      ...response,

      operationId: "otra"

    }, operation),

    false
  );
});

test("interfaz administrativa declara seis escrituras", () => {

  assert.equal(

    Object.keys(api.operations).length,

    6
  );
});
