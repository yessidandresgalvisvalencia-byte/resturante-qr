"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {persistirIncidenteCadena,confirmarAlertaIncidente,evolucionarIncidenteCadena}=require("../../core/finanzas/auditoriaCadena.service");
const empresaId="a".repeat(24);
const fallo={estado:"HALLAZGO",codigo:"CADENA_HASH_INVALIDO"};
const ok={estado:"SATISFACTORIO",valida:true};
const fecha=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
test("incident recurrence, escalation, recovery and reopening",()=>{
 const a=evolucionarIncidenteCadena(null,fallo,fecha(0));
 assert.equal(a.notificar,true);
 const b=evolucionarIncidenteCadena(a,fallo,fecha(1));
 assert.equal(b.observaciones,2);assert.equal(b.notificar,false);
 const c=evolucionarIncidenteCadena(b,ok,fecha(2));
 assert.equal(c.estado,"RECUPERACION_OBSERVADA");assert.equal(c.cierreCertificado,false);
 assert.equal(evolucionarIncidenteCadena(c,fallo,fecha(3)).notificar,true);
 assert.throws(()=>evolucionarIncidenteCadena(c,fallo,fecha(1)),/REVISION_NO_POSTERIOR/);
});
test("pending notification survives service calls, rejects stale and foreign acknowledgement",async()=>{
 let estado;
 const session={inTransaction:()=>true};
 const campo="auditoriaIncidenteCadena";
 const Empresa={collection:{
  findOne:async q=>String(q._id)===empresaId?{[campo]:structuredClone(estado)}:null,
  updateOne:async(q,u)=>{
   if(String(q._id)!==empresaId)return {matchedCount:0};
   if(q[campo+".alertaPendiente.clave"]!==undefined){
    if(q[campo+".alertaPendiente.clave"]!==estado?.alertaPendiente?.clave)return {matchedCount:0};
    estado.alertaPendiente=null;
   }else estado=structuredClone(u.$set[campo]);
   return {matchedCount:1};
  }
 }};
 const guardar=(resultado,n)=>persistirIncidenteCadena({empresaId,resultado,fecha:fecha(n)},{session,Empresa});
 const a=await guardar(fallo,0),b=await guardar(fallo,1);
 assert.equal(a.alertaPendiente.clave,b.alertaPendiente.clave);
 const ack=(clave,id=empresaId)=>confirmarAlertaIncidente({empresaId:id,clave},{session,Empresa});
 assert.equal(await ack("0".repeat(64)),false);
 assert.equal(await ack(a.alertaPendiente.clave,"b".repeat(24)),false);
 assert.equal(await ack(a.alertaPendiente.clave),true);
 assert.equal((await guardar(fallo,2)).alertaPendiente,null);
 const c=await guardar({estado:"HALLAZGO",codigo:"CADENA_CABECERA_AUSENTE"},3);
 assert.notEqual(c.alertaPendiente.clave,a.alertaPendiente.clave);
 assert.equal(await ack(a.alertaPendiente.clave),false);
 assert.equal((await guardar(ok,4)).alertaPendiente,null);
 await assert.rejects(()=>confirmarAlertaIncidente({empresaId,clave:c.alertaPendiente.clave},{session:{inTransaction:()=>false},Empresa}),/INCIDENTE_CONFIRMACION_INVALIDA/);
});
