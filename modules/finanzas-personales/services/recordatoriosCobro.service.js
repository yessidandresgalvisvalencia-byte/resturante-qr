"use strict";
const crypto=require("node:crypto"),mongoose=require("mongoose");
const Prestamo=require("../models/prestamoPersonal.model"),Notificacion=require("../models/notificacionPersonal.model"),Outbox=require("../models/outboxPersonal.model");
const {indiceExacto}=require("../security/auditoriaIndicesMongoV81.service");
const VERSION="FP_RECORDATORIO_OUTBOX_V1",MAX_LOTE=5000;
const falla=()=>Object.assign(Error("Recordatorios personales no confirmados; conserva los datos y reintenta"),{code:"RECORDATORIOS_NO_CONFIRMADOS"});
function corteValido(now){if(!(now instanceof Date)||!Number.isFinite(+now))throw falla();return new Date(+now);}
function llaveDia(now){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now),x=Object.fromEntries(p.map(v=>[v.type,v.value]));return x.year+"-"+x.month+"-"+x.day;}
function finMananaColombia(now){const [y,m,d]=llaveDia(now).split("-").map(Number);return new Date(Date.UTC(y,m-1,d+2,4,59,59,999));}
function filtro(now){return{direccion:"POR_COBRAR",estado:{$in:["ACTIVO","VENCIDO"]},saldoMinor:{$gt:0},fechaVencimiento:{$ne:null,$lte:finMananaColombia(now)}};}
function canon(v){if(v instanceof Date)return v.toISOString();if(Array.isArray(v))return v.map(canon);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])]));return v;}
const igual=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const identidad=(u,clave)=>crypto.createHash("sha256").update(JSON.stringify({dominio:VERSION,usuarioId:u,clave})).digest("hex");
async function exigirIndices(){
 try{const [n,o]=await Promise.all([Notificacion.collection.indexes(),Outbox.collection.indexes()]);if(!indiceExacto(n,["usuarioId","clave"])||!indiceExacto(o,["eventId"]))throw falla();}catch{throw falla();}
}
async function registrarRecordatorio(usuarioId,prestamoId,now=new Date()){
 let session;
 try{
  if(typeof usuarioId!=="string"||!/^[a-f0-9]{24}$/.test(usuarioId)||typeof prestamoId!=="string"||!/^[a-f0-9]{24}$/.test(prestamoId))throw falla();
  const corte=corteValido(now),hoy=llaveDia(corte),clave="COBRO:"+prestamoId+":"+hoy,eventId=identidad(usuarioId,clave);
  await exigirIndices();if(mongoose.connection.readyState!==1)throw falla();session=await mongoose.startSession();let resultado;
  await session.withTransaction(async()=>{
   resultado=undefined;
   const anterior=await Notificacion.findOne({usuarioId,clave}).session(session).maxTimeMS(5000).lean();
   if(anterior){
    // No convertir una notificación legacy en prueba de publicación ni reemitirla.
    if(anterior.entregaVersion===undefined&&anterior.entregaEventId===undefined){resultado={estado:"LEGADO_REQUIERE_REVISION"};return;}
    if(anterior.entregaVersion!==VERSION||anterior.entregaEventId!==eventId||String(anterior.usuarioId)!==usuarioId||anterior.tipo!=="RECORDATORIO_COBRO"||anterior.payload?.prestamoId!==prestamoId)throw falla();
    const o=await Outbox.findOne({eventId,usuarioId}).session(session).maxTimeMS(5000).lean();
    if(!o||o.eventName!=="RECORDATORIO_COBRO"||o.aggregateType!=="NOTIFICACION_PERSONAL"||String(o.aggregateId)!==String(anterior._id)||!igual(o.payload,{notificacionId:String(anterior._id),...anterior.payload,mensaje:anterior.mensaje}))throw falla();
    resultado={estado:"YA_ENCOLADO",eventId};return;
   }
   const p=await Prestamo.findOne({_id:prestamoId,usuarioId,...filtro(corte)}).setOptions({promoteLongs:false}).session(session).maxTimeMS(5000).lean();
   if(!p){resultado={estado:"NO_ELEGIBLE"};return;}
   if(String(p.usuarioId)!==usuarioId||String(p._id)!==prestamoId||!Number.isSafeInteger(p.saldoMinor)||p.saldoMinor<=0||typeof p.contraparte!=="string"||!p.contraparte.trim()||p.contraparte.length>140||!(p.fechaVencimiento instanceof Date)||!Number.isFinite(+p.fechaVencimiento)||+p.fechaVencimiento>+finMananaColombia(corte))throw falla();
   const vencida=llaveDia(p.fechaVencimiento)<hoy,mensaje=p.contraparte+" te debe "+new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(p.saldoMinor)+".",n={_id:new mongoose.Types.ObjectId(),usuarioId:p.usuarioId,clave,tipo:"RECORDATORIO_COBRO",titulo:vencida?"Cobro vencido":"Cobro por vencer",mensaje,entregaVersion:VERSION,entregaEventId:eventId,payload:{prestamoId,contraparte:p.contraparte,saldoMinor:p.saldoMinor,fechaVencimiento:p.fechaVencimiento,estado:vencida?"VENCIDA":"POR_VENCER",observadoEn:corte.toISOString()}};
   await Notificacion.create([n],{session});
   await Outbox.create([{usuarioId:p.usuarioId,eventId,eventName:"RECORDATORIO_COBRO",aggregateType:"NOTIFICACION_PERSONAL",aggregateId:n._id,payload:{notificacionId:String(n._id),...n.payload,mensaje}}],{session});
   resultado={estado:"ENCOLADO",eventId};
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
  await session.endSession();session=null;if(!resultado)throw falla();return resultado;
 }catch{throw falla();}finally{if(session)try{await session.endSession();}catch{}}
}
async function ejecutar(now=new Date()){
 try{
  const corte=corteValido(now);await exigirIndices();
  const rows=await Prestamo.find(filtro(corte)).select("_id usuarioId").sort({_id:1}).limit(MAX_LOTE+1).maxTimeMS(5000).lean();
  if(!Array.isArray(rows)||rows.length>MAX_LOTE)throw falla();
  const resultado={revisados:rows.length,encolados:0,duplicados:0,legadosPendientesRevision:0,noElegibles:0};
  for(const p of rows){const r=await registrarRecordatorio(String(p.usuarioId),String(p._id),corte);if(r.estado==="ENCOLADO")resultado.encolados++;else if(r.estado==="YA_ENCOLADO")resultado.duplicados++;else if(r.estado==="LEGADO_REQUIERE_REVISION")resultado.legadosPendientesRevision++;else resultado.noElegibles++;}
  return resultado;
 }catch{throw falla();}
}
module.exports={ejecutar,registrarRecordatorio,exigirIndices,VERSION,MAX_LOTE};
