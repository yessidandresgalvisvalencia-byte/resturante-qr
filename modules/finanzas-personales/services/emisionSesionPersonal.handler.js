"use strict";
async function emitir(auth,solicitudId){
 const mongoose=require("mongoose");
 if(mongoose.connection.readyState!==1)throw Object.assign(Error("Dependencia no disponible"),{statusCode:503});
 return require("./sesionConversacionalPersonal.service").crearServicio({modelo:require("../models/sesionConversacionalPersonal.model")}).emitir(auth,solicitudId);
}
function crear({emision=emitir}={}){
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  const u=req.personalAuth?.userId;
  if(req.personalAuth?.verificado!==true||typeof u!=="string"||! /^[a-f0-9]{24}$/i.test(u))return res.status(401).json({ok:false,error:"Sesión personal requerida"});
  const b=req.body;
  if(!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).length!==1||!Object.hasOwn(b,"solicitudId")||typeof b.solicitudId!=="string"||!/^sesion_[A-Za-z0-9_-]{8,80}$/.test(b.solicitudId)||Object.keys(req.query||{}).length)
   return res.status(400).json({ok:false,error:"Conserva una solicitud original de sesión válida"});
  const auth=Object.freeze({userId:u.toLowerCase(),verificado:true}),solicitudId=b.solicitudId;
  try{
   const sesion=await emision(auth,solicitudId);
   return res.status(200).json({ok:true,sesion});
  }catch(_){return res.status(503).json({ok:false,estado:"NO_VERIFICADO",error:"Sesión sin confirmar; conserva la solicitud original."});}
 };
}
module.exports={crear};
