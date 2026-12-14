
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Empresa = require("../../models/Empresa");

function empresa(tipoNegocio, actividadEconomica) {
  return new Empresa({
    empresaId: "movilidad-test",
    nombre: "Empresa de prueba",
    correo: "test@example.com",
    tipoNegocio,
    actividadEconomica
  });
}

test("Movilidad pertenece al sector Servicios", () => {
  const doc = empresa(
    "servicios",
    "mensajeria_movilidad"
  );
  assert.equal(doc.validateSync(), undefined);
});

test("Movilidad rechaza sectores incompatibles", () => {
  for (const sector of [
    "restaurante", "retail", "otro"
  ]) {
    const error = empresa(
      sector,
      "mensajeria_movilidad"
    ).validateSync();

    assert.ok(error?.errors?.actividadEconomica);
  }
});

test("Empresas existentes conservan compatibilidad", () => {
  for (const sector of [
    "restaurante", "retail", "servicios", "otro"
  ]) {
    const doc = empresa(sector, undefined);
    assert.equal(doc.validateSync(), undefined);
    assert.equal(doc.actividadEconomica, null);
  }
});

test("Actividad desconocida es rechazada", () => {
  const error = empresa(
    "servicios",
    "actividad_invalida"
  ).validateSync();

  assert.ok(error?.errors?.actividadEconomica);
});

test("Movilidad no activa restaurante", () => {
  const doc = empresa(
    "servicios",
    "mensajeria_movilidad"
  );
  assert.equal(doc.modulos.restaurante, false);
});

test("Registro incorpora actividad económica", () => {
  const html = fs.readFileSync(
    "public/registro-empresa.html",
    "utf8"
  );

  assert.ok(html.includes("mensajeria_movilidad"));
  assert.ok(html.includes("actividadEconomica:"));
});
