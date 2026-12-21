"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
test("CI Personal agrega WebKit obligatorio y conserva Chromium y sus límites",()=>{
 const w=fs.readFileSync('.github/workflows/finanzas-personales-v81.yml','utf8'),j=w.split('  browser-recuperacion-personal-v81:')[1];
 assert.ok(j);assert.match(j,/timeout-minutes: 10/);assert.match(j,/playwright@1\.62\.1/);
 const chrome=j.indexOf('run: node --test test/finanzas-personales/browser/recuperacion.browser.cjs'),instalar=j.indexOf('- name: Instalar WebKit'),probar=j.indexOf('- name: Probar recuperacion Personal en WebKit'),capturas=j.indexOf('- name: Conservar capturas sinteticas');
 assert.ok(chrome>=0&&instalar>chrome&&probar>instalar&&capturas>probar);
 assert.match(j,/install --with-deps chromium/);assert.match(j,/install --with-deps webkit/);
 assert.ok(j.slice(instalar,probar).includes('if: ${{ !cancelled() }}'));
 assert.ok(j.slice(probar,capturas).includes('if: ${{ !cancelled() }}'));
 assert.match(j.slice(probar,capturas),/run: node --test test\/finanzas-personales\/browser\/recuperacion-webkit\.browser\.cjs/);
 assert.match(j.slice(probar,capturas),/fp-browser-evidencias\/webkit/);
 assert.doesNotMatch(j,/continue-on-error|allow_failure|\|\| true/);
 assert.match(w.split('  mongo-privileges-v81:')[1].split('  browser-recuperacion-personal-v81:')[0],/timeout-minutes: 8/);
});
