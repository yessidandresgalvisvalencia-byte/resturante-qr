"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),O=require("../../../modules/finanzas-personales/models/outboxPersonal.model"),{personalEventBus}=require("../../../modules/finanzas-personales/events/eventBusPersonal"),P=require("../../../modules/finanzas-personales/services/publicadorOutboxPersonal.service");
// Solo se llama desde el fixture de Mongo autenticado aislado. No abre conexiones.
async function probarPublicadorOutboxAutorizado(usuarioExistente){
 const u=new mongoose.Types.ObjectId(),ids=[u,usuarioExistente],modelos=["TransaccionPersonal","cuentaFinanciera.model","EventoCompensatorioPersonal","CursorCompensacionPersonal"].map(n=>require("../../../modules/finanzas-personales/models/"+n));
 const foto=async()=>Promise.all(modelos.map(M=>M.find({$or:[{usuarioId:{$in:ids}},{usuarioId:{$in:ids.map(String)}},{_id:{$in:ids.map(String)}}]}).sort({_id:1}).lean()));
 const antes=await foto(),[doc]=await O.create([{usuarioId:u,eventId:"OUTBOX_LEASE_ENSAYO_"+crypto.randomUUID(),eventName:"GASTO_REGISTRADO",aggregateId:new mongoose.Types.ObjectId(),payload:{sintetico:true,sinEfectoFinanciero:true}}]);
 const emitir=personalEventBus.emitFinancialConAcuse,actualizar=O.updateOne,emisiones=[],tokens=[];let retomado=false;
 try{
  personalEventBus.emitFinancialConAcuse=async(nombre,e)=>{emisiones.push({nombre,eventId:e.eventId,usuarioId:e.usuarioId,payload:e.payload});return{version:"FP_ACUSE_BUS_V1",eventId:e.eventId,usuarioId:e.usuarioId,consumidoresConfirmados:1};};
  O.updateOne=async function(f,c,o){
   if(String(f._id)===String(doc._id)&&c.$set.estado==="PUBLICADO"){
    tokens.push(f.leaseId);
    if(!retomado){retomado=true;await actualizar.call(O,{_id:doc._id,estado:"PUBLICANDO",leaseId:f.leaseId},{$set:{reclamadoEn:new Date(Date.now()-P.LEASE_MS-1)}});assert.equal(await P.publicar({_id:doc._id}),true);}
   }
   return actualizar.call(O,f,c,o);
  };
  assert.equal(await P.publicar({_id:doc._id}),false);const final=await O.findById(doc._id).lean();assert.equal(final.estado,"PUBLICADO");assert.equal(final.intentos,2);assert.equal(final.leaseId,null);assert.equal(new Set(tokens).size,2);assert.equal(emisiones.length,2);assert.equal(new Set(emisiones.map(e=>e.eventId)).size,1);assert.ok(emisiones.every(e=>e.usuarioId===String(u)));assert.deepEqual(final.payload,doc.payload);assert.deepEqual(await foto(),antes);
  console.log("FP_OUTBOX_LEASE_PROPIO_V1: acuse vencido no modifica concesión nueva; mismo eventId/payload, fuentes/caja intactas");
 }finally{personalEventBus.emitFinancialConAcuse=emitir;O.updateOne=actualizar;}
 const [aviso]=await O.create([{usuarioId:u,eventId:"OUTBOX_ACUSE_ENSAYO_"+crypto.randomUUID(),eventName:"GASTO_REGISTRADO",aggregateId:new mongoose.Types.ObjectId(),payload:{sintetico:true,sinEfectoFinanciero:true}}]);
 let fallar=true,llamadas=0;const receptor=async e=>{if(e.eventId!==aviso.eventId)return;llamadas++;if(fallar)throw Error("DETALLE_PRIVADO");};personalEventBus.on("GASTO_REGISTRADO",receptor);
 try{await assert.rejects(P.publicar({_id:aviso._id}),e=>e.code==="OUTBOX_PERSONAL_NO_CONFIRMADO");assert.equal((await O.findById(aviso._id).lean()).estado,"ERROR");fallar=false;assert.equal(await P.publicar({_id:aviso._id}),false);await O.updateOne({_id:aviso._id,usuarioId:u,estado:"ERROR"},{$set:{reintentarEn:new Date(Date.now()-1)}});assert.equal(await P.publicar({_id:aviso._id}),true);const confirmado=await O.findById(aviso._id).lean();assert.equal(confirmado.estado,"PUBLICADO");assert.equal(confirmado.acuseVersion,"FP_ACUSE_BUS_V1");assert.ok(confirmado.consumidoresConfirmados>=1);assert.equal(llamadas,2);assert.deepEqual(confirmado.payload,aviso.payload);}finally{personalEventBus.off("GASTO_REGISTRADO",receptor);}
 console.log("FP_ACUSE_BUS_OUTBOX_V1: rechazo async conserva ERROR y reintento confirma versión/evento sin cambiar fuente financiera");
 for(const nombre of ["SALDO_CUENTA_RECONCILIADO","DECISION_PROOF_REGISTRADA"]){
  const [nuevo]=await O.create([{usuarioId:u,eventId:"OUTBOX_CATALOGO_ENSAYO_"+crypto.randomUUID(),eventName:nombre,aggregateId:new mongoose.Types.ObjectId(),payload:{sintetico:true,sinEfectoFinanciero:true}}]);let recibidos=0;
  const receptorCatalogo=async e=>{if(e.eventId!==nuevo.eventId)return;assert.equal(e.usuarioId,String(u));assert.equal(e.eventName,nombre);assert.deepEqual(e.payload,nuevo.payload);recibidos++;};
  personalEventBus.on(nombre,receptorCatalogo);
  try{assert.equal(await P.publicar({_id:nuevo._id}),true);const guardado=await O.findById(nuevo._id).lean();assert.equal(guardado.estado,"PUBLICADO");assert.equal(guardado.eventId,nuevo.eventId);assert.deepEqual(guardado.payload,nuevo.payload);assert.equal(guardado.acuseVersion,"FP_ACUSE_BUS_V1");assert.equal(recibidos,1);assert.equal(await P.publicar({_id:nuevo._id}),false);assert.equal(recibidos,1);}finally{personalEventBus.off(nombre,receptorCatalogo);}
 }
 assert.deepEqual(await foto(),antes);
 console.log("FP_OUTBOX_CATALOGO19_V1: conciliación de cuenta/registro de decisión atraviesan bus y acuse, sin cambiar fuentes/caja");
 await require("./consumidorRecuperableAutorizado").probarConsumidorRecuperableAutorizado();
 await require("./recordatoriosOutboxAutorizados").probarRecordatoriosOutboxAutorizados();
 assert.deepEqual(await foto(),antes);
}
module.exports={probarPublicadorOutboxAutorizado};
