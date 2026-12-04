"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {crearTrabajoAuxiliar}=require("../../modules/finanzas-personales/services/trabajoAuxiliarPersonal.service");
const turno=()=>new Promise(r=>setImmediate(r));
test("disparos mientras sigue activo comparten promesa sin acumular otra ejecución",async()=>{
 let liberar,veces=0;const run=crearTrabajoAuxiliar(()=>{veces++;return new Promise(r=>liberar=r);},()=>assert.fail("sin fallo"));
 const p=run();for(let i=0;i<1000;i++)assert.equal(run(),p);await turno();assert.equal(veces,1);
 // Un nuevo tick tampoco libera un trabajo que aún podría escribir.
 assert.equal(run(),p);liberar({secreto:"NO_PROPAGAR"});assert.deepEqual(await p,{estado:"COMPLETADO"});
 await turno();assert.equal(veces,1);const otra=run();assert.notEqual(otra,p);await turno();assert.equal(veces,2);liberar();await otra;
});
test("excepción síncrona y rechazo async se informan sin detalle y permiten reintentar",async()=>{
 for(const fallo of [()=>{throw Error("mongodb://privado");},async()=>{throw Error("CREDENCIAL");}]){
  let fallar=true,logs=0,veces=0;const run=crearTrabajoAuxiliar(()=>{veces++;if(fallar)return fallo();},(...args)=>{assert.deepEqual(args,[]);logs++;});
  assert.deepEqual(await run(),{estado:"ERROR"});assert.equal(logs,1);fallar=false;
  assert.deepEqual(await run(),{estado:"COMPLETADO"});assert.equal(logs,1);assert.equal(veces,2);
 }
});
test("fallo del informador se contiene y conserva la posibilidad de nuevo intento",async()=>{
 for(const informar of [()=>{throw Error("LOG_PRIVADO");},async()=>{throw Error("LOG_PRIVADO");}]){
  let veces=0;const run=crearTrabajoAuxiliar(()=>{veces++;throw Error();},informar);
  assert.deepEqual(await run(),{estado:"ERROR"});assert.deepEqual(await run(),{estado:"ERROR"});assert.equal(veces,2);
 }
});
test("trabajos independientes no se bloquean entre sí ni se ejecutan antes de devolver",async()=>{
 let liberar,veces=0;const a=crearTrabajoAuxiliar(()=>new Promise(r=>liberar=r),()=>{}),b=crearTrabajoAuxiliar(()=>veces++,()=>{});
 const p=a(),q=b();assert.equal(veces,0);assert.deepEqual(await q,{estado:"COMPLETADO"});assert.equal(veces,1);liberar();await p;
});
test("configuración inválida falla sin programar tareas",()=>{for(const args of [[null,()=>{}],[()=>{},null],[1,2]])assert.throws(()=>crearTrabajoAuxiliar(...args),e=>e instanceof TypeError&&e.message==="Trabajo auxiliar personal inválido");});
