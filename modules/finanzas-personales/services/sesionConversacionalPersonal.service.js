"use strict";
const {randomUUID}=require("node:crypto");
const {indiceExacto}=require("../security/auditoriaIndicesMongoV81.service");
const falla=(m,c)=>Object.assign(Error(m),{statusCode:c});
function propietario(auth){if(auth?.verificado!==true||typeof auth.userId!=="string"||! /^[a-f0-9]{24}$/i.test(auth.userId))throw falla("Autenticación personal verificada requerida",401);return auth.userId.toLowerCase();}
function identificador(id){if(typeof id!=="string"||!/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))throw falla("Sesión conversacional inválida",400);return id;}
function crearServicio({modelo}={}){
 if(!modelo||typeof modelo.create!=="function"||typeof modelo.findOne!=="function"||typeof modelo.collection?.indexes!=="function")throw falla("Almacenamiento de sesiones no habilitado",503);
 async function indices(){try{const xs=await modelo.collection.indexes();if(!indiceExacto(xs,["usuarioId","sesionId"])||!indiceExacto(xs,["usuarioId","solicitudId"]))throw Error("índice");}catch{throw falla("Índice de sesiones no verificado",503);}}
 function validar(r,u,id){const ms=r?.creadoEn instanceof Date?r.creadoEn.getTime():NaN;if(!r||String(r.usuarioId).toLowerCase()!==u||r.sesionId!==id||!Number.isFinite(ms)||ms>Date.now())throw falla("Registro de sesión no verificable",503);return Object.freeze({usuarioId:u,sesionId:id,creadoEn:new Date(ms).toISOString()});}
 async function emitir(auth,solicitudId){
  const u=propietario(auth);if(typeof solicitudId!=="string"||!/^sesion_[A-Za-z0-9_-]{8,80}$/.test(solicitudId))throw falla("Solicitud estable de sesión requerida",400);await indices();
  const recuperar=async()=>{let r;try{r=await modelo.findOne({usuarioId:u,solicitudId}).maxTimeMS(5000).lean();}catch{throw falla("Sesión no verificable",503);}if(!r)return null;if(r.solicitudId!==solicitudId)throw falla("Solicitud de sesión no verificable",503);identificador(r.sesionId);return validar(r,u,r.sesionId);};
  const previo=await recuperar();if(previo)return previo;
  const id="cs_"+randomUUID();let r;try{r=await modelo.create({usuarioId:u,sesionId:id,solicitudId,creadoEn:new Date()});}catch(e){if(e.code===11000){const ganador=await recuperar();if(ganador)return ganador;}throw falla("Sesión no confirmada",503);}if(r.solicitudId!==solicitudId)throw falla("Solicitud de sesión no verificable",503);return validar(r,u,id);
 }
 async function autorizar(auth,id){const u=propietario(auth);identificador(id);await indices();let r;try{r=await modelo.findOne({usuarioId:u,sesionId:id}).maxTimeMS(5000).lean();}catch{throw falla("Sesión no verificable",503);}if(!r)throw falla("Sesión no disponible para esta cuenta",404);return validar(r,u,id);}
 return Object.freeze({emitir,autorizar});
}
module.exports={crearServicio};
