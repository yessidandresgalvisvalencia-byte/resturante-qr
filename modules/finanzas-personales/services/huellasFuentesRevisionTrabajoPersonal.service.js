"use strict";
const mongoose=require("mongoose"),crypto=require("node:crypto"),T=require("../models/TransaccionPersonal"),{canonSeleccion}=require("./seleccionRevisionTrabajoPersonal.service");
const MAX_FUENTES=5000,MAX_BYTES=16*1024*1024,interno=Symbol("huellasFuentesRevision");
const falla=(m="No se pudieron verificar las fuentes de revisión; conserva la solicitud y sus originales",statusCode=503)=>Object.assign(Error(m),{statusCode,[interno]:true});
const capacidad=()=>falla("Las fuentes de revisión superan la capacidad verificable; conserva sus originales",422);
// Lee documentos completos solo para su hash histórico; nunca devuelve campos privados.
async function leerHuellasFuentes(usuarioId,ids,session){
 if(!mongoose.isObjectIdOrHexString(usuarioId)||!session?.inTransaction?.()||!Array.isArray(ids)||ids.some(id=>!mongoose.isObjectIdOrHexString(id)))throw falla();
 if(ids.length>MAX_FUENTES)throw capacidad();
 const usuario=new mongoose.Types.ObjectId(String(usuarioId)),solicitados=ids.map(id=>String(id).toLowerCase()),permitidos=new Set(solicitados);
 if(permitidos.size!==solicitados.length)throw falla();
 if(!solicitados.length)return [];
 let cursor,error=null,bytes=0;const fuentes=[],vistos=new Set();
 try{
  cursor=T.collection.find({usuarioId:usuario,_id:{$in:solicitados.map(id=>new mongoose.Types.ObjectId(id))}},{session,raw:true});
  cursor.sort({_id:1}).hint("_id_").limit(MAX_FUENTES+1).batchSize(1).maxTimeMS(5000);
  for await(const raw of cursor){
   if(!Buffer.isBuffer(raw))throw falla();
   bytes+=raw.length;if(fuentes.length>=MAX_FUENTES||bytes>MAX_BYTES)throw capacidad();
   let doc;try{doc=mongoose.mongo.BSON.deserialize(raw);}catch{throw falla();}
   if(!(doc._id instanceof mongoose.Types.ObjectId)||!(doc.usuarioId instanceof mongoose.Types.ObjectId)||!doc.usuarioId.equals(usuario))throw falla();
   const id=String(doc._id);if(!permitidos.has(id)||vistos.has(id))throw falla();
   vistos.add(id);fuentes.push({id,hash:crypto.createHash("sha256").update(JSON.stringify(canonSeleccion(doc))).digest("hex")});
  }
  if(vistos.size!==permitidos.size)throw falla("Fuentes originales de la revisión no verificables",409);
 }catch(e){error=e?.[interno]?e:falla();}
 finally{if(cursor)try{await cursor.close();}catch{error=falla();}}
 if(error)throw error;return fuentes;
}
module.exports={MAX_FUENTES,MAX_BYTES,leerHuellasFuentes};
