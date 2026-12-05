"use strict";
const {createHash}=require("node:crypto");
// Unkeyed checksum detects inconsistent metadata, not malicious rewriting of both data and hash.
function huellaHallazgo(e){
 const m=e.metadata;
 return createHash("sha256").update(JSON.stringify(["GRUK_HALLAZGO_V1",String(e.empresaId),String(e.sedeId),m.eventoId,m.identidad,m.cuentaId,m.periodo,m.moneda,m.control,m.version,m.codigo,m.capturadoAt])).digest("hex");
}
function verificarHuellaHallazgo(e){
 if(!e?.metadata?.huellaV1)return "SIN_HUELLA_HISTORICA";
 return e.metadata.huellaV1===huellaHallazgo(e)&&String(e._id)===e.metadata.eventoId.slice(0,24)?"HUELLA_COINCIDE":"HUELLA_INCONSISTENTE";
}
function prepararEventoHallazgo({scope,control,identidadHallazgo,capturadoAt}={}){
 const keys=["empresaId","sedeId","cuentaId"];
 if(!scope||keys.some(k=>typeof scope[k]!=="string"||! /^[a-f0-9]{24}$/i.test(scope[k]))||scope.moneda!=="COP"||typeof scope.periodo!=="string"||!scope.periodo||scope.periodo.length>100)throw Error("SCOPE_INVALIDO");
 if(control?.estado!=="HALLAZGO"||!/^AF-C\d{3}$/.test(control.control)||typeof control.version!=="string"||typeof control.codigo!=="string"||typeof identidadHallazgo!=="string"||!identidadHallazgo||identidadHallazgo.length>256)throw Error("HALLAZGO_INVALIDO");
 const fecha=new Date(capturadoAt);
 if(typeof capturadoAt!=="string"||!Number.isFinite(+fecha))throw Error("FECHA_INVALIDA");
 const identidad=createHash("sha256").update(JSON.stringify([...keys.map(k=>scope[k]),scope.moneda,scope.periodo,control.control,control.version,identidadHallazgo])).digest("hex");
 const eventoId=createHash("sha256").update(JSON.stringify([identidad,fecha.toISOString(),control.codigo])).digest("hex");
 const evento={empresaId:scope.empresaId,sedeId:scope.sedeId,tipoRegistro:"AUDITORIA_FINANCIERA",accion:"HALLAZGO_DETECTADO",metadata:{eventoId,identidad,cuentaId:scope.cuentaId,periodo:scope.periodo,moneda:scope.moneda,control:control.control,version:control.version,codigo:control.codigo,capturadoAt:fecha.toISOString()}};
 evento.metadata.huellaV1=huellaHallazgo(evento);
 return evento;
}
// Deterministic Mongo _id uses the existing unique primary index; no new collection or index.
async function registrarHallazgo(datos,{Auditoria=require("../../intelligence/models/CerebroAuditoria"),session=null}={}){
 const evento=prepararEventoHallazgo(datos);
 const _id=evento.metadata.eventoId.slice(0,24);
 if(session){
  if(!session.inTransaction())throw Error("TRANSACCION_REQUERIDA");
  const filtro={_id,empresaId:evento.empresaId,sedeId:evento.sedeId,tipoRegistro:evento.tipoRegistro,"metadata.eventoId":evento.metadata.eventoId,deletedAt:null};
  const previo=await Auditoria.findOne(filtro).select("_id").session(session).lean().exec();
  if(previo)return {estado:"YA_REGISTRADO",eventoId:evento.metadata.eventoId};
  await Auditoria.create([{...evento,_id}],{session});
  return {estado:"REGISTRADO",eventoId:evento.metadata.eventoId};
 }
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
async function recuperarObservaciones({empresaId,sedeId,cuentaId,despuesId,limite=100}={}, {Auditoria=require("../../intelligence/models/CerebroAuditoria")}={}){
 const valido=v=>typeof v==="string"&&/^[a-f0-9]{24}$/i.test(v);
 if(![empresaId,sedeId,cuentaId].every(valido)||(despuesId!==undefined&&!valido(despuesId))||!Number.isInteger(limite)||limite<1||limite>500)throw Error("CONSULTA_INVALIDA");
 const filtro={empresaId,sedeId,tipoRegistro:"AUDITORIA_FINANCIERA",accion:"HALLAZGO_DETECTADO","metadata.cuentaId":cuentaId,deletedAt:null,...(despuesId?{_id:{$gt:despuesId}}:{})};
 const filas=await Auditoria.find(filtro).select("_id empresaId sedeId metadata").sort({_id:1}).limit(limite+1).maxTimeMS(5000).lean().exec();
 const pagina=filas.slice(0,limite);
 const registros=[],integridad={coinciden:0,inconsistentes:0,sinHuella:0};
 for(const fila of pagina){
  let estado;
  try{estado=verificarHuellaHallazgo(fila);}catch{estado="HUELLA_INCONSISTENTE";}
  if(estado==="HUELLA_INCONSISTENTE"){integridad.inconsistentes++;continue;}
  if(estado==="SIN_HUELLA_HISTORICA")integridad.sinHuella++;else integridad.coinciden++;
  registros.push({...fila,integridad:estado});
 }
 return {registros,integridad,continuacion:filas.length>limite?String(pagina[pagina.length-1]._id):null,alcance:"OBSERVACIONES_HISTORICAS_NO_ESTADO_DE_RESOLUCION"};
}
module.exports={prepararEventoHallazgo,registrarHallazgo,recuperarObservaciones,verificarHuellaHallazgo};
