"use strict";
const mongoose=require("mongoose");
const MAX_FILAS=500,MAX_BYTES=8*1024*1024,MAX_CICLO_FILAS=5000,MAX_CICLO_BYTES=16*1024*1024,medidas=new WeakMap();
const interno=Symbol("errorLecturaMeta"),falla=(mensaje,statusCode=503)=>Object.assign(Error(mensaje),{statusCode,[interno]:true});
function presupuesto(rows,u,campo){if(!Array.isArray(rows)||rows.length>MAX_FILAS)throw falla("Fuentes de metas fuera de capacidad; originales conservados",422);let bytes=0;for(const x of rows){if(!(x?._id instanceof mongoose.Types.ObjectId)||String(x[campo])!==String(u))throw falla("Ámbito de fuentes de metas no verificable");try{bytes+=mongoose.mongo.BSON.calculateObjectSize(x);}catch{throw falla("Fuente de meta no verificable");}if(bytes>MAX_BYTES)throw falla("Fuentes de metas exceden presupuesto de bytes; originales conservados",422);}return bytes;}
async function leer(modelo,u,session,tipo){
 if(!mongoose.isObjectIdOrHexString(u)||!session?.inTransaction?.()||!["ORIGINALES","RECIBOS","CICLO"].includes(tipo))throw falla("Lectura propia de metas requiere snapshot activo");
 const limite=tipo==="CICLO"?MAX_CICLO_FILAS:MAX_FILAS,presupuestoBytes=tipo==="CICLO"?MAX_CICLO_BYTES:MAX_BYTES;const campo=tipo==="ORIGINALES"?"userId":"usuarioId",orden=tipo==="ORIGINALES"?{_id:-1}:{secuencia:1};let cursor,fallo=null,filas=[],bytes=0;
 try{cursor=modelo.collection.find({[campo]:new mongoose.Types.ObjectId(String(u))},{session,raw:true}).sort(orden).limit(limite+1).batchSize(1).maxTimeMS(5000);
  for await(const raw of cursor){if(!Buffer.isBuffer(raw))throw falla("Fuente BSON de meta no verificable");bytes+=raw.length;if(filas.length>=limite||bytes>presupuestoBytes)throw falla("Fuentes de metas exceden capacidad de lectura; originales conservados",422);let x;try{x=mongoose.mongo.BSON.deserialize(raw);}catch{throw falla("Fuente BSON de meta no verificable");}if(!(x._id instanceof mongoose.Types.ObjectId)||String(x[campo])!==String(u))throw falla("Ámbito de fuentes de metas no verificable");filas.push(x);}
 }catch(e){fallo=e?.[interno]?e:falla("Lectura de fuentes de metas no disponible");}
 finally{if(cursor)try{await cursor.close();}catch{fallo=falla("Lectura de fuentes de metas no disponible");}}
 if(fallo)throw fallo;medidas.set(filas,{tipo,bytes});return filas;
}
function bytesCiclo(rows){const m=medidas.get(rows);if(m?.tipo==="CICLO")return m.bytes;if(!Array.isArray(rows)||rows.length>MAX_CICLO_FILAS)throw falla("Ciclo de metas fuera de capacidad",422);try{return rows.reduce((n,x)=>n+mongoose.mongo.BSON.calculateObjectSize(x),0);}catch{throw falla("Ciclo BSON de metas no verificable");}}
module.exports={leer,presupuesto,bytesCiclo,MAX_FILAS,MAX_BYTES,MAX_CICLO_FILAS,MAX_CICLO_BYTES};
