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

test("all administrator module templates and scripts are free of literal emoji", () => {
  for (const name of ["centro-control","auditoria","junta-directiva","memoria","restaurante","recetas","reportes","inventario","finanzas","deudas","costos","configuracion","mensajes"]) {
    assert.doesNotMatch(read("public/modulos/"+name+".html"), /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u, name);
    if(name !== "finanzas") assert.doesNotMatch(read("public/js/"+name+".js"), /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u, name);
  }
  for(const file of ["public/laboral.html","public/offline-status.html","public/offline-conflicts.html"]) assert.doesNotMatch(read(file), /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u, file);
});

test("executive narrative removes emoji without modifying source records or escaping rules", () => {
  const vm = require("node:vm");
  const context = vm.createContext({});
  vm.runInContext(read("public/js/centro-control.js"), context);
  const input = "Diagnóstico " + String.fromCodePoint(0x1f4ca) + " <dato>";
  assert.equal(context.textoEjecutivoGRUK(input), "Diagnóstico  <dato>");
  assert.equal(context.escaparGRUK(context.textoEjecutivoGRUK(input)), "Diagnóstico  &lt;dato&gt;");
  assert.equal(context.textoEjecutivoGRUK("Saldo $2.000.000"), "Saldo $2.000.000");
  assert.equal(context.textoEjecutivoGRUK(String.fromCodePoint(0x1f1e8,0x1f1f4)), "");
});
