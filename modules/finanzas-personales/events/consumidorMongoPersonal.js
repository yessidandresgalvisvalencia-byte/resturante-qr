"use strict";
const mongoose=require("mongoose"),E=require("../models/eventoProcesadoPersonal.model"),{preparar,exigirIndices}=require("./consumidorRecuperablePersonal"),{copiarSolicitudCaja}=require("../services/copiaSolicitudCajaPersonal.service");
const VERSION="FP_CONSUMO_MONGO_V1";
const falla=(code="CONSUMO_MONGO_NO_CONFIRMADO")=>Object.assign(Error("Consumo Mongo no confirmado; conservar el evento y consultar o reintentar"),{code});
async function procesar(entrada,handler){
 let session;
 try{
  const {consumidor,event}=copiarSolicitudCaja(null,entrada).input;
  const {evento,hash}=preparar(consumidor,event,handler);await exigirIndices();
  const base={consumidor,eventId:evento.eventId,eventName:evento.eventName,usuarioId:evento.usuarioId,contenidoHash:hash,versionConsumo:VERSION};
  session=await mongoose.startSession();let salida;
  await session.withTransaction(async()=>{
   salida=undefined;if(!session.inTransaction())throw falla();
   const previo=await E.findOne({consumidor,eventId:evento.eventId,usuarioId:evento.usuarioId}).session(session).maxTimeMS(5000).lean();
   if(previo){
    if(String(previo.usuarioId)!==base.usuarioId||previo.eventName!==base.eventName||previo.contenidoHash!==hash||previo.versionConsumo!==VERSION||previo.estadoConsumo!=="COMPLETADO"||!(previo.completadoEn instanceof Date)||!Number.isFinite(+previo.completadoEn)||+previo.completadoEn>Date.now()||previo.leaseId!==null||previo.reclamadoEn!==null)throw falla("CONSUMO_MONGO_REQUIERE_REVISION");
    salida={procesado:false,duplicado:true};return;
   }
   const [marca]=await E.create([{...base,estadoConsumo:"PROCESANDO",leaseId:null,reclamadoEn:null,completadoEn:null,ultimoError:null}],{session});
   if(!mongoose.isObjectIdOrHexString(marca?._id))throw falla();
   const resultado=await handler(copiarSolicitudCaja(null,evento).input,session);
   const r=await E.updateOne({_id:marca._id,...base,estadoConsumo:"PROCESANDO",leaseId:null,reclamadoEn:null,completadoEn:null},{$set:{estadoConsumo:"COMPLETADO",completadoEn:new Date()}},{session,maxTimeMS:5000});
   if(r?.modifiedCount!==1)throw falla();salida={procesado:true,duplicado:false,resultado};
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
  if(!salida)throw falla();return salida;
 }catch(e){
  // 11000 puede proceder del handler: nunca es por sí solo prueba de duplicado.
  throw falla(e?.code==="CONSUMO_MONGO_REQUIERE_REVISION"?e.code:undefined);
 }finally{if(session)try{await session.endSession();}catch{throw falla();}}
}
module.exports={VERSION,procesar};
