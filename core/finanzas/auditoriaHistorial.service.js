"use strict";
const {createHash}=require("node:crypto");
function prepararEventoHallazgo({scope,control,identidadHallazgo,capturadoAt}={}){
 const keys=["empresaId","sedeId","cuentaId"];
 if(!scope||keys.some(k=>typeof scope[k]!=="string"||! /^[a-f0-9]{24}$/i.test(scope[k]))||scope.moneda!=="COP"||typeof scope.periodo!=="string"||!scope.periodo||scope.periodo.length>100)throw Error("SCOPE_INVALIDO");
 if(control?.estado!=="HALLAZGO"||!/^AF-C\d{3}$/.test(control.control)||typeof control.version!=="string"||typeof control.codigo!=="string"||typeof identidadHallazgo!=="string"||!identidadHallazgo||identidadHallazgo.length>256)throw Error("HALLAZGO_INVALIDO");
 const fecha=new Date(capturadoAt);
 if(typeof capturadoAt!=="string"||!Number.isFinite(+fecha))throw Error("FECHA_INVALIDA");
 const identidad=createHash("sha256").update(JSON.stringify([...keys.map(k=>scope[k]),scope.moneda,scope.periodo,control.control,control.version,identidadHallazgo])).digest("hex");
 const eventoId=createHash("sha256").update(JSON.stringify([identidad,fecha.toISOString(),control.codigo])).digest("hex");
 return {empresaId:scope.empresaId,sedeId:scope.sedeId,tipoRegistro:"AUDITORIA_FINANCIERA",accion:"HALLAZGO_DETECTADO",metadata:{eventoId,identidad,cuentaId:scope.cuentaId,periodo:scope.periodo,moneda:scope.moneda,control:control.control,version:control.version,codigo:control.codigo,capturadoAt:fecha.toISOString()}};
}
// Deterministic Mongo _id uses the existing unique primary index; no new collection or index.
async function registrarHallazgo(datos,{Auditoria=require("../../intelligence/models/CerebroAuditoria")}={}){
 const evento=prepararEventoHallazgo(datos);
 const _id=evento.metadata.eventoId.slice(0,24);
 try{
  await Auditoria.create({...evento,_id});
  return {estado:"REGISTRADO",eventoId:evento.metadata.eventoId};
 }catch(e){
  if(e?.code!==11000)throw e;
  const previo=await Auditoria.findOne({_id,empresaId:evento.empresaId,sedeId:evento.sedeId,tipoRegistro:evento.tipoRegistro,"metadata.eventoId":evento.metadata.eventoId,deletedAt:null}).select("_id").lean().exec();
  if(!previo)throw Error("COLISION_O_EVENTO_NO_DISPONIBLE");
  return {estado:"YA_REGISTRADO",eventoId:evento.metadata.eventoId};
 }
}
module.exports={prepararEventoHallazgo,registrarHallazgo};
