"use strict";
const mongoose=require("mongoose"),E=require("../models/eventoV81.model"),H=require("../models/cabezaV81.model");
const MAX_EVENTOS=2000,MAX_BYTES=8*1024*1024,MAX_MS=5000;
const fallo=(statusCode,codigo)=>Object.assign(Error(statusCode===422?"El ledger supera la capacidad de lectura verificada; conserva sus originales":"No se pudo leer el ledger completo; conserva sus originales"),{statusCode,codigo});
function resumen(rows,max){
 if(!Array.isArray(rows)||rows.length>1)throw fallo(503,"LECTURA_LEDGER_V81_NO_VERIFICADA");
 if(!rows.length)return{cantidad:0,bytes:0};
 const x=rows[0];if(!x||!Number.isSafeInteger(x.cantidad)||x.cantidad<1||!Number.isSafeInteger(x.bytes)||x.bytes<x.cantidad)throw fallo(503,"LECTURA_LEDGER_V81_NO_VERIFICADA");
 if(x.cantidad>max||x.bytes>MAX_BYTES)throw fallo(422,"CAPACIDAD_LEDGER_V81_NO_VERIFICADA");return{cantidad:x.cantidad,bytes:x.bytes};
}
// Misma sesión/snapshot del llamador. El servidor mide BSON sin descargar documentos.
async function medir(usuarioId,session){
 const u=String(new mongoose.Types.ObjectId(usuarioId)),match={usuarioId:new mongoose.Types.ObjectId(u)};
 const medir=async(M,limite)=>{try{return await M.aggregate([{$match:match},{$limit:limite},{$group:{_id:null,cantidad:{$sum:1},bytes:{$sum:{$bsonSize:"$$ROOT"}}}}]).option({maxTimeMS:MAX_MS}).session(session);}catch{throw fallo(503,"LECTURA_LEDGER_V81_NO_VERIFICADA");}};
 const eventos=resumen(await medir(E,MAX_EVENTOS+1),MAX_EVENTOS),cabezas=resumen(await medir(H,2),2);
 if(cabezas.cantidad>1)throw fallo(409,"LECTURA_LEDGER_V81_NO_VERIFICADA");
 if(eventos.bytes+cabezas.bytes>MAX_BYTES)throw fallo(422,"CAPACIDAD_LEDGER_V81_NO_VERIFICADA");
 return{eventos,cabezas};
}
async function leer(usuarioId,session){
 const u=String(new mongoose.Types.ObjectId(usuarioId)),{eventos,cabezas}=await medir(u,session);
 let cabeza,rows;try{cabeza=await H.findOne({usuarioId:u}).maxTimeMS(MAX_MS).session(session).lean();rows=await E.find({usuarioId:u}).sort({version:1}).limit(MAX_EVENTOS+1).maxTimeMS(MAX_MS).session(session).lean();}catch{throw fallo(503,"LECTURA_LEDGER_V81_NO_VERIFICADA");}
 if(!Array.isArray(rows)||rows.length!==eventos.cantidad||Number(Boolean(cabeza))!==cabezas.cantidad)throw fallo(409,"LECTURA_LEDGER_V81_NO_VERIFICADA");
 return{cabeza,rows};
}
module.exports={leer,medir,resumen,MAX_EVENTOS,MAX_BYTES,MAX_MS};
