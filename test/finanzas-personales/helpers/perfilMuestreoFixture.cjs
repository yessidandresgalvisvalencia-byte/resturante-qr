"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
test("fixture aislado de muestreo",{timeout:process.env.FP_PERFIL_FIXTURE_TIMEOUT==="1"?15:5000},async()=>{console.log("FIXTURE_EJECUTADO");if(process.env.FP_PERFIL_FIXTURE_SALIDA==="1")process.exit(0);let x=0;const fin=Date.now()+45;while(Date.now()<fin)x+=Math.sqrt(x+1);await new Promise(r=>setTimeout(r,30));assert.ok(x>0);if(process.env.FP_PERFIL_FIXTURE_FALLO==="1")assert.fail("ASERCION_ORIGINAL");});
