"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),{crearCierreEnsayo}=require('./cierreEnsayoBrowser'),{crearDiagnostico,CASOS}=require('./diagnosticoEnsayoBrowserPersonal'),{crearMedicion}=require('./medicionBrowserPersonal');
test('PADRE_CONTROL_RUTAS',async t=>{
 let handler,abortos=0;const d=crearDiagnostico({signal:t.signal,medicion:crearMedicion(),shaFuente:'a'.repeat(40),emitir(){}}),g=crearCierreEnsayo(t.signal);
 const browser=await g.adquirir('chromium',async()=>({async newContext(){return{async route(p,fn){handler=fn;}};}}),async()=>{});
 try{
  await d.probar(t,CASOS[0],async()=>{const context=await browser.newContext();await context.route('*',async()=>{throw Error('FALLO_RUTA_CONTROLADO');});setImmediate(()=>{void handler({abort:async()=>{abortos++;}});});await new Promise(r=>setImmediate(r));});
  await d.probar(t,CASOS[1],async()=>{assert.equal(abortos,1);console.log('SIGUIENTE_CASO_EJECUTADO');});
  assert.throws(d.exigirCobertura);console.log('COBERTURA_NO_CERTIFICADA');
 }finally{await g.cerrar();d.finalizar();}
});
