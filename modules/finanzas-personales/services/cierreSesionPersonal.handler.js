"use strict";
async function cerrar(auth,id,clave,opciones){
 const mongoose=require("mongoose");
 if(mongoose.connection.readyState!==1)throw Object.assign(Error("Dependencia no disponible"),{statusCode:503});
 const db=mongoose.connection.db;
 const transaccion=require("./gestorTransaccionSesionPersonal.service").crearGestor({iniciarSesion:()=>mongoose.startSession()});
 return require("./coordinacionSesionPersonal.service").crearCoordinador({
  transaccion,bloquear:require("./bloqueoSesionPersonal.service").crearBloqueo({coleccion:db.collection("fin_contexto_conversacional_personal")}),
  sesiones:s=>require("./repositorioSesionTransaccionalPersonal.service").crearRepositorio({coleccion:db.collection("fin_sesiones_conversacionales_personales"),sesionMongo:s})
 }).cerrar(auth,id,clave,opciones);
}
function crear({cierre=cerrar}={}){
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  const u=req.personalAuth?.userId;
  if(req.personalAuth?.verificado!==true||typeof u!=="string"||! /^[a-f0-9]{24}$/i.test(u))return res.status(401).json({ok:false,error:"Sesión personal requerida"});
  const id=req.params?.sesionId,b=req.body;
  if(typeof id!=="string"||!/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)||!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).sort().join(",")!=="confirmacion,solicitudId"||b.confirmacion!=="CERRAR_SESION"||typeof b.solicitudId!=="string"||!/^cierre_[A-Za-z0-9_-]{8,80}$/.test(b.solicitudId)||Object.keys(req.query||{}).length)
   return res.status(400).json({ok:false,error:"Confirma el cierre y conserva su solicitud original"});
  const auth=Object.freeze({userId:u.toLowerCase(),verificado:true}),clave=b.solicitudId,opciones=Object.freeze({confirmacion:b.confirmacion});
  try{return res.status(200).json({ok:true,recibo:await cierre(auth,id,clave,opciones)});}
  catch(e){const status=[404,409].includes(e?.statusCode)?e.statusCode:503;return res.status(status).json({ok:false,estado:"NO_VERIFICADO",error:"Cierre sin confirmar; consulta su recibo con la solicitud original."});}
 };
}
module.exports={crear};
