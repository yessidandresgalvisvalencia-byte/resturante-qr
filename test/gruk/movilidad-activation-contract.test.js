"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const onboarding = fs.readFileSync(
  "routes/onboarding.js", "utf8"
);

const html = fs.readFileSync(
  "public/admin.html", "utf8"
);

const api = fs.readFileSync(
  "public/js/gruk-api.js", "utf8"
);

test("Identidad obtenida del usuario verificado", () => {
  assert.ok(
    onboarding.includes(
      "usuarioId:String(identity._id)"
    )
  );
});

test("Identidad vinculada a empresa autenticada", () => {
  assert.ok(
    onboarding.includes(
      "_id:req.auth.usuarioId,empresaId:req.auth.empresaId,estado:"
    )
  );
});

test("Conserva verificacion de sede", () => {
  assert.ok(
    onboarding.includes(
      "String(identity.sedeId)!==req.auth.sedeId"
    )
  );
});

test("Contexto conserva identidad del servidor", () => {
  assert.ok(api.includes("Object.freeze({...data"));
  assert.ok(api.includes("/api/onboarding/me"));
});

test("Carga unica de componentes de movilidad", () => {
  for (const file of [
    "gruk-movilidad-outbox.js",
    "gruk-movilidad-transport.js",
    "gruk-movilidad-sync.js"
  ]) {
    assert.equal(html.split(file).length - 1, 1);
  }
});

test("Componentes cargados antes del administrador", () => {
  const admin = html.indexOf(
    '<script src="admin.js"></script>'
  );

  assert.ok(admin >= 0);

  for (const file of [
    "gruk-movilidad-outbox.js",
    "gruk-movilidad-transport.js",
    "gruk-movilidad-sync.js"
  ]) {
    const position = html.indexOf(file);

    assert.ok(position >= 0);
    assert.ok(position < admin);
  }
});

test("Contratos existentes disponibles", () => {
  const outbox = require(
    "../../public/js/gruk-movilidad-outbox.js"
  );

  const transport = require(
    "../../public/js/gruk-movilidad-transport.js"
  );

  const sync = require(
    "../../public/js/gruk-movilidad-sync.js"
  );

  assert.equal(typeof outbox.enqueue, "function");
  assert.equal(typeof outbox.listPending, "function");
  assert.equal(typeof outbox.markConfirmed, "function");
  assert.equal(typeof transport.sendOperation, "function");
  assert.equal(typeof sync.createCoordinator, "function");
});
