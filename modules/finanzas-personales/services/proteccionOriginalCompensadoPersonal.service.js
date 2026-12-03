"use strict";
const mongoose=require("mongoose");
const Cursor=require("../models/CursorCompensacionPersonal");
const Evento=require("../models/EventoCompensatorioPersonal");
const GENESIS="0".repeat(64);
async function serializarEscrituraFuente(usuarioId,session){
 if(!mongoose.isObjectIdOrHexString(usuarioId)||typeof session?.inTransaction!=="function"||session.inTransaction()!==true)
  throw new TypeError("Usuario y transacción activa obligatorios");
 const dueno=String(usuarioId);
 // No crear otro control para una representación ambigua ni migrar cursores antiguos.
 if(dueno!==dueno.toLowerCase())throw Object.assign(new Error("Identidad de control no canónica; conserva originales y solicita revisión"),{statusCode:409});
 // Revisión mutable, separada de secuencia/hash financieros. Fuerza conflicto de escritura
 // entre metadatos heredados y compensaciones, incluso si no cambia el saldo de la cuenta.
 const cursor=await Cursor.findOneAndUpdate({_id:dueno,$or:[
  {revisionCompatibilidad:{$exists:false}},{revisionCompatibilidad:{$gte:0,$lt:Number.MAX_SAFE_INTEGER}}
 ]},{$inc:{revisionCompatibilidad:1},$setOnInsert:{secuencia:0,hashActual:GENESIS}},
 {session,upsert:true,returnDocument:"after"});
 if(!cursor||cursor._id!==dueno||!Number.isSafeInteger(cursor.revisionCompatibilidad)||cursor.revisionCompatibilidad<1||!Number.isSafeInteger(cursor.secuencia)||cursor.secuencia<0||typeof cursor.hashActual!=="string"||!/^[a-f0-9]{64}$/.test(cursor.hashActual)||cursor.secuencia===0&&cursor.hashActual!==GENESIS||cursor.secuencia>0&&cursor.hashActual===GENESIS)
  throw Object.assign(new Error("Control de escritura incompatible; requiere revisión"),{statusCode:409});
}
async function exigirOriginalSinCompensaciones(usuarioId,movimientoId,session){
 if(!mongoose.isObjectIdOrHexString(usuarioId)||!mongoose.isObjectIdOrHexString(movimientoId))throw new TypeError("Usuario o movimiento inválidos");
 const dueno=String(usuarioId),movimiento=String(movimientoId);
 if(movimiento!==movimiento.toLowerCase())throw Object.assign(new Error("Referencia de movimiento no canónica; conserva el original y solicita revisión"),{statusCode:409});
 await serializarEscrituraFuente(dueno,session);
 const existe=await Evento.exists({usuarioId:dueno,movimientoId:movimiento}).session(session);
 if(existe)throw Object.assign(new Error("Movimiento con compensaciones: modificación heredada bloqueada"),{statusCode:409});
}
module.exports={serializarEscrituraFuente,exigirOriginalSinCompensaciones};
