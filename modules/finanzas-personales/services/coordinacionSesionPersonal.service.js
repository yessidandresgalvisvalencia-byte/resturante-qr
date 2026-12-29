"use strict";
const falla=(m,c)=>Object.assign(Error(m),{statusCode:c});
// Dependencias de persistencia obligatorias: nunca usar mutex de proceso como autoridad.
function crearCoordinador({transaccion,bloquear,sesiones}={}){
 if([transaccion,bloquear,sesiones].some(x=>typeof x!=="function"))throw falla("Coordinación transaccional no habilitada",503);
 async function ejecutar(auth,id,fn){
  const verificado=auth?.verificado,userId=auth?.userId;
  if(verificado!==true||typeof userId!=="string"||! /^[a-f0-9]{24}$/i.test(userId))throw falla("Autenticación personal requerida",401);
  if(typeof id!=="string"||!/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))throw falla("Sesión conversacional inválida",400);
  const usuarioId=userId.toLowerCase(),authFija=Object.freeze({userId:usuarioId,verificado:true});
  return transaccion(async sesionMongo=>{
   if(typeof sesionMongo?.inTransaction!=="function"||sesionMongo.inTransaction()!==true)throw falla("Transacción activa requerida",503);
   // Ambas operaciones deben escribir el mismo guard persistente dentro de esta transacción.
   await bloquear(Object.freeze({usuarioId,sesionId:id}),sesionMongo);
   const servicio=sesiones(sesionMongo);
   if(typeof servicio?.autorizar!=="function"||typeof servicio?.cerrar!=="function")throw falla("Repositorio transaccional no habilitado",503);
   return fn(servicio,sesionMongo,authFija);
  });
 }
 return Object.freeze({
  usar(auth,id,accion){if(typeof accion!=="function")return Promise.reject(falla("Acción transaccional requerida",400));return ejecutar(auth,id,async(servicio,sesionMongo,authFija)=>{const permiso=await servicio.autorizar(authFija,id);if(permiso?.usuarioId!==authFija.userId||permiso?.sesionId!==id)throw falla("Autorización transaccional no verificable",503);return accion(Object.freeze({sesionMongo,permiso:Object.freeze({...permiso})}));});},
  cerrar(auth,id,key,opciones){const confirmacion=opciones?.confirmacion;return ejecutar(auth,id,(servicio,sesionMongo,authFija)=>servicio.cerrar(authFija,id,key,Object.freeze({confirmacion})));}
 });
}
module.exports={crearCoordinador};
