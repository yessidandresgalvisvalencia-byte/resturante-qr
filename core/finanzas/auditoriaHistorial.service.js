"use strict";
const {createHash,createHmac,timingSafeEqual}=require("node:crypto");
// Dedicated key, never persisted. Optional until explicitly configured in staging.
function claveAutenticidad(){
 const valor=process.env.GRUK_AUDITORIA_HMAC_KEY;
 if(valor===undefined)return null;
 if(!/^[a-f0-9]{64}$/i.test(valor))throw Error("CLAVE_AUDITORIA_INVALIDA");
 return Buffer.from(valor,"hex");
}
// Keyring is deployment configuration, never stored in MongoDB. V1 remains readable.
function anilloClaves(){
 const raw=process.env.GRUK_AUDITORIA_HMAC_KEYRING;
 if(raw===undefined)return null;
 const parsed=JSON.parse(raw);
 if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||Object.keys(parsed).length>16)throw Error("ANILLO_INVALIDO");
 const mapa=new Map();
 for(const [id,valor] of Object.entries(parsed)){
  if(!/^[A-Za-z0-9_-]{1,40}$/.test(id)||typeof valor!=="string"||! /^[a-f0-9]{64}$/i.test(valor))throw Error("ANILLO_INVALIDO");
  mapa.set(id,Buffer.from(valor,"hex"));
 }
 const activa=process.env.GRUK_AUDITORIA_HMAC_ACTIVE_ID;
 if(!mapa.has(activa))throw Error("CLAVE_ACTIVA_INVALIDA");
 return {mapa,activa};
}
function firmaHallazgo(e,clave,id=null){
 return createHmac("sha256",clave).update(JSON.stringify(id===null?["GRUK_HALLAZGO_HMAC_V1",huellaHallazgo(e)]:["GRUK_HALLAZGO_HMAC_V2",id,huellaHallazgo(e)])).digest("hex");
}
function verificarAutenticidadHallazgo(e){
 const m=e?.metadata;
 const v2=m?.firmaHmacV2!==undefined||m?.claveHmacId!==undefined;
 const firma=v2?m.firmaHmacV2:m?.firmaHmacV1;
 if(!firma)return v2?"FIRMA_INVALIDA":"SIN_FIRMA";
 if(typeof firma!=="string"||! /^[a-f0-9]{64}$/.test(firma))return "FIRMA_INVALIDA";
 const id=v2?m.claveHmacId:null;
 if(v2&&(typeof id!=="string"||! /^[A-Za-z0-9_-]{1,40}$/.test(id)))return "FIRMA_INVALIDA";
 const clave=v2?anilloClaves()?.mapa.get(id):claveAutenticidad();
 if(!clave)return "CLAVE_NO_DISPONIBLE";
 return timingSafeEqual(Buffer.from(firma,"hex"),Buffer.from(firmaHallazgo(e,clave,id),"hex"))?"FIRMA_VALIDA":"FIRMA_INVALIDA";
}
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
 const anillo=anilloClaves();
 if(anillo){
  evento.metadata.claveHmacId=anillo.activa;
  evento.metadata.firmaHmacV2=firmaHallazgo(evento,anillo.mapa.get(anillo.activa),anillo.activa);
 }else{
  const clave=claveAutenticidad();
  if(clave)evento.metadata.firmaHmacV1=firmaHallazgo(evento,clave);
 }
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
  if(process.env.GRUK_AUDITORIA_CADENA==="true"){
   const {anexarHallazgoCadena}=require("./auditoriaCadena.service");
   await anexarHallazgoCadena({...evento,_id},{session,Auditoria,Empresa:Auditoria.db.model("Empresa")});
  }else await Auditoria.create([{...evento,_id}],{session});
  return {estado:"REGISTRADO",eventoId:evento.metadata.eventoId};
 }
 if(process.env.GRUK_AUDITORIA_CADENA==="true")throw Error("CADENA_TRANSACCION_REQUERIDA");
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
 const autenticidad={validas:0,invalidas:0,sinFirma:0,claveNoDisponible:0};
 for(const fila of pagina){
  let estado;
  try{estado=verificarHuellaHallazgo(fila);}catch{estado="HUELLA_INCONSISTENTE";}
  if(estado==="HUELLA_INCONSISTENTE"){integridad.inconsistentes++;continue;}
  if(estado==="SIN_HUELLA_HISTORICA")integridad.sinHuella++;else integridad.coinciden++;
  let firma;
  try{firma=verificarAutenticidadHallazgo(fila);}catch{firma="CLAVE_NO_DISPONIBLE";}
  if(firma==="FIRMA_INVALIDA"){autenticidad.invalidas++;continue;}
  if(firma==="FIRMA_VALIDA")autenticidad.validas++;
  else if(firma==="SIN_FIRMA")autenticidad.sinFirma++;
  else autenticidad.claveNoDisponible++;
  registros.push({...fila,integridad:estado,autenticidad:firma});
 }
 return {registros,integridad,autenticidad,continuacion:filas.length>limite?String(pagina[pagina.length-1]._id):null,alcance:"OBSERVACIONES_HISTORICAS_NO_ESTADO_DE_RESOLUCION"};
}
module.exports={prepararEventoHallazgo,registrarHallazgo,recuperarObservaciones,verificarHuellaHallazgo,verificarAutenticidadHallazgo};
