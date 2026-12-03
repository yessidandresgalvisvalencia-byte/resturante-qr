"use strict";
const mongoose=require("mongoose");
const MAX_BYTES=16*1024*1024,MAX_EVENTOS=10000,ID=new mongoose.Types.ObjectId("000000000000000000000000"),medidas=new WeakMap();
const interno=Symbol("lecturaBsonCompensaciones"),errorLectura=(mensaje="No se pudo verificar el historial de ajustes; conserva sus originales",statusCode=503)=>Object.assign(Error(mensaje),{statusCode,[interno]:true});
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
async function leerCadenaBson(modelo,usuarioId,session){
 if(typeof usuarioId!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(usuarioId)||!session?.inTransaction?.())throw errorLectura("La lectura propia del historial requiere una transacción activa");
 let cursor,fallo=null,bytes=0;const cadena=[];
 try{
  cursor=modelo.collection.find({usuarioId},{session,raw:true});
  cursor.sort({secuencia:1}).hint({usuarioId:1,secuencia:1}).limit(MAX_EVENTOS+1).batchSize(1).maxTimeMS(5000);
  for await(const raw of cursor){
   if(!Buffer.isBuffer(raw))throw errorLectura();
   bytes+=raw.length;
   if(cadena.length>=MAX_EVENTOS||bytes>MAX_BYTES)throw errorLectura("El historial de ajustes supera la capacidad verificable; conserva sus originales y solicita revisión",422);
   let e;try{e=mongoose.mongo.BSON.deserialize(raw);}catch{throw errorLectura();}
   if(!Object.hasOwn(e,"_id")||e.usuarioId!==usuarioId)throw errorLectura();
   const {_id,...firmado}=e;cadena.push(firmado);
  }
 }catch(e){fallo=e?.[interno]?e:errorLectura();}
 finally{if(cursor)try{await cursor.close();}catch{fallo=errorLectura();}}
 if(fallo)throw fallo;medidas.set(cadena,bytes);return cadena;
}
module.exports={MAX_BYTES,MAX_EVENTOS,bytesEvento,bytesCadena,prepararCadenaBson,leerCadenaBson};
