"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const registry = require(
  "../../public/js/gruk-module-registry"
);

const admin = fs.readFileSync(
  "public/admin.html", "utf8"
);

const controller = fs.readFileSync(
  "public/admin.js", "utf8"
);

const workspace = fs.readFileSync(
  "public/modulos/movilidad.html", "utf8"
);

const context = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  tipoNegocio: "servicios",
  actividadEconomica: "mensajeria_movilidad",
  restaurantId: null,
  modulos: {
    finanzas: true,
    inventario: true
  }
};

test("Movilidad utiliza el administrador existente", () => {
  assert.equal(
    (admin.match(/id="grukMovilidadMenu"/g) || []).length,
    1
  );

  assert.ok(admin.includes(
    "cargarModuloGRUK('movilidad')"
  ));
});

test("Menu inicialmente oculto", () => {
  assert.match(
    admin,
    /id="grukMovilidadMenu"[\s\S]*?style="display:none"/
  );
});

test("Actividad autorizada activa movilidad", () => {
  assert.equal(
    registry.enabled("movilidad", context),
    true
  );
});

test("Otros negocios no activan movilidad", () => {
  for (const tipoNegocio of [
    "restaurante", "retail", "otro"
  ]) {
    assert.equal(
      registry.enabled("movilidad", {
        ...context, tipoNegocio
      }),
      false
    );
  }

  assert.equal(
    registry.enabled("movilidad", {
      ...context, actividadEconomica: null
    }),
    false
  );
});

test("Se reutilizan seis departamentos existentes", () => {
  const destinations = Array.from(
    workspace.matchAll(
      /data-movilidad-destino="([^"]+)"/g
    ),
    match => match[1]
  );

  assert.equal(destinations.length, 6);
  assert.equal(new Set(destinations).size, 6);

  for (const destination of destinations) {
    assert.equal(
      registry.enabled(destination, context),
      true
    );

    assert.ok(fs.existsSync(
      `public/modulos/${destination}.html`
    ));
  }
});

test("Inicializador verifica contexto y permisos", () => {
  assert.ok(controller.includes(
    'nombreModulo === "movilidad"'
  ));

  assert.ok(controller.includes(
    "destino, contextoEmpresaGRUK"
  ));

  assert.ok(controller.includes(
    "button.disabled = !allowed"
  ));
});

test("No se simulan cifras ni persistencia", () => {
  assert.doesNotMatch(
    workspace,
    /localStorage|sessionStorage|<script/i
  );

  assert.ok(workspace.includes(
    "Todavía no existen indicadores certificados"
  ));
});

test("Identidad visual corporativa", () => {
  for (const token of [
    "--gruk-corporate-surface",
    "--gruk-corporate-border",
    "--gruk-corporate-accent",
    "--gruk-corporate-text"
  ]) {
    assert.ok(workspace.includes(token));
  }
});
