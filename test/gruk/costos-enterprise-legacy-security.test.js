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

const html = fs.readFileSync(

  path.join(
    root,
    "public/modulos/costos.html"
  ),

  "utf8"
);

const start = source.indexOf(
  "GRUK V2000-P0-01T."
);

assert.ok(start >= 0);

const sandbox = {

  module: { exports: {} }

};

vm.runInNewContext(source, sandbox);

test("codificacion HTML protege delimitadores", () => {

  assert.equal(

    sandbox.escaparHTMLCostosGRUK(
      `<b title="x">A&B's</b>`
    ),

    "&lt;b title=&quot;x&quot;&gt;A&amp;B&#39;s&lt;/b&gt;"

  );
});

test("codificacion conserva texto empresarial", () => {

  assert.equal(

    sandbox.escaparHTMLCostosGRUK(
      "Administración — área 1"
    ),

    "Administración — área 1"
  );
});

test("atributo calculado no permite cerrar comillas HTML", () => {

  const encoded =
    sandbox.atributoCostoCalculadoGRUK(

      `Activo "A" <B> O'Brien`,

      "depreciacion",

      1000.01,

      "10",

      "directo"
    );

  assert.equal(

    /[<>"']/.test(encoded),

    false
  );

  assert.match(encoded, /&quot;/);
  assert.match(encoded, /&lt;/);
});

test("calculadora conserva payload exacto", () => {

  const payload = {

    concepto: "Activo especial",

    tipo: "depreciacion",

    valor: 1000.01,

    departamento: "10",

    metodo: "directo"

  };

  const result =
    sandbox.interpretarCostoCalculadoGRUK(

      JSON.stringify(payload)

    );

  assert.equal(result.concepto, payload.concepto);
  assert.equal(result.valor, 1000.01);
  assert.equal(result.departamento, "10");
});

test("calculadora rechaza campos desconocidos", () => {

  assert.throws(() =>

    sandbox.interpretarCostoCalculadoGRUK(

      JSON.stringify({

        concepto: "Prueba",
        tipo: "otro",
        valor: 100,
        departamento: "10",
        metodo: "directo",
        empresaId: "NO_AUTORIZADA"

      })
    )
  );
});

test("calculadora rechaza importes invalidos", () => {

  for (const value of [

    -1,

    "100",

    null,

    Number.MAX_SAFE_INTEGER + 1

  ]) {

    assert.throws(() =>

      sandbox.interpretarCostoCalculadoGRUK(

        JSON.stringify({

          concepto: "Prueba",
          tipo: "otro",
          valor: value,
          departamento: "10",
          metodo: "directo"

        })
      )
    );
  }
});

test("calculadoras no interpolan datos en onclick", () => {

  const legacy = source.slice(

    0,

    source.indexOf(
      "GRUK V2000-P0-01R"
    )
  );

  assert.equal(

    /onclick\s*=\s*"registrarCostoCalculadoGRUK\(/.test(
      legacy
    ),

    false
  );
});

test("interfaz conserva controles anteriores y panel central", () => {

  assert.match(
    html,
    /grukCostosEnterprisePanel/
  );

  assert.match(
    html,
    /Asesor Empresarial de Costos GRUK/
  );
});
