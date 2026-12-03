"use strict";
const mongoose=require("mongoose"),R=require("../models/reciboRevisionTrabajoPersonal.model");
const MAX_BYTES_RECIBO=1024*1024,TAM_PAGINA=20,interno=Symbol("lecturaRecibosRevisionTrabajo");
const falla=(m="No se pudo verificar el recibo de revisión; conserva la solicitud y sus originales",statusCode=503)=>Object.assign(Error(m),{statusCode,[interno]:true});
const capacidad=()=>falla("El recibo de revisión supera la capacidad verificable; conserva sus originales",422);
function validarCapacidadRecibo(r){let bytes;try{bytes=mongoose.mongo.BSON.calculateObjectSize(new R(r).toBSON());}catch{throw capacidad();}if(bytes>MAX_BYTES_RECIBO)throw capacidad();}
// Documento completo interno para verificar hash/contexto; la salida pública se proyecta aparte.
async function leerRecibos(usuarioId,{solicitudId,cursor=null,pagina=false}={},session){
 if(!mongoose.isObjectIdOrHexString(usuarioId)||!session?.inTransaction?.()||typeof pagina!=="boolean"||
  (pagina?(solicitudId!==undefined||cursor!==null&&(typeof cursor!=="string"||!/^[a-f0-9]{24}$/.test(cursor))):
   (typeof solicitudId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(solicitudId)||cursor!==null)))throw falla();
 const usuario=new mongoose.Types.ObjectId(String(usuarioId)),limite=pagina?TAM_PAGINA+1:2,umbral=cursor&&new mongoose.Types.ObjectId(cursor);
 const filtro={usuarioId:usuario,...(pagina?(umbral?{_id:{$lt:umbral}}:{}):{solicitudId})};
 let lector,error=null,bytes=0,anterior=null;const filas=[];
 try{
  lector=R.collection.find(filtro,{session,raw:true});
  lector.sort({_id:pagina?-1:1}).hint(pagina?"fp_revision_trabajo_historial_v1":"fp_revision_trabajo_solicitud_v1").limit(limite).batchSize(1).maxTimeMS(5000);
  for await(const raw of lector){
   if(!Buffer.isBuffer(raw))throw falla();
   bytes+=raw.length;if(raw.length>MAX_BYTES_RECIBO||bytes>limite*MAX_BYTES_RECIBO||filas.length>=limite)throw capacidad();
   let r;try{r=mongoose.mongo.BSON.deserialize(raw);}catch{throw falla();}
   if(!(r._id instanceof mongoose.Types.ObjectId)||!(r.usuarioId instanceof mongoose.Types.ObjectId)||!r.usuarioId.equals(usuario)||
    !pagina&&r.solicitudId!==solicitudId||umbral&&r._id.toString()>=umbral.toString()||
    anterior&&(pagina?r._id.toString()>=anterior:r._id.toString()<=anterior))throw falla();
   anterior=r._id.toString();filas.push(r);
  }
  if(!pagina&&filas.length>1)throw falla("Recibo de revisión duplicado no verificable",409);
 }catch(e){error=e?.[interno]?e:falla();}
 finally{if(lector)try{await lector.close();}catch{error=falla();}}
 if(error)throw error;return filas;
}
module.exports={MAX_BYTES_RECIBO,TAM_PAGINA,validarCapacidadRecibo,leerRecibos};
