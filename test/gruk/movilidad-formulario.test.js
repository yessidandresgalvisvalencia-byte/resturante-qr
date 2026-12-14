"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync(
  "public/modulos/movilidad.html", "utf8"
);

const admin = fs.readFileSync(
  "public/admin.js", "utf8"
);

const start = admin.indexOf(
  "async function inicializarVehiculosMovilidadGRUK("
);

const end = admin.indexOf(
  "async function inicializarModuloGRUK(", start
);

assert.ok(start >= 0 && end > start);

const client = admin.slice(start, end);

test("Formulario vehicular único", () => {
  assert.equal(
    (html.match(/id="grukMovilidadForm"/g) || []).length,
    1
  );
});

test("Formulario contiene todos los campos autorizados", () => {
  for (const name of [
    "tipo", "marca", "modelo", "placa", "anio",
    "combustible", "cilindrajeCC", "propiedad",
    "kilometrajeInicial", "kilometrajeActual",
    "valorComercialMinor", "valorAdquisicionMinor",
    "fechaAdquisicion"
  ]) {
    assert.ok(html.includes(`name="${name}"`), name);
  }
});

test("Conserva las cuatro modalidades de propiedad", () => {
  for (const value of [
    "propio", "financiado", "arrendado", "tercero"
  ]) {
    assert.ok(html.includes(`value="${value}"`));
  }
});

test("Reutiliza API autenticada empresarial", () => {
  assert.ok(client.includes("grukFetch(endpoint"));
  assert.ok(client.includes("/api/movilidad/vehiculos"));
  assert.ok(client.includes('method: "POST"'));
});

test("No envía identificadores empresariales manipulables", () => {
  const payload = client.split("const body = {")[1]
    .split("};")[0];

  assert.doesNotMatch(
    payload,
    /empresaId|sedeId|creadoPor|moneda/
  );
});

test("No almacena vehículos en almacenamiento local", () => {
  assert.doesNotMatch(
    client,
    /localStorage\.setItem|sessionStorage|indexedDB/
  );
});

test("Renderiza datos mediante texto seguro", () => {
  assert.ok(client.includes("textContent"));
  assert.doesNotMatch(client, /innerHTML|insertAdjacentHTML/);
});

test("No confirma registros sin respuesta del servidor", () => {
  assert.ok(client.includes("await request({"));
  assert.ok(client.includes("response.ok"));
  assert.ok(client.includes("data.ok !== true"));
  assert.ok(client.includes("Registro confirmado por el servidor"));
});

test("Verifica sesión y contexto antes de operar", () => {
  assert.ok(client.includes("contextoEmpresaGRUK === scope"));
  assert.ok(client.includes('GRUKModuleRegistry.enabled("movilidad", scope)'));
});

test("Impide envíos simultáneos desde el formulario", () => {
  assert.ok(client.includes("busy = true"));
  assert.ok(client.includes("!active() || busy || loading"));
});

test("Sin conexión no simula persistencia", () => {
  assert.ok(client.includes("navigator.onLine === false"));
  assert.ok(client.includes("todavía no se ha registrado"));
});

test("Conserva los departamentos existentes", () => {
  assert.equal(
    (html.match(/data-movilidad-destino=/g) || []).length,
    6
  );
});

test("Elimina terminación HTML incorrecta", () => {
  assert.ok(!html.endsWith("\\n"));
});
