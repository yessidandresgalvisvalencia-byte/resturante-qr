"use strict";
const mongoose=require("mongoose"),E=require("../models/eventoV81.model"),H=require("../models/cabezaV81.model"),Cad=require("./cadenaEventosV81.service"),{proyectarLedger}=require("./proyeccionLedgerV81.service");
const fallo=(statusCode)=>Object.assign(new Error("Recibo de restitución V81 no verificable"),{statusCode});
function validarClave(id){if(typeof id!=="string"||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw fallo(400);return id;}
function publico(evento){
 if(evento?.tipo!=="RESTAURACION"||evento.confirmacion!==true||evento.montoCentavos!==0n)throw fallo(409);
 return Object.freeze({confirmado:true,modificaCaja:false,certificaEstadoActual:false,evento:{id:evento.id,tipo:evento.tipo,montoCentavos:"0",version:evento.version,corrigeId:evento.corrigeId,anulacionHash:evento.anulacionHash,confirmacion:true,motivo:evento.motivo,fechaContable:evento.fechaContable,timestamp:evento.timestamp,hashAnterior:evento.hashAnterior,hashActual:evento.hashActual}});
}
// Consulta solamente: no crea cabeza ni reenvía una mutación aunque falte el recibo.
async function consultar(usuarioId,id){
 if(typeof usuarioId!=="string"||!mongoose.isValidObjectId(usuarioId))throw fallo(401);
 usuarioId=String(new mongoose.Types.ObjectId(usuarioId));id=validarClave(id);
 const session=await mongoose.startSession();
 try{return await session.withTransaction(async()=>{
  const cabeza=await H.findOne({usuarioId}).session(session).lean(),rows=await E.find({usuarioId}).sort({version:1}).session(session).lean();
  if(!cabeza&&rows.length===0)throw fallo(404);
  if(!cabeza||!Number.isSafeInteger(cabeza.version)||cabeza.version<0||rows.length!==cabeza.version)throw fallo(409);
  let eventos;try{eventos=rows.map(Cad.eventoDesdeDocumentoV81);if(!Cad.verificarCadena(eventos,cabeza.hashActual))throw fallo(409);proyectarLedger(eventos,usuarioId);}catch(_){throw fallo(409);}
  const evento=eventos.find(e=>e.id===id&&e.tipo==="RESTAURACION");if(!evento)throw fallo(404);
  return publico(evento);
 },{readConcern:{level:"snapshot"},readPreference:"primary"});}finally{await session.endSession();}
}
module.exports={consultar,publico,validarClave};
