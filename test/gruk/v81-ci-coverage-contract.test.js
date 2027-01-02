"use strict";

const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const yaml=fs.readFileSync(path.resolve(__dirname,"../../.github/workflows/finanzas-personales-v81.yml"),"utf8");

test("CI V81 se dispara por cambios en firmas, custodio y pruebas del ledger",()=>{
 for(const ruta of [
  "modules/finanzas-personales/security/**",
  "modules/finanzas-personales/services/anclaDecisionMongo.service.js",
  "modules/finanzas-personales/services/auditoria*.service.js",
  "test/gruk/decision-proof-*.test.js",
  "test/gruk/package-lock-contract.test.js"
 ]){
  const escaped=ruta.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  assert.match(yaml,new RegExp(escaped),ruta);
 }
});

test("CI V81 ejecuta los contratos offline de seguridad",()=>{
 for(const archivo of [
  "decision-proof-chain-integrity.test.js",
  "decision-proof-external-anchor.test.js",
  "decision-proof-db-privileges.test.js",
  "decision-proof-custodian-input.test.js",
  "package-lock-contract.test.js",
  "shared-entrypoint-contract.test.js"
 ]){
  assert.match(yaml,new RegExp(archivo.replaceAll(".","\\.")),archivo);
 }
 assert.match(yaml,/node --test test\/finanzas-personales\/\*\.test\.js/);
});
test("todo cambio en servicios financieros activa CI V81 en push y PR",()=>{
 assert.equal(yaml.split("      - 'modules/finanzas-personales/services/**'").length-1,2);
});

test("CI V81 prueba DecisionProof contra MongoDB local con confirmación explícita",()=>{
 assert.match(yaml,/node --test test\/gruk\/decision-proof-concurrency\.test\.js/);
 assert.match(yaml,/TEST_MONGO_URI: mongodb:\/\/127\.0\.0\.1:27017\/\?replicaSet=rs0&directConnection=true/);
 assert.match(yaml,/GRUK_TEST_DB_CONFIRM: SOLO_PRUEBAS_LOCALES/);
 assert.match(yaml,/name: Limpiar MongoDB aislado/);
});

test("el trabajo V81 verifica sintaxis de todo el vertical financiero",()=>{
 assert.match(yaml,/name: Verificar sintaxis de servicios financieros y auditorías\s*\n\s*run: npm run check:personal/);
});

