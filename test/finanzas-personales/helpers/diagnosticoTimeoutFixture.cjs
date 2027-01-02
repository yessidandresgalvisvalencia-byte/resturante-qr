"use strict";
const test=require("node:test"),{crearDiagnostico,CASOS}=require("./diagnosticoEnsayoBrowserPersonal"),{crearMedicion}=require("./medicionBrowserPersonal");
// Ensayo corto separado: nunca importa MongoDB, Browser ni código productivo.
test("timeout sintético valida salida antes del cierre pendiente",{timeout:45},async t=>{
 const d=crearDiagnostico({signal:t.signal,medicion:crearMedicion(),shaFuente:"a".repeat(40),emitir:r=>{if(r.causa==="ABORTO")console.log("DIAG_ABORTO_ANTES_LIMPIEZA",JSON.stringify(r));}}),keep=setInterval(()=>{},100);
 try{await d.probar(t,CASOS[0],()=>new Promise(()=>{}));}finally{clearInterval(keep);await new Promise(()=>{});console.log("NO_DEBE_FINGIR_FINAL_COMPLETO");}
});
