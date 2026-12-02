const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname,"../..",file),"utf8");
test("audited corporate modules contain no literal pictographic emoji", () => {
  for (const file of ["public/js/inventario.js","public/js/deudas.js","public/js/costos.js","public/js/configuracion.js","public/js/mensajes.js","public/finanzas.js","public/laboral.js","public/js/centro-control.js","public/admin.html"]) {
    assert.doesNotMatch(read(file), /\p{Extended_Pictographic}/u, file);
  }
});
test("executive view retains payment controls and structured financial information", () => {
  const source = read("public/js/centro-control.js");
  assert.match(source, /gruk-decision-list/);
  assert.match(source, /gruk-financial-grid/);
  assert.match(source, /data-plan-confirmar/);
  assert.match(source, /data-accion="aprobar"/);
  assert.doesNotMatch(source, /Number\(d\.confianza_global/);
});
