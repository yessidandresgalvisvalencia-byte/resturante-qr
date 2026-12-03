const test = require("node:test");
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const path = require("node:path");
for (const file of ["routes/finanzas.js","public/admin.js","public/finanzas.js","public/js/costos.js","public/js/deudas.js","public/js/configuracion.js","public/js/mensajes.js"]) {
  test("Syntax: "+file, () => {
    const result = spawnSync(process.execPath, ["--check",path.resolve(__dirname,"../..",file)],{encoding:"utf8"});
    assert.equal(result.status,0,result.stderr || String(result.error || ""));
  });
}
