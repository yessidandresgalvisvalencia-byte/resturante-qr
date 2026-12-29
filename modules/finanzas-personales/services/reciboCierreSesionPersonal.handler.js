"use strict";
async function consultar(auth,id,clave){
 const mongoose=require("mongoose");
 if(mongoose.connection.readyState!==1)throw Object.assign(Error("Dependencia no disponible"),{statusCode:503});
 const transaccion=require("./gestorTransaccionSesionPersonal.service").crearGestor({iniciarSesion:()=>mongoose.startSession()});
 return transaccion(s=>require("./repositorioSesionTransaccionalPersonal.service").crearRepositorio({
  coleccion:mongoose.connection.db.collection("fin_sesiones_conversacionales_personales"),sesionMongo:s
 }).consultarCierre(auth,id,clave));
}
function crear({consulta=consultar}={}){
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  const u=req.personalAuth?.userId;
  if(req.personalAuth?.verificado!==true||typeof u!=="string"||! /^[a-f0-9]{24}$/i.test(u))return res.status(401).json({ok:false,error:"Sesión personal requerida"});
  const id=req.params?.sesionId,clave=req.params?.clave;
  if(typeof id!=="string"||!/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)||
   typeof clave!=="string"||!/^cierre_[A-Za-z0-9_-]{8,80}$/.test(clave)||
   Object.keys(req.query||{}).length||req.body!==undefined&&(req.body===null||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).length))
   return res.status(400).json({ok:false,error:"Consulta de recibo inválida"});
  const auth=Object.freeze({userId:u.toLowerCase(),verificado:true});
  try{return res.status(200).json({ok:true,recibo:await consulta(auth,id,clave)});}
  catch(e){
   const status=[400,401,404].includes(e?.statusCode)?e.statusCode:503;
   return res.status(status).json({ok:false,estado:"NO_VERIFICADO",error:status===404?"No hay recibo verificable para esta solicitud; conserva la clave original.":"No fue posible verificar el recibo; conserva la clave original."});
  }
 };
}
module.exports={crear};
