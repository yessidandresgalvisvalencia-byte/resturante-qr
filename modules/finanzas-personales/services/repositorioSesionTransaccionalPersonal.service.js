"use strict";
const {ObjectId}=require("bson");
const {crearServicio}=require("./sesionConversacionalPersonal.service");
const falla=()=>Object.assign(Error("Repositorio transaccional de sesiones no habilitado"),{statusCode:503});
// Interno: jamás tomar coleccion/sesionMongo/opciones de un cuerpo HTTP.
function crearRepositorio({coleccion,sesionMongo}={}){
 const activa=()=>{if(typeof sesionMongo?.inTransaction!=="function"||sesionMongo.inTransaction()!==true)throw falla();};
 activa();
 if(coleccion?.collectionName!=="fin_sesiones_conversacionales_personales"||
  ["indexes","findOne","insertOne"].some(k=>typeof coleccion[k]!=="function"))throw falla();
 const modelo={
  collection:{indexes:()=>{activa();return coleccion.indexes();}},
  findOne:f=>({maxTimeMS:ms=>({lean:()=>{activa();return coleccion.findOne(
   {...f,usuarioId:new ObjectId(f.usuarioId)},{session:sesionMongo,maxTimeMS:ms}
  );}})}),
  create:async evento=>{
   activa();
   const documento={...evento,usuarioId:new ObjectId(evento.usuarioId)};
   const r=await coleccion.insertOne(documento,{session:sesionMongo});
   if(r?.acknowledged!==true)throw falla();
   return documento;
  }
 };
 // En una transacción abortada NO consultar ganador tras duplicate/conflicto.
 // Conservar código y etiquetas para el gestor exterior; éste decide abort/retry.
 const servicio=crearServicio({modelo,transaccional:true});
 return Object.freeze({autorizar:servicio.autorizar,cerrar:servicio.cerrar,consultarCierre:servicio.consultarCierre});
}
module.exports={crearRepositorio};
