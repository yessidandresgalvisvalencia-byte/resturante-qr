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
async function registrarRecepcion(alerta,fecha,{Auditoria=require("../../intelligence/models/CerebroAuditoria")}={}){
 const e=prepararRecepcion(alerta,fecha);
 try{await Auditoria.create(e);return {estado:"REGISTRADO"};}catch(error){
 if(error?.code!==11000)throw error;
 const previo=await Auditoria.findOne({_id:e._id,empresaId:e.empresaId,sedeId:e.sedeId,tipoRegistro:e.tipoRegistro,accion:e.accion,"metadata.eventoId":e.metadata.eventoId,deletedAt:null}).select("_id").maxTimeMS(5000).lean().exec();
 if(!previo)throw Error("COLISION_O_EVENTO_NO_DISPONIBLE");
 return {estado:"YA_REGISTRADO"};
 }
}
module.exports={prepararRecepcion,registrarRecepcion};
