"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {entregarAlertasAuditoria}=require("../../core/finanzas/auditoriaSocket.service");
const {crearControlEmisiones}=require("../../core/finanzas/auditoriaAlertas.service");
test("acknowledgements require matching key and true receipt; budget preserves unconfirmed candidates",async()=>{
 const anterior=process.env.JWT_SECRET;process.env.JWT_SECRET="test-only-audit-secret";
 try{
 const p={sub:"admin",empresaId:"e1",sedeId:"s1",rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:1};
 const intentos=[];
 const socket={auth:{usuarioId:p.sub,...p},handshake:{auth:{token:"token"}},connected:true,timeout(ms){assert.equal(ms,2000);return {emit(event,a,cb){assert.equal(event,"gruk:auditoria:alerta");intentos.push(a.clave);if(a.clave==="a")cb(null,{clave:"a",recibida:true});else if(a.clave==="b")cb(null,{clave:"wrong",recibida:true});else if(a.clave==="c")cb(Error("timeout"));else cb(null,{clave:a.clave,recibida:false});}};}};
 const io={of:()=>({sockets:new Map([["admin",socket]])})};
 const alertas=["a","b","c","d","e"].map(clave=>({clave,empresaId:"e1",sedeId:"s1"}));
 const r=await entregarAlertasAuditoria(io,alertas,{verify:()=>p,validate:async()=>true,maxIntentos:4});
 assert.deepEqual(intentos,["a","b","c","d"]);
 assert.deepEqual(r.clavesConfirmadas,["a"]);
 assert.equal(r.entregas,4);
 const filtro=crearControlEmisiones();filtro.registrar(r.clavesConfirmadas);
 assert.deepEqual(filtro.pendientes(alertas).map(x=>x.clave),["b","c","d","e"]);
 await assert.rejects(entregarAlertasAuditoria(io,alertas,{maxIntentos:0}),/LIMITE_INVALIDO/);
 }finally{if(anterior===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=anterior;}
});
