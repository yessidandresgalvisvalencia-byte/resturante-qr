"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const V=require("../../modules/finanzas-personales/services/conversacionPersonal.service");
const T=require("../../modules/finanzas-personales/models/turnoConversacionalPersonal.model");
const C=require("../../modules/finanzas-personales/models/contextoConversacionalPersonal.model");
const S=require("../../modules/finanzas-personales/services/simuladorCuotasMaster.service");
for(const texto of ["qué te dije antes","de qué estábamos hablando?"])test("memoria sin sesión confirmada no revela último turno: "+texto,async()=>{
 const keys=[[T,"find"],[C,"findOne"],[C,"findOneAndUpdate"],[S,"responder"]],old=keys.map(([o,k])=>o[k]);
 try{
  T.find=()=>({sort(){return this;},limit(){return this;},select(){return this;},lean:async()=>[{mensaje:"SECRETO_OTRA_SESION",usuarioId:"a".repeat(24)}]});
  C.findOne=()=>assert.fail("No debe leer contexto");C.findOneAndUpdate=()=>assert.fail("No debe escribir contexto");S.responder=()=>null;
  for(const canal of ["TEXTO","VOZ"]){const r=await V.procesar("a".repeat(24),{texto,canal});
   assert.equal(r.analisis.requiereAclaracion,true);assert.equal(r.analisis.afectaCaja,false);assert.equal(r.requiereAprobacion,false);assert.doesNotMatch(r.mensaje,/SECRETO_OTRA_SESION/);
  }
  for(const[o,k]of keys)o[k]=()=>assert.fail("No debe llamar "+k);
  const r=await V.procesar("a".repeat(24),{texto},{session:{}});assert.equal(r.analisis.requiereAclaracion,true);assert.ok(r.mensaje.split("\n").length<=6);assert.equal((r.mensaje.match(/Acción:/g)||[]).length,1);
 }finally{keys.forEach(([o,k],i)=>o[k]=old[i]);}
});
