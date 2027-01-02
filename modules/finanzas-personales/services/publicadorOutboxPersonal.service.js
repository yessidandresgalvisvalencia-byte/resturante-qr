"use strict";
const crypto=require("node:crypto"),mongoose=require("mongoose"),O=require("../models/outboxPersonal.model"),{personalEventBus}=require("../events/eventBusPersonal");
const LEASE_MS=5*60*1000;
const REINTENTO_VERSION="FP_REINTENTO_OUTBOX_V1",REINTENTO_BASE_MS=60000,REINTENTO_MAX_MS=3600000;
const demora=intentos=>Number.isSafeInteger(intentos)&&intentos>0?Math.min(REINTENTO_MAX_MS,REINTENTO_BASE_MS*2**Math.min(intentos-1,6)):REINTENTO_MAX_MS;
const falla=()=>Object.assign(Error("No se pudo confirmar la publicación personal; el evento se conserva"),{code:"OUTBOX_PERSONAL_NO_CONFIRMADO"});
const elegibles=ahora=>({$or:[{estado:"PENDIENTE"},{estado:"ERROR",reintentoVersion:{$exists:false},reintentarEn:{$exists:false}},{estado:"ERROR",reintentoVersion:REINTENTO_VERSION,reintentarEn:{$type:"date",$lte:new Date(ahora)}},{estado:"PUBLICANDO",reclamadoEn:{$type:"date",$lte:new Date(ahora-LEASE_MS)}}]});
async function publicar(referencia){
 let reclamado,leaseId;
 try{
  if(!mongoose.isObjectIdOrHexString(referencia?._id))throw falla();
  const ahora=Date.now();leaseId=crypto.randomUUID();
  reclamado=await O.findOneAndUpdate({_id:referencia._id,...elegibles(ahora)},{$set:{estado:"PUBLICANDO",reclamadoEn:new Date(ahora),leaseId},$inc:{intentos:1}},{returnDocument:"after",maxTimeMS:5000});
  if(!reclamado)return false;
  if(reclamado.leaseId!==leaseId||reclamado.estado!=="PUBLICANDO")throw falla();
  // Una respuesta de claim demasiado tardía no autoriza emitir con lease vencido.
  if(Date.now()>=ahora+LEASE_MS)return false;
  const acuse=await personalEventBus.emitFinancialConAcuse(reclamado.eventName,{eventId:reclamado.eventId,usuarioId:reclamado.usuarioId.toString(),aggregateId:reclamado.aggregateId.toString(),payload:reclamado.payload});
  if(acuse?.version!=="FP_ACUSE_BUS_V1"||acuse.eventId!==reclamado.eventId||acuse.usuarioId!==reclamado.usuarioId.toString()||!Number.isSafeInteger(acuse.consumidoresConfirmados)||acuse.consumidoresConfirmados<1)throw falla();
  const r=await O.updateOne({_id:reclamado._id,estado:"PUBLICANDO",leaseId},{$set:{estado:"PUBLICADO",acuseVersion:acuse.version,consumidoresConfirmados:acuse.consumidoresConfirmados,publicadoEn:new Date(),reclamadoEn:null,leaseId:null,ultimoError:null,reintentoVersion:REINTENTO_VERSION,reintentarEn:null}},{maxTimeMS:5000});
  return r?.modifiedCount===1;
 }catch{
  if(reclamado&&leaseId)try{await O.updateOne({_id:reclamado._id,estado:"PUBLICANDO",leaseId},{$set:{estado:"ERROR",reclamadoEn:null,leaseId:null,ultimoError:"PUBLICACION_NO_CONFIRMADA",reintentoVersion:REINTENTO_VERSION,reintentarEn:new Date(Date.now()+demora(reclamado.intentos))}},{maxTimeMS:5000});}catch{}
  throw falla();
 }
}
async function republicarConInforme(limite=100){
 if(!Number.isSafeInteger(limite)||limite<1||limite>500)throw falla();
 try{
  // Reclamación/recuperación vencida ocurren juntas, por evento. Sin reset masivo.
  const docs=await O.find(elegibles(Date.now())).select("_id").sort({createdAt:1,_id:1}).limit(limite+1).maxTimeMS(5000).lean();
  if(!Array.isArray(docs)||docs.length>limite+1)throw falla();
  const informe={version:"FP_LOTE_OUTBOX_V1",limite,seleccionados:Math.min(docs.length,limite),hayMasAlSeleccionar:docs.length>limite,publicados:0,sinConfirmacion:0,fallidos:0};
  for(const doc of docs.slice(0,limite))try{if(await publicar(doc))informe.publicados++;else informe.sinConfirmacion++;}catch{informe.fallidos++;}
  // false también puede significar acuse incierto después de emitir, no solo ausencia de claim.
  informe.resultado=informe.fallidos?"CON_FALLOS":informe.sinConfirmacion?"SIN_CONFIRMACION":informe.seleccionados?"FINALIZADO":"SIN_CANDIDATOS";
  return informe;
 }catch{throw falla();}
}
async function republicar(limite=100){return(await republicarConInforme(limite)).publicados;}
module.exports={LEASE_MS,REINTENTO_VERSION,REINTENTO_BASE_MS,REINTENTO_MAX_MS,publicar,republicar,republicarConInforme};
