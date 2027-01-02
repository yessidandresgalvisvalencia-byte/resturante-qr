"use strict";
function crear({servicio=require("./simulacionAporteMetaPersonal.service")}={}){return async(req,res)=>{
 res.set("Cache-Control","private, no-store, max-age=0");try{
  if(!req.personalAuth?.userId)return res.status(401).json({ok:false,error:"Sesión personal requerida"});
  const q=req.query||{};
  if(Object.keys(q).sort().join(",")!=="montoMinor,versionMeta"||typeof q.montoMinor!=="string"||!/^[1-9]\d{0,15}$/.test(q.montoMinor)||!Number.isSafeInteger(Number(q.montoMinor))||typeof q.versionMeta!=="string"||!/^[a-f0-9]{64}$/.test(q.versionMeta)||Object.keys(req.body||{}).length)return res.status(400).json({ok:false,error:"Simula con importe entero, versión y sin otros datos"});
  return res.json({ok:true,...await servicio.consultar(req.personalAuth.userId,req.params.id,{montoMinor:Number(q.montoMinor),versionMeta:q.versionMeta})});
 }catch(e){const status=[400,404,409,503].includes(e.statusCode)?e.statusCode:503;return res.status(status).json({ok:false,error:({400:"Datos de simulación inválidos",404:"Meta no encontrada para tu usuario",409:"La meta cambió o no está activa; consulta su estado",503:"No se pudo verificar la simulación; no se separó dinero"})[status]});}
};}
module.exports={crear};
