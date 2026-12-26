"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('candidato Axios valida backend Personal autorizado sin alterar benchmark original ni auditorías',()=>{
 const w=fs.readFileSync('.github/workflows/finanzas-personales-v81.yml','utf8'),c=w.split('  probar-parches-http-v81:')[1].split('  evaluar-remediacion-restante-v81:')[0];
 assert.match(c,/runs-on: ubuntu-24\.04/);assert.match(c,/timeout-minutes: 12/);assert.match(c,/dependencies\.axios=1\.23\.0/);
 assert.match(c,/--name mongo-v81-auth-candidato/);assert.match(c,/--auth --keyFile/);assert.match(c,/127\.0\.0\.1:27018:27018/);
 assert.match(c,/GRUK_REQUIRE_PRIVILEGIOS_MONGO_TEST: "1"/);assert.match(c,/run: node --test test\/gruk\/ledger-personal-db-privileges\.test\.js test\/finanzas-personales\/privilegiosLedgerMongoV81\.integration\.test\.js/);
 assert.match(c,/playwright@1\.62\.1/);assert.match(c,/run: node --test test\/finanzas-personales\/browser\/backend-recuperacion\.browser\.cjs/);
 assert.match(c,/GRUK_PREFLIGHT_INDICE_TEST_CONFIRM: SOLO_PRUEBAS_SINTETICAS/);assert.match(c,/if: always\(\)\n        run: docker rm -f mongo-v81-auth-candidato/);
 assert.doesNotMatch(c,/FP_BROWSER_PERFIL_MUESTREO|NODE_OPTIONS|continue-on-error/);
 const original=w.split('  mongo-privileges-v81:')[1].split('  browser-recuperacion-personal-v81:')[0];assert.match(original,/timeout-minutes: 8/);assert.match(original,/--name mongo-v81-auth-test/);assert.match(original,/FP_BROWSER_PERFIL_MUESTREO: "1"/);
});
