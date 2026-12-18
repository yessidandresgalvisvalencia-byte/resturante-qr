"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const fuente = fs.readFileSync(
  path.resolve(
    __dirname,
    "../../routes/movilidad.js"
  ),
  "utf8"
);

const coincidencias = [
  ...fuente.matchAll(
    /req\.movilidadScope\s*=\s*Object\.freeze\(\{[\s\S]*?\}\);/g
  )
];

assert.equal(
  coincidencias.length,
  1,
  "Debe existir un unico contrato de alcance"
);

const asignacion = coincidencias[0][0];

function construir(auth, body = {}) {
  const req = { body };

  vm.runInNewContext(asignacion, {
    req,
    auth,
    moneda: "COP"
  });

  return req.movilidadScope;
}

const auth = Object.freeze({
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  usuarioId: "c".repeat(24),
  rol: "DUEÑO",
  identityType: "USUARIO"
});

test("Conserva el rol autenticado del propietario", () => {
  assert.equal(
    construir(auth).rol,
    "DUEÑO"
  );
});

test("Conserva el rol ADMIN_SEDE", () => {
  assert.equal(
    construir({
      ...auth,
      rol: "ADMIN_SEDE"
    }).rol,
    "ADMIN_SEDE"
  );
});

test("No eleva privilegios de otros roles", () => {
  assert.equal(
    construir({
      ...auth,
      rol: "CLIENTE"
    }).rol,
    "CLIENTE"
  );
});

test("Ignora el rol inyectado en el cuerpo", () => {
  const resultado = construir(
    {
      ...auth,
      rol: "CLIENTE"
    },
    {
      rol: "DUEÑO"
    }
  );

  assert.equal(
    resultado.rol,
    "CLIENTE"
  );
});

test("No inventa rol cuando no existe", () => {
  assert.equal(
    construir({
      ...auth,
      rol: undefined
    }).rol,
    undefined
  );
});

test("Conserva aislamiento empresarial", () => {
  const resultado = construir(auth, {
    empresaId: "f".repeat(24),
    sedeId: "f".repeat(24),
    usuarioId: "f".repeat(24)
  });

  assert.equal(
    resultado.empresaId,
    auth.empresaId
  );

  assert.equal(
    resultado.sedeId,
    auth.sedeId
  );

  assert.equal(
    resultado.usuarioId,
    auth.usuarioId
  );
});

test("Conserva moneda empresarial", () => {
  assert.equal(
    construir(auth, {
      moneda: "USD"
    }).moneda,
    "COP"
  );
});

test("El alcance autenticado permanece inmutable", () => {
  assert.ok(
    Object.isFrozen(construir(auth))
  );
});


test("Conserva la identidad autenticada", () => {
  assert.equal(
    construir(auth).identityType,
    "USUARIO"
  );
});

test("No permite sustituir identidad desde el cuerpo", () => {
  const resultado = construir(
    { ...auth, identityType: "USUARIO" },
    { identityType: "ADMIN" }
  );

  assert.equal(
    resultado.identityType,
    "USUARIO"
  );
});

test("No inventa una identidad ausente", () => {
  assert.equal(
    construir({
      ...auth,
      identityType: undefined
    }).identityType,
    undefined
  );
});
