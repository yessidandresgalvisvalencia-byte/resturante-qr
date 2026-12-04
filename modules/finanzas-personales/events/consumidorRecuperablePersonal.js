"use strict";
const mongoose=require("mongoose"),crypto=require("node:crypto"),E=require("../models/eventoProcesadoPersonal.model"),{copiarSolicitudCaja}=require("../services/copiaSolicitudCajaPersonal.service"),{indiceExacto}=require("../security/auditoriaIndicesMongoV81.service");
const VERSION="FP_CONSUMO_RECUPERABLE_V1",LEASE_MS=5*60*1000;
const falla=(code="CONSUMO_PERSONAL_NO_CONFIRMADO")=>Object.assign(Error("Consumo personal no confirmado; conservar el evento y revisar o reintentar"),{code});
const texto=v=>typeof v==="string"&&v.length>0&&v.length<=120&&v===v.trim()&&!/[\x00-\x1f\x7f]/.test(v),uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v),fecha=v=>v instanceof Date&&Number.isFinite(+v)&&+v<=Date.now();
function canon(v){if(v===undefined)return["undefined"];if(v===null)return["null"];if(v instanceof Date)return["date",v.toISOString()];if(v instanceof mongoose.Types.ObjectId)return["oid",v.toHexString()];if(Buffer.isBuffer(v))return["buffer",v.toString("base64")];if(Array.isArray(v))return["array",v.map(canon)];if(typeof v==="object")return["object",Object.keys(v).sort().map(k=>[k,canon(v[k])])];return[typeof v,v];}
function preparar(consumidor,event,handler){
 const evento=copiarSolicitudCaja(null,event).input;
 if(!texto(consumidor)||typeof handler!=="function"||!texto(evento.eventId)||!texto(evento.eventName)||!mongoose.isObjectIdOrHexString(evento.usuarioId)||!Object.hasOwn(evento,"payload"))throw falla();
 evento.usuarioId=String(evento.usuarioId).toLowerCase();
 const hash=crypto.createHash("sha256").update(JSON.stringify(canon(Object.fromEntries(Object.entries(evento).filter(([k])=>k!=="occurredAt"))))).digest("hex");
 return{evento,hash};
}
async function exigirIndices(){const xs=await E.collection.indexes();if(!indiceExacto(xs,["consumidor","eventId"])||xs.some(i=>i.expireAfterSeconds!==undefined))throw falla();}
async function procesar({consumidor,event},handler){
 let evento,hash,base,leaseId,marca;
 try{
  ({evento,hash}=preparar(consumidor,event,handler));
  await exigirIndices();
  base={consumidor,eventId:evento.eventId,eventName:evento.eventName,usuarioId:evento.usuarioId,versionConsumo:VERSION,contenidoHash:hash};leaseId=crypto.randomUUID();
  try{marca=await E.create({...base,estadoConsumo:"PROCESANDO",leaseId,reclamadoEn:new Date(),completadoEn:null,ultimoError:null});}
  catch(e){
   if(e.code!==11000)throw e;
   const r=await E.findOne({consumidor,eventId:evento.eventId,usuarioId:base.usuarioId}).maxTimeMS(5000).lean();
   if(!r||String(r.usuarioId)!==base.usuarioId||r.eventName!==base.eventName||r.versionConsumo!==VERSION||r.contenidoHash!==hash)throw falla("CONSUMO_PERSONAL_REQUIERE_REVISION");
   if(r.estadoConsumo==="COMPLETADO"){if(!fecha(r.completadoEn)||r.leaseId!==null||r.reclamadoEn!==null)throw falla();return{procesado:false,duplicado:true};}
   if(r.completadoEn!==null||!["PROCESANDO","ERROR"].includes(r.estadoConsumo))throw falla();
   if(r.estadoConsumo==="PROCESANDO"&&(!uuid(r.leaseId)||!fecha(r.reclamadoEn))||r.estadoConsumo==="ERROR"&&(r.leaseId!==null||r.reclamadoEn!==null))throw falla();
   if(r.estadoConsumo==="PROCESANDO"&&+r.reclamadoEn>Date.now()-LEASE_MS)return{procesado:false,duplicado:false,enProceso:true};
   marca=await E.findOneAndUpdate({_id:r._id,...base,$or:[{estadoConsumo:"ERROR"},{estadoConsumo:"PROCESANDO",reclamadoEn:{$type:"date",$lte:new Date(Date.now()-LEASE_MS)}}]},{$set:{estadoConsumo:"PROCESANDO",leaseId,reclamadoEn:new Date()}},{returnDocument:"after",maxTimeMS:5000});
   if(!marca)return{procesado:false,duplicado:false,enProceso:true};
  }
  if(marca.leaseId!==leaseId||marca.estadoConsumo!=="PROCESANDO"||!fecha(marca.reclamadoEn)||+marca.reclamadoEn<=Date.now()-LEASE_MS)throw falla();
  const resultado=await handler(copiarSolicitudCaja(null,evento).input);
  const r=await E.updateOne({_id:marca._id,...base,estadoConsumo:"PROCESANDO",leaseId},{$set:{estadoConsumo:"COMPLETADO",completadoEn:new Date(),leaseId:null,reclamadoEn:null,ultimoError:null}},{maxTimeMS:5000});
  if(r?.modifiedCount!==1)throw falla();return{procesado:true,duplicado:false,resultado};
 }catch(e){
  if(marca&&base&&leaseId)try{await E.updateOne({_id:marca._id,...base,estadoConsumo:"PROCESANDO",leaseId},{$set:{estadoConsumo:"ERROR",leaseId:null,reclamadoEn:null,ultimoError:"CONSUMO_NO_CONFIRMADO"}},{maxTimeMS:5000});}catch{}
  throw falla(e?.code==="CONSUMO_PERSONAL_REQUIERE_REVISION"?e.code:undefined);
 }
}
module.exports={VERSION,LEASE_MS,procesar,preparar,exigirIndices};
