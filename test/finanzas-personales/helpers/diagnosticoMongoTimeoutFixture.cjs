"use strict";
const test=require("node:test"),{crearDiagnostico,CASOS}=require("./diagnosticoEnsayoMongoPersonal");
test("timeout sintético de diagnóstico Mongo sin conexión",{timeout:50},async t=>{
 const d=crearDiagnostico({signal:t.signal,shaFuente:"a".repeat(40),emitir:r=>{if(r.causa==="ABORTO")console.log("MONGO_ABORTO_ANTES_LIMPIEZA",JSON.stringify(r));}});
 try{await d.probar(t,CASOS[0],()=>new Promise(resolve=>setTimeout(resolve,400)));}finally{await new Promise(resolve=>setTimeout(resolve,100));d.finalizar();}
});