test("V81 usa la misma versión Node que declara package.json",()=>{
 const fs=require("node:fs");
 const path=require("node:path");
 const manifest=require(path.resolve(__dirname,"../../package.json"));
 const expected=manifest.engines.node.match(/^(\d+)/)?.[1];
 assert.ok(expected,"package.json debe declarar la versión mayor de Node");
 const configured=[...yaml.matchAll(/node-version:\s*['"]?(\d+)/g)].map(m=>m[1]);
 assert.ok(configured.length>=1,"No existen runners Node configurados");
 assert.ok(configured.every(v=>v===expected),
  `Node en CI V81 (${configured.join(",")}) difiere del engine (${expected})`);
});

test("cada job V81, incluida la prueba de privilegios, ejecuta el commit fuente",()=>{
 const section=yaml.split("\njobs:")[1];assert.ok(section);
 const jobs=[...section.matchAll(/^  ([a-zA-Z0-9_-]+):\s*$/gm)];
 assert.deepEqual(jobs.map(j=>j[1]).sort(),[
  "test-v81","probar-parche-proxy-v81","probar-parches-http-v81","evaluar-remediacion-restante-v81",
  "redis-integration-v81","mongo-integration-v81","mongo-privileges-v81","browser-recuperacion-personal-v81"
 ].sort(),"Cada job nuevo requiere revisar su cobertura");
 for(const [i,job] of jobs.entries()){
  const block=section.slice(job.index,jobs[i+1]?.index??section.length);
  assert.equal([...block.matchAll(/uses: actions\/checkout@v4/g)].length,1,job[1]);
  assert.match(block,/ref: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/,job[1]+" debe comprobar el commit fuente");
 }
});
test("la prueba de privilegios exige MongoDB con autorización y no omite su integración",()=>{
 const job=yaml.split("  mongo-privileges-v81:")[1];assert.ok(job);
 assert.match(job,/127\.0\.0\.1:27018:27018/);
 assert.match(job,/mongod --port 27018 --replSet rs0 --auth --keyFile/);
 assert.match(job,/rs\.initiate\(\{_id:"rs0",members:\[\{_id:0,host:"127\.0\.0\.1:27018"\}\]\}\)/);
 assert.match(job,/GRUK_REQUIRE_PRIVILEGIOS_MONGO_TEST: "1"/);
 assert.match(job,/node --test test\/gruk\/ledger-personal-db-privileges\.test\.js test\/finanzas-personales\/privilegiosLedgerMongoV81\.integration\.test\.js/);
 assert.match(job,/if: always\(\)[\s\S]*docker rm -f mongo-v81-auth-test/);
});

test("CI V81 incluye pruebas principales de caja, deudas y asesor",()=>{
 const steps=yaml.split("  test-v81:")[1]?.split("  probar-parche-proxy-v81:")[0]||"";
 assert.match(steps,/node --test test\/gruk\/finanzas-personales-core\.test\.js/,
  "La suite core debe ejecutarse en test-v81, no solo en npm test general");
});

test("integración de pagos recurrentes nunca se omite silenciosamente en CI",()=>{
 const integration=fs.readFileSync(path.resolve(__dirname,"../finanzas-personales/vinculoRecurrenteV81.integration.test.js"),"utf8");
 assert.match(yaml,/GRUK_REQUIRE_RECURRENT_MONGO_TEST: "1"/);
 assert.match(yaml,/run: node --test test\/finanzas-personales\/vinculoRecurrenteV81\.integration\.test\.js/);
 assert.match(integration,/GRUK_REQUIRE_RECURRENT_MONGO_TEST==="1"&&!uri/);
 assert.match(integration,/CI recurrente exige TEST_MONGO_URI/);
});

test("CI V81 vigila modelo transaccional y escrituras de flujo de caja",()=>{
 const triggers=yaml.split("  pull_request:");
 assert.equal(triggers.length,2,"Deben existir disparadores push y PR");
 for(const ruta of [
  "modules/finanzas-personales/models/TransaccionPersonal.js",
  "modules/finanzas-personales/services/flujoCajaPersonal.service.js",
  "modules/finanzas-personales/services/migracionLedgerPersonal.service.js",
  "modules/finanzas-personales/server.js",
  "scripts/provision-personal-mongo.js",
  "scripts/audit-personal-mongo-privileges.js"
 ]){
  const linea="      - '"+ruta+"'";
  assert.equal(yaml.split(linea).length-1,2,
   ruta+" debe activar tanto push como pull_request");
 }
});

test("CI audita el modelo de reserva atómica y su índice único",()=>{
 const ruta="modules/finanzas-personales/models/reservaCuotaRecurrente.model.js";
 assert.equal(yaml.split("      - '"+ruta+"'").length-1,2,
  "El modelo de reserva debe activar CI tanto en push como en PR");
 const model=fs.readFileSync(path.resolve(__dirname,"../../"+ruta),"utf8");
 const flujo=fs.readFileSync(path.resolve(__dirname,"../../modules/finanzas-personales/services/flujoCajaPersonal.service.js"),"utf8");
 assert.match(model,/schema\.index\(\{usuarioId:1,origenId:1,periodoInicio:1\},\{unique:true\}\)/);
 assert.match(flujo,/await exigirIndiceUnicoReservaRecurrente\(\)/);
 assert.match(flujo,/reserva=await ReservaCuota\.findOneAndUpdate/);
});

test("CI V81 observa entrada compartida y contrato de despliegue",()=>{
 for(const ruta of ["app.js","core/health/deploymentCommit.contract.js","test/gruk/shared-entrypoint-contract.test.js"]){
  const linea="      - '"+ruta+"'";
  assert.equal(yaml.split(linea).length-1,2,
   "Cambiar "+ruta+" debe activar CI en push y pull_request");
 }
});

test("CI de navegador personal exige fuente exacta, versión fija y pruebas sin omisión",()=>{const job=yaml.split("  browser-recuperacion-personal-v81:")[1];assert.ok(job);assert.match(job,/runs-on: ubuntu-24\.04/);assert.doesNotMatch(job,/runs-on: ubuntu-latest/);assert.match(job,/playwright@1\.62\.1/);assert.match(job,/install --with-deps chromium/);assert.match(job,/run: node --test test\/finanzas-personales\/browser\/recuperacion\.browser\.cjs/);assert.match(job,/FP_PLAYWRIGHT_MODULE:/);assert.match(job,/retention-days: 7/);assert.doesNotMatch(job,/continue-on-error|\|\| true/);for(const ruta of ["public/finanzas-personales-*.js","public/finanzas-personales.css"])assert.equal(yaml.split("      - '"+ruta+"'").length-1,2);});

test("navegador/backend usa Mongo autorizado local y no omite autenticación ni integración",()=>{const job=yaml.split("  mongo-privileges-v81:")[1].split("  browser-recuperacion-personal-v81:")[0];assert.match(job,/FP_BROWSER_BACKEND_MONGO_URI: mongodb:\/\/127\.0\.0\.1:27018\/gruk_v81_test_browser_personal/);assert.match(job,/NODE_ENV: test/);assert.match(job,/run: node --test test\/finanzas-personales\/browser\/backend-recuperacion\.browser\.cjs/);assert.match(job,/runs-on: ubuntu-24\.04/);assert.doesNotMatch(job,/runs-on: ubuntu-latest/);assert.match(job,/playwright@1\.62\.1/);assert.doesNotMatch(job,/continue-on-error/);});

test("cambios de autorización realtime personal activan ambos disparadores V81",()=>{assert.equal(yaml.split("      - 'modules/finanzas-personales/realtime/**'").length-1,2);});
