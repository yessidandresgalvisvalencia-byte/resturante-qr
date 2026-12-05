"use strict";
const {createHash}=require("node:crypto");
function prepararRecepcion(alerta,fecha){
 const hex=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
 if(!alerta||!["empresaId","sedeId","cuentaId"].every(k=>hex(alerta[k]))||!/^AF-C0(?:0[1-9]|1[0-9]|20)$/.test(alerta.control)||!["HALLAZGO_FINANCIERO","ERROR_TECNICO","EVIDENCIA_PENDIENTE"].includes(alerta.tipo)||typeof alerta.codigo!=="string"||!alerta.codigo||alerta.codigo.length>256||!(fecha instanceof Date)||!Number.isFinite(+fecha))throw Error("RECEPCION_INVALIDA");
 const clave=createHash("sha256").update(JSON.stringify([alerta.empresaId,alerta.sedeId,alerta.cuentaId,alerta.control,alerta.tipo,alerta.codigo])).digest("hex");
 if(clave!==alerta.clave)throw Error("CLAVE_INCONSISTENTE");
 const confirmadoAt=fecha.toISOString(),eventoId=createHash("sha256").update(JSON.stringify(["ALERTA_CONFIRMADA",clave,confirmadoAt])).digest("hex");
 return {_id:eventoId.slice(0,24),empresaId:alerta.empresaId,sedeId:alerta.sedeId,tipoRegistro:"AUDITORIA_FINANCIERA",accion:"ALERTA_CONFIRMADA",metadata:{eventoId,clave,cuentaId:alerta.cuentaId,control:alerta.control,tipo:alerta.tipo,codigo:alerta.codigo,confirmadoAt,alcance:"CONFIRMACION_DE_UN_CLIENTE_NO_LECTURA_HUMANA"}};
}
async function registrarRecepcion(alerta,fecha,{Auditoria=require("../../intelligence/models/CerebroAuditoria"),session=null}={}){
 const e=prepararRecepcion(alerta,fecha);
 if(session){
 if(!session.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 const previo=await Auditoria.findOne({_id:e._id,empresaId:e.empresaId,sedeId:e.sedeId,tipoRegistro:e.tipoRegistro,accion:e.accion,"metadata.eventoId":e.metadata.eventoId,deletedAt:null}).select("_id").session(session).maxTimeMS(5000).lean().exec();
 if(previo)return {estado:"YA_REGISTRADO"};
 await Auditoria.create([e],{session});return {estado:"REGISTRADO"};
 }
 try{await Auditoria.create(e);return {estado:"REGISTRADO"};}catch(error){
 if(error?.code!==11000)throw error;
 const previo=await Auditoria.findOne({_id:e._id,empresaId:e.empresaId,sedeId:e.sedeId,tipoRegistro:e.tipoRegistro,accion:e.accion,"metadata.eventoId":e.metadata.eventoId,deletedAt:null}).select("_id").maxTimeMS(5000).lean().exec();
 if(!previo)throw Error("COLISION_O_EVENTO_NO_DISPONIBLE");
 return {estado:"YA_REGISTRADO"};
 }
}
async function recuperarRecepciones(alertas,fecha,{Auditoria=require("../../intelligence/models/CerebroAuditoria")}={}){
 if(!Array.isArray(alertas)||alertas.length>2000||!(fecha instanceof Date)||!Number.isFinite(+fecha))throw Error("CONSULTA_INVALIDA");
 const grupos=new Map(),confirmadas=new Set();
 for(const a of alertas){prepararRecepcion(a,fecha);const k=JSON.stringify([a.empresaId,a.sedeId,a.cuentaId]);if(!grupos.has(k))grupos.set(k,new Set());grupos.get(k).add(a.clave);}
 const desde=new Date(+fecha-86400000).toISOString();
 for(const [k,claves] of grupos){
 const [empresaId,sedeId,cuentaId]=JSON.parse(k);
 const filas=await Auditoria.distinct("metadata.clave",{empresaId,sedeId,tipoRegistro:"AUDITORIA_FINANCIERA",accion:"ALERTA_CONFIRMADA",deletedAt:null,"metadata.cuentaId":cuentaId,"metadata.clave":{$in:[...claves]},"metadata.confirmadoAt":{$gt:desde,$lte:fecha.toISOString()}}).maxTimeMS(5000).exec();
 for(const clave of filas)if(claves.has(clave))confirmadas.add(clave);
 }
 return [...confirmadas];
}
module.exports={prepararRecepcion,registrarRecepcion,recuperarRecepciones};
