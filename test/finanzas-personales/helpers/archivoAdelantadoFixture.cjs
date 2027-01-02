"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{crearDiagnostico,CASOS}=require("./diagnosticoEnsayoBrowserPersonal"),{crearMedicion}=require("./medicionBrowserPersonal");
// Simulación del orden, sin MongoDB/navegador/servicios. El gate real sigue120000ms.
test("adelanto acotado del archivo espera todos los escenarios",{timeout:2000,concurrency:2},async t=>{
 const d=crearDiagnostico({signal:t.signal,medicion:crearMedicion(),shaFuente:"a".repeat(40),emitir(){}});let archivoActivo=false,liberarArchivo,coincidieron=false;
 const listo=new Promise(r=>liberarArchivo=r),archivo=d.probar(t,"ARCHIVO_DIARIO_MANUAL_CAPACIDAD",async()=>{archivoActivo=true;await listo;archivoActivo=false;if(process.env.FP_ARCHIVO_FALLO_ENSAYO==="1")throw Error("FALLO_DELIBERADO_ARCHIVO");});
 await d.probar(t,"REVISION_FUENTES_META_AMBIGUAS_SIN_REPARAR",async()=>{assert.equal(archivoActivo,true);coincidieron=true;liberarArchivo();});
 const pruebasFinales=[archivo];for(const n of CASOS.filter(n=>!["ARCHIVO_DIARIO_MANUAL_CAPACIDAD","REVISION_FUENTES_META_AMBIGUAS_SIN_REPARAR"].includes(n)))await d.probar(t,n,async()=>{});await Promise.all(pruebasFinales);d.exigirCobertura();const fin=d.finalizar();assert.equal(archivoActivo,false);assert.equal(coincidieron,true);assert.equal(fin.maxCasosActivos,2);assert.equal(fin.estados.TERMINADO,32);console.log("ARCHIVO_ADELANTADO_DRENADO",JSON.stringify({casos:fin.registrados,maxCasosActivos:fin.maxCasosActivos}));
});
