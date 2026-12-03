"use strict";
const mongoose=require("mongoose");
const MAX_BYTES=16*1024*1024,ID=new mongoose.Types.ObjectId("000000000000000000000000"),medidas=new WeakMap();
const falla=()=>Object.assign(Error("El historial de ajustes supera la capacidad verificable; conserva sus originales y solicita revisión"),{statusCode:422});
// BSON reconstruido de objetos deserializados, no raw BSON físico del servidor.
// Propuestas sin _id incluyen el ObjectId que añade el esquema.
function bytesEvento(e){try{return mongoose.mongo.BSON.calculateObjectSize({...e,_id:Object.hasOwn(e,"_id")?e._id:ID});}catch{throw falla();}}
function sumar(rows){if(!Array.isArray(rows))throw falla();let bytes=0;for(const e of rows){bytes+=bytesEvento(e);if(bytes>MAX_BYTES)throw falla();}return bytes;}
function prepararCadenaBson(documentos){
 const bytes=sumar(documentos),cadena=documentos.map(e=>{const {_id,...firmado}=e;return firmado;});
 // Conservar medida de _id leído sin introducirlo en el payload/hash histórico.
 medidas.set(cadena,bytes);return cadena;
}
function bytesCadena(rows){return medidas.has(rows)?medidas.get(rows):sumar(rows);}
module.exports={MAX_BYTES,bytesEvento,bytesCadena,prepararCadenaBson};
