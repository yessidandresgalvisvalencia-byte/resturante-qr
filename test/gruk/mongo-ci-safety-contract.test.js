"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const workflows = [
  ".github/workflows/ci.yml",
  ".github/workflows/gruk-ci.yml"
];

for (const archivo of workflows) {
  test(`${archivo}: el gate exige MongoDB local y confirmacion explicita`, () => {
    const yaml = fs.readFileSync(path.join(root, archivo), "utf8");
    assert.match(yaml, /^\s*TEST_MONGO_URI:\s*mongodb:\/\/127\.0\.0\.1:27017\/\?replicaSet=rs0&directConnection=true\s*$/m);
    assert.match(yaml, /^\s*GRUK_TEST_DB_CONFIRM:\s*SOLO_PRUEBAS_LOCALES\s*$/m);
    assert.match(yaml, /^\s*GRUK_TEST_MONGO_URI:\s*mongodb:\/\/127\.0\.0\.1:27017\/gruk_offline_test\?replicaSet=rs0&directConnection=true\s*$/m);
    assert.match(yaml, /run:\s*npm run gate|npm run gate 2>&1/);
    assert.doesNotMatch(yaml, /^\s*TEST_MONGO_URI:.*mongodb\+srv:/m);
  });
}

test("GRUK CI corre tambien en push a la rama personal, incluso con PR bloqueada", () => {
 const yaml = fs.readFileSync(path.join(root, ".github/workflows/gruk-ci.yml"), "utf8");
 const push = yaml.match(/^  push:\s*\n([\s\S]*?)(?=^\S|^  [a-zA-Z_-]+:)/m);
 assert.ok(push, "Falta disparador push");
 assert.match(push[1], /^\s*- feature\/finanzas-personales\s*$/m);
});

test("ambos gates retienen logs incluso si las pruebas fallan", () => {
 for (const archivo of workflows) {
  const yaml = fs.readFileSync(path.join(root, archivo), "utf8");
  assert.match(yaml, /set -o pipefail/);
  assert.match(yaml, /npm run gate 2>&1 \| tee/);
  assert.match(yaml, /if: always\(\)/);
  assert.match(yaml, /uses: actions\/upload-artifact@v4/);
 }
});

test("GRUK CI conserva base Mongo local para las pruebas offline empresariales",()=>{
 const yaml=fs.readFileSync(path.join(root,".github/workflows/gruk-ci.yml"),"utf8");
 assert.match(yaml,/^\s*GRUK_TEST_MONGO_URI:\s*mongodb:\/\/127\.0\.0\.1:27017\/gruk_offline_test\?replicaSet=rs0&directConnection=true\s*$/m);
 assert.match(yaml,/^\s*GRUK_TEST_DB_CONFIRM:\s*SOLO_PRUEBAS_LOCALES\s*$/m);
});

test("GRUK Gate toma SHA fuente de ambas ramas personales sin alterar otras PR",()=>{
 const yaml=fs.readFileSync(path.join(root,".github/workflows/ci.yml"),"utf8"),expr=yaml.match(/ref: \$\{\{ (.+) \}\}/)[1];
 const esperado="(github.event.pull_request.head.ref == 'feature/finanzas-personales' || github.event.pull_request.head.ref == 'integration/fp-hormiga-clasificacion-credito-v81') && github.event.pull_request.head.sha || github.sha";
 assert.equal(expr,esperado);const seleccionar=new Function("github","return ("+expr+");");
 for(const ref of ["feature/finanzas-personales","integration/fp-hormiga-clasificacion-credito-v81","main","otra-rama",undefined])assert.equal(seleccionar({event:{pull_request:{head:{ref,sha:"FUENTE"}}},sha:"SINTETICO"}),["feature/finanzas-personales","integration/fp-hormiga-clasificacion-credito-v81"].includes(ref)?"FUENTE":"SINTETICO");
 assert.match(yaml,/FP_GATE_SOURCE_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
 assert.ok(yaml.includes('console.log("FP_GATE_PERSONAL_SOURCE",s)'));
});
