"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),P=require("../../../modules/finanzas-personales/services/patrimonioPersonal.service"),N=require("../../../modules/finanzas-personales/services/transferenciaDirectaPersonal.service"),T=require("../../../modules/finanzas-personales/models/transferenciaDirectaPersonal.model"),C=require("../../../modules/finanzas-personales/models/cuentaFinanciera.model"),O=require("../../../modules/finanzas-personales/models/outboxPersonal.model");
async function probarTransferenciaDirecta(){
 const previo=process.env.PERSONAL_IDEMPOTENCY_SECRET;process.env.PERSONAL_IDEMPOTENCY_SECRET="transferencia-directa-local-no-produccion";
 async function fixture(){const u=new mongoose.Types.ObjectId(),fecha=new Date(Date.now()-3600000),cs=await C.create([{usuarioId:u,nombre:"ORIGEN",tipo:"EFECTIVO",saldoMinor:1000,saldoAnclaMinor:1000,saldoAnclaEn:fecha,saldoVerificadoEn:fecha,origenSaldo:"USUARIO",requiereReconciliacion:false},{usuarioId:u,nombre:"DESTINO",tipo:"AHORROS",saldoMinor:500,saldoAnclaMinor:500,saldoAnclaEn:fecha,saldoVerificadoEn:fecha,origenSaldo:"USUARIO",requiereReconciliacion:false}]);return{u,s:{origenId:String(cs[0]._id),destinoId:String(cs[1]._id),montoMinor:100,externalId:crypto.randomUUID()}};}
 const foto=async u=>({cuentas:await C.find({usuarioId:u}).sort({_id:1}).lean(),recibos:await T.find({usuarioId:u}).select("+auditoriaContexto").sort({secuencia:1}).lean(),outbox:await O.find({usuarioId:u}).sort({_id:1}).lean()});
 try{
  const f=await fixture(),race=await Promise.allSettled([P.transferir(f.u,f.s),P.transferir(f.u,f.s)]);assert.ok(race.some(r=>r.status==="fulfilled"));const uno=await foto(f.u);assert.equal(uno.recibos.length,1);assert.equal(uno.outbox.length,1);assert.equal((await C.findById(f.s.origenId).lean()).saldoMinor,900);assert.equal((await C.findById(f.s.destinoId).lean()).saldoMinor,600);N.verificar(uno.recibos[0]);
  delete process.env.PERSONAL_IDEMPOTENCY_SECRET;const replay=await P.transferir(f.u,f.s),get=await N.consultar(f.u,f.s.externalId);assert.equal(replay.duplicado,true);assert.equal(get.hash,uno.recibos[0].hashActual);assert.deepEqual(await foto(f.u),uno);process.env.PERSONAL_IDEMPOTENCY_SECRET="transferencia-directa-local-no-produccion";
  await assert.rejects(P.transferir(f.u,{...f.s,montoMinor:101}),e=>e.statusCode===409);await assert.rejects(N.consultar(new mongoose.Types.ObjectId(),f.s.externalId),e=>e.statusCode===404);
  await assert.rejects(T.collection.updateOne({_id:uno.recibos[0]._id},{$set:{hashActual:"0".repeat(64)}}),e=>e.code===13);
  for(const cambio of [{eventId:crypto.randomUUID()},{payload:{...uno.outbox[0].payload,montoMinor:101}}]){
   await O.collection.updateOne({_id:uno.outbox[0]._id,usuarioId:f.u},{$set:cambio});const alterado=await foto(f.u);
   try{await assert.rejects(N.consultar(f.u,f.s.externalId),e=>e.statusCode===409);await assert.rejects(P.transferir(f.u,f.s),e=>e.statusCode===409);await assert.rejects(P.snapshot(f.u),e=>e.statusCode===409);await assert.rejects(P.reconciliarCuenta(f.u,{cuentaId:f.s.origenId,saldoMinor:900,fecha:new Date()}),e=>e.statusCode===409);assert.deepEqual(await foto(f.u),alterado);}finally{await O.collection.updateOne({_id:uno.outbox[0]._id,usuarioId:f.u},{$set:{eventId:uno.outbox[0].eventId,payload:uno.outbox[0].payload}});}
  }
  assert.deepEqual(await foto(f.u),uno);await P.reconciliarCuenta(f.u,{cuentaId:f.s.origenId,saldoMinor:900,fecha:new Date()});await P.reconciliarCuenta(f.u,{cuentaId:f.s.destinoId,saldoMinor:600,fecha:new Date()});assert.equal((await P.snapshot(f.u)).liquidezMinor,1500);
  for(const tipo of ["outbox","recibo"]){const g=await fixture(),antes=await foto(g.u),modelo=tipo==="outbox"?O:T,crear=modelo.create;modelo.create=async()=>{throw Error("DIRECTA_ABORTADA");};try{await assert.rejects(P.transferir(g.u,g.s),/DIRECTA_ABORTADA/);}finally{modelo.create=crear;}assert.deepEqual(await foto(g.u),antes);}
  // Fallo después del INSERT: el rol real debe revertir cuentas, transporte y
  // recibo en la misma transacción, conservando todos los originales previos.
  {const g=await fixture(),antes=await foto(g.u),buscar=T.collection.find;let lecturas=0;
   T.collection.find=function(...args){if(++lecturas===2)throw Error("LECTURA_POST_INSERT_ABORTADA");return buscar.apply(this,args);};
   try{await assert.rejects(P.transferir(g.u,g.s),e=>e.statusCode===503);assert.equal(lecturas,2);}finally{T.collection.find=buscar;}
   assert.deepEqual(await foto(g.u),antes);
  }
  const g=await fixture(),s2={...g.s,montoMinor:700},distintas=await Promise.allSettled([P.transferir(g.u,s2),P.transferir(g.u,{...s2,externalId:crypto.randomUUID()})]);assert.equal(distintas.filter(r=>r.status==="fulfilled").length,1);assert.equal((await C.findById(g.s.origenId).lean()).saldoMinor,300);assert.equal((await C.findById(g.s.destinoId).lean()).saldoMinor,1200);assert.equal((await foto(g.u)).recibos.length,1);
  await require("./admisionTraspasosAutorizada").probarAdmisionTraspasos();
  console.log("FP_TRANSFERENCIA_DIRECTA_RECIBO_MONGO",JSON.stringify({rolInsertOnly:true,mismoUUIDUnaVez:true,GETReplaySinClaveActual:true,duenoAjeno404:true,transporteAlteradoBloqueaHomeConciliacion:true,rollbackOutboxRecibo:true,recuperableAntesCommit:true,rollbackLecturaPostInsert:true,carreraUUIDDistintos:true,totalConservado:true,datos:"sinteticos"}));
 }finally{if(previo===undefined)delete process.env.PERSONAL_IDEMPOTENCY_SECRET;else process.env.PERSONAL_IDEMPOTENCY_SECRET=previo;}
}
module.exports={probarTransferenciaDirecta};
