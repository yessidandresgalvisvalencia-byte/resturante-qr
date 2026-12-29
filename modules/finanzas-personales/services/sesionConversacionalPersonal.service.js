"use strict";
const {randomUUID}=require("node:crypto");
const {indiceExacto}=require("../security/auditoriaIndicesMongoV81.service");
const falla=(m,c)=>Object.assign(Error(m),{statusCode:c});
function propietario(auth){if(auth?.verificado!==true||typeof auth.userId!=="string"||! /^[a-f0-9]{24}$/i.test(auth.userId))throw falla("Autenticación personal verificada requerida",401);return auth.userId.toLowerCase();}
function identificador(id){if(typeof id!=="string"||!/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))throw falla("Sesión conversacional inválida",400);return id;}
function crearServicio({modelo,transaccional=false}={}){
 if(!modelo||typeof modelo.create!=="function"||typeof modelo.findOne!=="function"||typeof modelo.collection?.indexes!=="function")throw falla("Almacenamiento de sesiones no habilitado",503);
 async function indices(){let xs;try{xs=await modelo.collection.indexes();}catch(e){if(transaccional)throw e;throw falla("Índice de sesiones no verificado",503);}if(!indiceExacto(xs,["usuarioId","sesionId"])||!indiceExacto(xs,["usuarioId","solicitudId"]))throw falla("Índice de sesiones no verificado",503);}
 function validar(r,u,id){const ms=r?.creadoEn instanceof Date?r.creadoEn.getTime():NaN;if(!r||String(r.usuarioId).toLowerCase()!==u||r.sesionId!==id||(r.tipo!==undefined&&r.tipo!=="APERTURA")||!Number.isFinite(ms)||ms>Date.now())throw falla("Registro de sesión no verificable",503);return Object.freeze({usuarioId:u,sesionId:id,creadoEn:new Date(ms).toISOString()});}
 async function emitir(auth,solicitudId){
  const u=propietario(auth);if(typeof solicitudId!=="string"||!/^sesion_[A-Za-z0-9_-]{8,80}$/.test(solicitudId))throw falla("Solicitud estable de sesión requerida",400);await indices();
  const recuperar=async()=>{let r;try{r=await modelo.findOne({usuarioId:u,solicitudId}).maxTimeMS(5000).lean();}catch(e){if(transaccional)throw e;throw falla("Sesión no verificable",503);}if(!r)return null;if(r.solicitudId!==solicitudId)throw falla("Solicitud de sesión no verificable",503);identificador(r.sesionId);return validar(r,u,r.sesionId);};
  const previo=await recuperar();if(previo)return previo;
  const id="cs_"+randomUUID();let r;try{r=await modelo.create({usuarioId:u,sesionId:id,solicitudId,creadoEn:new Date()});}catch(e){if(transaccional)throw e;if(e.code===11000){const ganador=await recuperar();if(ganador)return ganador;}throw falla("Sesión no confirmada",503);}if(r.solicitudId!==solicitudId)throw falla("Solicitud de sesión no verificable",503);return validar(r,u,id);
 }
 async function autorizar(auth,id){const u=propietario(auth);identificador(id);await indices();let r;try{r=await modelo.findOne({usuarioId:u,sesionId:id}).maxTimeMS(5000).lean();}catch(e){if(transaccional)throw e;throw falla("Sesión no verificable",503);}if(!r)throw falla("Sesión no disponible para esta cuenta",404);const abierta=validar(r,u,id),c=await leer({usuarioId:u,cierreDe:id});if(c){verificarCierre(c,u,id,c.solicitudId);throw falla("Sesión cerrada",409);}return abierta;}
 async function leer(f){try{return await modelo.findOne(f).maxTimeMS(5000).lean();}catch(e){if(transaccional)throw e;throw falla("Sesión no verificable",503);}}
 function verificarCierre(r,u,id,key){const ms=r?.creadoEn instanceof Date?r.creadoEn.getTime():NaN;if(!r||r.tipo!=="CIERRE"||String(r.usuarioId).toLowerCase()!==u||r.cierreDe!==id||r.solicitudId!==key||!/^cierre_[A-Za-z0-9_-]{8,80}$/.test(key)||!Number.isFinite(ms)||ms>Date.now())throw falla("Cierre no verificable",503);try{identificador(r.sesionId);}catch{throw falla("Cierre no verificable",503);}return Object.freeze({usuarioId:u,sesionId:id,cierreId:r.sesionId,cerrada:true,creadoEn:new Date(ms).toISOString()});}
 async function cerrar(auth,id,key,{confirmacion}={}){
  const u=propietario(auth);identificador(id);if(confirmacion!=="CERRAR_SESION"||typeof key!=="string"||!/^cierre_[A-Za-z0-9_-]{8,80}$/.test(key))throw falla("Confirmación y clave de cierre requeridas",400);await indices();
  let xs;try{xs=await modelo.collection.indexes();}catch(e){if(transaccional)throw e;throw falla("Índice de cierre no verificado",503);}
  if(!xs.some(x=>x.unique===true&&JSON.stringify(x.key)==='{"usuarioId":1,"cierreDe":1}'&&JSON.stringify(x.partialFilterExpression)==='{"cierreDe":{"$type":"string"}}'&&x.sparse!==true&&x.expireAfterSeconds===undefined&&(!x.collation||x.collation.locale==="simple")))throw falla("Índice de cierre no verificado",503);
  const original=await leer({usuarioId:u,sesionId:id});if(!original)throw falla("Sesión no disponible para esta cuenta",404);validar(original,u,id);
  const previo=await leer({usuarioId:u,cierreDe:id});if(previo){if(previo.solicitudId!==key)throw falla("La sesión ya tiene otro cierre",409);return verificarCierre(previo,u,id,key);}
  const usado=await leer({usuarioId:u,solicitudId:key});if(usado){if(usado.cierreDe===id)return verificarCierre(usado,u,id,key);throw falla("Clave de cierre ya usada",409);}
  const evento={usuarioId:u,sesionId:"cs_"+randomUUID(),solicitudId:key,creadoEn:new Date(),tipo:"CIERRE",cierreDe:id};
  try{return verificarCierre(await modelo.create(evento),u,id,key);}catch(e){if(transaccional)throw e;if(e.code===11000){const ganador=await leer({usuarioId:u,cierreDe:id});if(ganador&&ganador.solicitudId===key)return verificarCierre(ganador,u,id,key);throw falla("Cierre concurrente o clave ya usada",409);}throw falla("Cierre no confirmado; conserva la clave",503);}
 }
 async function consultarCierre(auth,id,key){
  const u=propietario(auth);identificador(id);
  if(typeof key!=="string"||!/^cierre_[A-Za-z0-9_-]{8,80}$/.test(key))throw falla("Solicitud original de cierre requerida",400);
  await indices();
  const original=await leer({usuarioId:u,sesionId:id});
  if(!original)throw falla("Recibo no disponible para esta cuenta",404);
  validar(original,u,id);
  const recibo=await leer({usuarioId:u,solicitudId:key});
  if(!recibo)throw falla("No hay recibo verificable; conserva la solicitud",404);
  if(recibo.cierreDe!==id)throw falla("Recibo no disponible para esta sesión",404);
  return verificarCierre(recibo,u,id,key);
 }
 return Object.freeze({emitir,autorizar,cerrar,consultarCierre});
}
module.exports={crearServicio};
