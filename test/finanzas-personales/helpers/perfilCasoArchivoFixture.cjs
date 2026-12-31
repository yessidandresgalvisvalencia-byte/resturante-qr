'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),M=require('./perfilMuestreoBrowserPersonal');
test('caso tardío nativo',async()=>{await new Promise(r=>setTimeout(r,60));assert.ok(M.casoActivo);await M.casoActivo.ejecutar(async()=>{await new Promise(r=>setTimeout(r,30));if(process.env.FP_CASO_FIXTURE_FALLO==='1')assert.fail('ASERCION_ORIGINAL');});});
