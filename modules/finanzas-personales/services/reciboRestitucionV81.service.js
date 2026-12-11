"use strict";
const mongoose=require("mongoose"),E=require("../models/eventoV81.model"),H=require("../models/cabezaV81.model"),Cad=require("./cadenaEventosV81.service"),{proyectarLedger,seleccionarAnulacionesRestaurables}=require("./proyeccionLedgerV81.service");
const fallo=(statusCode)=>Object.assign(new Error("Recibo de restitución V81 no verificable"),{statusCode});
function validarClave(id){if(typeof id!=="string"||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw fallo(400);return id;}
const Aud=require("../security/contextoAuditoriaRestitucionV81.service");
function publico(evento){
 if(evento?.tipo!=="RESTAURACION"||evento.confirmacion!==true||evento.montoCentavos!==0n)throw fallo(409);
 return Object.freeze({confirmado:true,modificaCaja:false,certificaEstadoActual:false,...(evento.auditoriaContexto===undefined?{}:{contextoAuditoria:Aud.resumen(evento.auditoriaContexto)}),evento:{id:evento.id,tipo:evento.tipo,montoCentavos:"0",version:evento.version,corrigeId:evento.corrigeId,anulacionHash:evento.anulacionHash,confirmacion:true,motivo:evento.motivo,fechaContable:evento.fechaContable,timestamp:evento.timestamp,hashAnterior:evento.hashAnterior,hashActual:evento.hashActual,...Aud.enlace(evento)}});
}
// Consulta solamente: no crea cabeza ni reenvía una mutación aunque falte el recibo.
async function leerVerificado(usuarioId,proyectar){
 if(typeof usuarioId!=="string"||!mongoose.isValidObjectId(usuarioId))throw fallo(401);
 usuarioId=String(new mongoose.Types.ObjectId(usuarioId));
 const session=await mongoose.startSession();
 try{return await session.withTransaction(async()=>{
  const cabeza=await H.findOne({usuarioId}).session(session).lean(),rows=await E.find({usuarioId}).sort({version:1}).session(session).lean();
  if(!cabeza&&rows.length===0)return proyectar([],null,usuarioId);
  if(!cabeza||!Number.isSafeInteger(cabeza.version)||cabeza.version<0||rows.length!==cabeza.version)throw fallo(409);
  let eventos;try{require("./formatoLedgerV81.service").exigirCabeza(cabeza);eventos=rows.map(Cad.eventoDesdeDocumentoV81);if(!Cad.verificarCadena(eventos,cabeza.hashActual))throw fallo(409);proyectarLedger(eventos,usuarioId);}catch(_){throw fallo(409);}
  return proyectar(eventos,cabeza,usuarioId);
 },{readConcern:{level:"snapshot"},readPreference:"primary"});}finally{await session.endSession();}
}
async function consultar(usuarioId,id){
 // Validar sin abrir sesión. Preserva el rechazo401 anterior para identidad inválida.
 if(typeof usuarioId!=="string"||!mongoose.isValidObjectId(usuarioId))throw fallo(401);id=validarClave(id);
 return leerVerificado(usuarioId,eventos=>{const evento=eventos.find(e=>e.id===id&&e.tipo==="RESTAURACION");if(!evento)throw fallo(404);return publico(evento);});
}
async function consultarElegibles(usuarioId){
 return leerVerificado(usuarioId,(eventos,cabeza,userId)=>{
  const elegibles=seleccionarAnulacionesRestaurables(eventos,userId);
  // No truncar silenciosamente una selección financiera ni fingir que está vacía.
  if(elegibles.length>200||elegibles.some(e=>!/^[a-zA-Z0-9_-]{1,128}$/.test(e.anulacionId)))throw fallo(422);
  return Object.freeze({integridad:cabeza?"VERIFICADA":"SIN_INICIALIZAR",estado:cabeza?"INICIALIZADO":"SIN_INICIALIZAR",cabeza:cabeza?{version:cabeza.version,hashActual:cabeza.hashActual}:null,elegibles,modificaCaja:false,autorizaRestaurar:false,observacion:"Selección observada en una instantánea; confirmar exige la anulación exacta todavía vigente."});
 });
}
function publicoCierre(evento){
 const A=require("../security/contextoAuditoriaCierreRestitucionV81.service");
 if(evento?.tipo!=="CIERRE_RESTITUCION"||evento.confirmacion!==true||evento.montoCentavos!==0n||typeof evento.motivoCierre!=="string")throw fallo(409);
 return Object.freeze({cerrada:true,noAplicada:true,confirmado:false,modificaCaja:false,certificaEstadoActual:false,contextoAuditoria:A.resumen(evento.auditoriaContexto),evento:{id:evento.id,tipo:evento.tipo,montoCentavos:"0",version:evento.version,corrigeId:evento.corrigeId,anulacionHash:evento.anulacionHash,confirmacion:true,motivo:evento.motivo,motivoCierre:evento.motivoCierre,fechaContable:evento.fechaContable,timestamp:evento.timestamp,hashAnterior:evento.hashAnterior,hashActual:evento.hashActual,...A.enlace(evento)}});
}
async function consultarCierre(usuarioId,id){
 if(typeof usuarioId!=="string"||!mongoose.isValidObjectId(usuarioId))throw fallo(401);id=validarClave(id);
 return leerVerificado(usuarioId,eventos=>{const evento=eventos.find(e=>e.id===id&&e.tipo==="CIERRE_RESTITUCION");if(!evento)throw fallo(404);return publicoCierre(evento);});
}
module.exports={consultar,consultarElegibles,publico,validarClave,publicoCierre,consultarCierre};
