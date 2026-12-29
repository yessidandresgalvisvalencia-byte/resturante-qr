"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{crearGestor}=require("../../modules/finanzas-personales/services/gestorTransaccionSesionPersonal.service");
function fixture(){const orden=[],s={inTransaction:()=>true,endSession:async()=>orden.push("fin"),withTransaction:async(fn,opciones)=>{assert.deepEqual(opciones,{readConcern:{level:"snapshot"},readPreference:"primary",writeConcern:{w:"majority"},maxCommitTimeMS:5000});orden.push("inicio");const r=await fn();orden.push("commit");return r;}};return{s,orden,gestor:()=>crearGestor({iniciarSesion:async()=>s})};}
test("resultado sólo tras commit y cierre, misma sesión",async()=>{const f=fixture();assert.equal(await f.gestor()(async s=>{assert.equal(s,f.s);f.orden.push("accion");return"recibo";}),"recibo");assert.deepEqual(f.orden,["inicio","accion","commit","fin"]);});
test("fallo de acción o commit no devuelve éxito y siempre cierra",async()=>{for(const punto of ["accion","commit"]){const f=fixture(),e=Error(punto);if(punto==="commit")f.s.withTransaction=async fn=>{await fn();throw e;};await assert.rejects(f.gestor()(async()=>{if(punto==="accion")throw e;return"recibo";}),x=>x===e);assert.equal(f.orden.at(-1),"fin");}});
test("driver puede reejecutar hasta tres veces pero no ejecuta cuarta acción",async()=>{const f=fixture();let llamadas=0;f.s.withTransaction=async fn=>{for(let i=0;i<4;i++)await fn();};await assert.rejects(f.gestor()(async()=>{llamadas++;}),{statusCode:503});assert.equal(llamadas,3);assert.equal(f.orden.at(-1),"fin");});
test("reintento del driver devuelve resultado del último intento confirmado",async()=>{const f=fixture();let n=0;f.s.withTransaction=async fn=>{await fn();return await fn();};assert.equal(await f.gestor()(async()=>++n),2);});
test("sin acción no abre sesión y sin transacción activa no ejecuta callback",async()=>{assert.throws(()=>crearGestor(),{statusCode:503});let abre=0;await assert.rejects(crearGestor({iniciarSesion:()=>{abre++;}})(null),{statusCode:400});assert.equal(abre,0);const f=fixture();f.s.inTransaction=()=>false;await assert.rejects(f.gestor()(()=>assert.fail()),{statusCode:503});assert.equal(f.orden.at(-1),"fin");});
test("sesión incompleta se cierra y fallo de adquisición se propaga",async()=>{let cerrado=0;await assert.rejects(crearGestor({iniciarSesion:()=>({endSession:async()=>cerrado++})})(async()=>{}),{statusCode:503});assert.equal(cerrado,1);const e=Error("adquisición");await assert.rejects(crearGestor({iniciarSesion:async()=>{throw e;}})(async()=>{}),x=>x===e);});

test("fallo de cierre de sesión tras commit no inventa respuesta confirmada",async()=>{const f=fixture(),e=Error("respuesta incierta");f.s.endSession=async()=>{throw e;};await assert.rejects(f.gestor()(async()=>"recibo"),x=>x===e);assert.equal(f.orden.at(-1),"commit");});

test("fallo doble conserva identidad y etiquetas de error de commit",async()=>{
 const f=fixture(),principal=Object.assign(Error("commit incierto"),{code:91,errorLabels:["UnknownTransactionCommitResult"]});
 f.s.withTransaction=async fn=>{await fn();throw principal;};
 f.s.endSession=async()=>{throw Error("cierre secundario");};
 await assert.rejects(f.gestor()(async()=>"recibo"),e=>e===principal&&e.errorLabels[0]==="UnknownTransactionCommitResult");
});
test("fallo doble de acción conserva el error original y siempre intenta cerrar",async()=>{
 const f=fixture(),principal=Error("accion");let cierres=0;
 f.s.endSession=async()=>{cierres++;throw Error("cierre");};
 await assert.rejects(f.gestor()(async()=>{throw principal;}),e=>e===principal);assert.equal(cierres,1);
});
test("incluso rechazo sin objeto no se sustituye por fallo de cierre",async()=>{
 const f=fixture();let visto=false;
 f.s.endSession=async()=>{throw Error("cierre");};
 try{await f.gestor()(async()=>{throw null;});}catch(e){visto=true;assert.equal(e,null);}
 assert.equal(visto,true);
});
