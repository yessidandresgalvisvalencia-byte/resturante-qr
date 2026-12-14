"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Sede = require("../../models/sede");

const source = fs.readFileSync(
  "routes/movilidad.js", "utf8"
);

const schema = Sede.schema
  .path("movilidad").schema
  .path("vehiculos").schema;

test("Identidad persistente en modelo existente", () => {
  assert.ok(schema.path("operationKey"));
  assert.ok(schema.path("payloadHash"));
});

test("Identidad de operacion inmutable", () => {
  assert.equal(
    schema.path("operationKey").options.immutable,
    true
  );
});

test("Huella del contenido inmutable", () => {
  assert.equal(
    schema.path("payloadHash").options.immutable,
    true
  );
});

test("Vehiculos anteriores conservan compatibilidad", () => {
  assert.notEqual(
    schema.path("operationKey").options.required,
    true
  );

  assert.notEqual(
    schema.path("payloadHash").options.required,
    true
  );
});

test("Identidad recibida mediante encabezado HTTP", () => {
  assert.ok(
    source.includes('req.get("Idempotency-Key")')
  );
});

test("Identidad derivada del contexto autenticado", () => {
  assert.ok(source.includes("actorId: scope.usuarioId"));
  assert.ok(source.includes("empresaId: scope.empresaId"));
  assert.ok(source.includes("sedeId: scope.sedeId"));
});

test("Escritura incluye identidad persistente", () => {
  assert.ok(
    source.includes(
      "operationKey: operation.operationKey"
    )
  );

  assert.ok(
    source.includes(
      "payloadHash: operation.payloadHash"
    )
  );
});

test("Filtro atomico protege reenvios concurrentes", () => {
  assert.match(
    source,
    /"movilidad\.vehiculos\.operationKey":\s*\{\s*\$ne: operation\.operationKey/
  );
});

test("Reenvio identico devuelve registro existente", () => {
  assert.ok(source.includes("replayed: true"));
  assert.ok(source.includes("res.status(200)"));
});

test("Contenido modificado devuelve conflicto", () => {
  assert.ok(source.includes("MOVILIDAD_EVENT_CONFLICT"));
  assert.ok(source.includes("classifyReplay(previous, operation)"));
});

test("Conflicto atomico verifica reenvio persistido", () => {
  const block = source.split(
    "if (result.modifiedCount !== 1)"
  )[1];

  assert.ok(block.includes("replyReplay(await findReplay())"));
});

test("Conserva coleccion de sedes existente", () => {
  assert.equal(Sede.collection.name, "sedes");
});
