"use strict";
const {ObjectId}=require("bson");
const {indiceExacto}=require("../security/auditoriaIndicesMongoV81.service");
const falla=(m,c=503)=>Object.assign(Error(m),{statusCode:c});
// Sólo proyección de contexto ya respaldada. No escribir aperturas ni historial.
// Ambas rutas del coordinador deben inyectar ESTA misma colección y transacción.
function crearBloqueo({coleccion}={}){
 if(coleccion?.collectionName!=="fin_contexto_conversacional_personal"||
  ["indexes","findOne","updateOne"].some(k=>typeof coleccion[k]!=="function"))
  throw falla("Proyección de coordinación no habilitada");
 return async function bloquear({usuarioId,sesionId}={},sesionMongo){
  if(typeof usuarioId!=="string"||! /^[a-f0-9]{24}$/.test(usuarioId)||
   typeof sesionId!=="string"||!/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(sesionId))
   throw falla("Coordinación personal inválida",400);
  if(typeof sesionMongo?.inTransaction!=="function"||sesionMongo.inTransaction()!==true)
   throw falla("Transacción activa requerida");
  // No reparar índices automáticamente. Una proyección por propietario.
  const indices=await coleccion.indexes();
  if(!indiceExacto(indices,["usuarioId"]))throw falla("Índice de coordinación no verificado");
  const propietario=new ObjectId(usuarioId);
  const actual=await coleccion.findOne({usuarioId:propietario},{
   session:sesionMongo,projection:{revisionSesiones:1,_id:0},maxTimeMS:5000
  });
  const presente=actual!==null&&Object.hasOwn(actual,"revisionSesiones");
  const revision=presente?actual.revisionSesiones:0;
  if(!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)
   throw falla("Revisión de coordinación no verificable");
  const resultado=await coleccion.updateOne({
   usuarioId:propietario,revisionSesiones:presente?revision:{$exists:false}
  },{$set:{revisionSesiones:revision+1}},{session:sesionMongo,upsert:actual===null});
  const actualizado=resultado?.matchedCount===1&&resultado.modifiedCount===1&&resultado.upsertedCount===0;
  const insertado=actual===null&&resultado?.matchedCount===0&&resultado.upsertedCount===1;
  if(resultado?.acknowledged!==true||(!actualizado&&!insertado))
   throw falla("Bloqueo persistente no confirmado");
  // No confirmar aquí ni retentar errores: la transacción exterior decide commit/abort.
 };
}
module.exports={crearBloqueo};
