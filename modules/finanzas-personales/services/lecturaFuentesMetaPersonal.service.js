"use strict";
const mongoose=require("mongoose");
const MAX_FILAS=500,MAX_BYTES=8*1024*1024;
const falla=(mensaje,statusCode=503)=>Object.assign(Error(mensaje),{statusCode});
function presupuesto(rows,u,campo){if(!Array.isArray(rows)||rows.length>MAX_FILAS)throw falla("Fuentes de metas fuera de capacidad; originales conservados",422);let bytes=0;for(const x of rows){if(!(x?._id instanceof mongoose.Types.ObjectId)||String(x[campo])!==String(u))throw falla("Ámbito de fuentes de metas no verificable");try{bytes+=mongoose.mongo.BSON.calculateObjectSize(x);}catch{throw falla("Fuente de meta no verificable");}if(bytes>MAX_BYTES)throw falla("Fuentes de metas exceden presupuesto de bytes; originales conservados",422);}return bytes;}
async function leer(modelo,u,session,tipo){
 if(!mongoose.isObjectIdOrHexString(u)||!session?.inTransaction?.()||!["ORIGINALES","RECIBOS"].includes(tipo))throw falla("Lectura propia de metas requiere snapshot activo");
 const campo=tipo==="ORIGINALES"?"userId":"usuarioId",orden=tipo==="ORIGINALES"?{_id:-1}:{secuencia:1};let cursor,fallo=null,filas=[],bytes=0;
 try{cursor=modelo.collection.find({[campo]:new mongoose.Types.ObjectId(String(u))},{session,raw:true}).sort(orden).limit(MAX_FILAS+1).batchSize(1).maxTimeMS(5000);
  for await(const raw of cursor){if(!Buffer.isBuffer(raw))throw falla("Fuente BSON de meta no verificable");bytes+=raw.length;if(filas.length>=MAX_FILAS||bytes>MAX_BYTES)throw falla("Fuentes de metas exceden capacidad de lectura; originales conservados",422);let x;try{x=mongoose.mongo.BSON.deserialize(raw);}catch{throw falla("Fuente BSON de meta no verificable");}if(!(x._id instanceof mongoose.Types.ObjectId)||String(x[campo])!==String(u))throw falla("Ámbito de fuentes de metas no verificable");filas.push(x);}
 }catch(e){fallo=[422,503].includes(e.statusCode)?e:falla("Lectura de fuentes de metas no disponible");}
 finally{if(cursor)try{await cursor.close();}catch{fallo=falla("Lectura de fuentes de metas no disponible");}}
 if(fallo)throw fallo;return filas;
}
module.exports={leer,presupuesto,MAX_FILAS,MAX_BYTES};
