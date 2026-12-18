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

// El contrato vehicular termina antes del simulador financiero.
// El POST del presupuesto no pertenece al registro de vehículos.
const end = admin.indexOf(
  "function inicializarPresupuestoMovilidadGRUK(", start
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
  assert.ok(client.includes("authenticatedFetch:"));
  assert.ok(client.includes("grukFetch(url, options)"));
  assert.ok(client.includes("transport,"));
});

test("No envía identificadores empresariales manipulables", () => {
  const payload = client.split("const body = {")[1]
    .split("};")[0];

  assert.doesNotMatch(
    payload,
    /empresaId|sedeId|creadoPor|moneda/
  );
});

test("No almacena vehículos en localStorage ni sessionStorage", () => {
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
  assert.ok(client.includes("await outbox.enqueue({"));
  assert.ok(client.includes("await outbox.markConfirmed(args)"));
  assert.ok(client.includes("receipt.committed === true"));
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
  assert.ok(client.includes("Pendiente de sincronización"));
  assert.ok(client.includes("operation.serverConfirmed !== false"));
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


test("Identidad del actor procede del contexto autenticado", () => {
  assert.ok(client.includes("actorId: scope.usuarioId"));
  assert.ok(client.includes("scope.empresaId"));
  assert.ok(client.includes("scope.sedeId"));
});

test("Captura persistente antes de sincronizar", () => {
  const capture = client.indexOf("await outbox.enqueue({");
  const reset = client.indexOf("form.reset()", capture);
  const sync = client.indexOf("await synchronizePending()", reset);

  assert.ok(capture >= 0);
  assert.ok(reset > capture);
  assert.ok(sync > reset);
});

test("No realiza POST directo desde el formulario", () => {
  assert.doesNotMatch(client, /method:\s*["']POST["']/);
});

test("Sincroniza al recuperar conexion", () => {
  assert.ok(client.includes(
    'window.addEventListener("online", reconnect'
  ));
});

test("Confirmacion vinculada al evento registrado", () => {
  assert.ok(client.includes(
    "receipt.eventId === currentEventId"
  ));
  assert.ok(client.includes(
    "currentEventConfirmed = true"
  ));
});

test("Desactiva coordinador al abandonar contexto", () => {
  assert.ok(client.includes("coordinator.dispose()"));
  assert.ok(client.includes("lifecycle.abort()"));
  assert.ok(client.includes("observer.disconnect()"));
});

test("Conserva registros ante fallos de sincronizacion", () => {
  assert.ok(client.includes("PENDING_RETRY"));
  assert.ok(client.includes("CONFLICT_REVIEW"));
  assert.ok(client.includes("LOCAL_CONFIRMATION_FAILED"));
  assert.doesNotMatch(client, /deleteDatabase|\.clear\(/);
});


test("Separa el contrato vehicular del presupuesto financiero", () => {
  const budgetStart = admin.indexOf(
    "function inicializarPresupuestoMovilidadGRUK("
  );

  const budgetEnd = admin.indexOf(
    "async function inicializarModuloGRUK(", budgetStart
  );

  assert.equal(end, budgetStart);
  assert.ok(budgetStart > start);
  assert.ok(budgetEnd > budgetStart);

  const budget = admin.slice(budgetStart, budgetEnd);

  assert.doesNotMatch(
    client,
    /inicializarPresupuestoMovilidadGRUK/
  );

  assert.ok(
    budget.includes("/api/movilidad/presupuesto/calcular")
  );

  assert.match(budget, /method:\s*["']POST["']/);
});
