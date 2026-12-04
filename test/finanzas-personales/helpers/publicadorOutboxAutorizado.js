"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),O=require("../../../modules/finanzas-personales/models/outboxPersonal.model"),{personalEventBus}=require("../../../modules/finanzas-personales/events/eventBusPersonal"),P=require("../../../modules/finanzas-personales/services/publicadorOutboxPersonal.service");
// Solo se llama desde el fixture de Mongo autenticado aislado. No abre conexiones.
async function probarPublicadorOutboxAutorizado(usuarioExistente){
 const u=new mongoose.Types.ObjectId(),ids=[u,usuarioExistente],modelos=["TransaccionPersonal","cuentaFinanciera.model","EventoCompensatorioPersonal","CursorCompensacionPersonal"].map(n=>require("../../../modules/finanzas-personales/models/"+n));
 const foto=async()=>Promise.all(modelos.map(M=>M.find({$or:[{usuarioId:{$in:ids}},{usuarioId:{$in:ids.map(String)}},{_id:{$in:ids.map(String)}}]}).sort({_id:1}).lean()));
 const antes=await foto(),[doc]=await O.create([{usuarioId:u,eventId:"OUTBOX_LEASE_ENSAYO_"+crypto.randomUUID(),eventName:"GASTO_REGISTRADO",aggregateId:new mongoose.Types.ObjectId(),payload:{sintetico:true,sinEfectoFinanciero:true}}]);
 const emitir=personalEventBus.emitFinancial,actualizar=O.updateOne,emisiones=[],tokens=[];let retomado=false;
 try{
  personalEventBus.emitFinancial=(nombre,e)=>{emisiones.push({nombre,eventId:e.eventId,usuarioId:e.usuarioId,payload:e.payload});};
  O.updateOne=async function(f,c,o){
   if(String(f._id)===String(doc._id)&&c.$set.estado==="PUBLICADO"){
    tokens.push(f.leaseId);
    if(!retomado){retomado=true;await actualizar.call(O,{_id:doc._id,estado:"PUBLICANDO",leaseId:f.leaseId},{$set:{reclamadoEn:new Date(Date.now()-P.LEASE_MS-1)}});assert.equal(await P.publicar({_id:doc._id}),true);}
   }
   return actualizar.call(O,f,c,o);
  };
  assert.equal(await P.publicar({_id:doc._id}),false);const final=await O.findById(doc._id).lean();assert.equal(final.estado,"PUBLICADO");assert.equal(final.intentos,2);assert.equal(final.leaseId,null);assert.equal(new Set(tokens).size,2);assert.equal(emisiones.length,2);assert.equal(new Set(emisiones.map(e=>e.eventId)).size,1);assert.ok(emisiones.every(e=>e.usuarioId===String(u)));assert.deepEqual(final.payload,doc.payload);assert.deepEqual(await foto(),antes);
  console.log("FP_OUTBOX_LEASE_PROPIO_V1: acuse vencido no modifica concesión nueva; mismo eventId/payload, fuentes/caja intactas");
 }finally{personalEventBus.emitFinancial=emitir;O.updateOne=actualizar;}
 await require("./consumidorRecuperableAutorizado").probarConsumidorRecuperableAutorizado();
 assert.deepEqual(await foto(),antes);
}
module.exports={probarPublicadorOutboxAutorizado};
