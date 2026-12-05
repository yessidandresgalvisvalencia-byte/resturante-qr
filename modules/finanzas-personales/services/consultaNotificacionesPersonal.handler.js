"use strict";
function crearHandler({leer=usuarioId=>require("./consultaNotificacionesPersonal.service").listar(usuarioId)}={}){
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  const u=req.personalAuth?.userId;if(!u)return res.status(401).json({ok:false,codigo:"SESION_PERSONAL_REQUERIDA",error:"Sesión personal requerida"});
  try{return res.json({ok:true,...await leer(u)});}catch{return res.status(503).json({ok:false,codigo:"NOTIFICACIONES_NO_VERIFICABLES",error:"No fue posible verificar los recordatorios. Vuelve a consultar."});}
 };
}
module.exports={crearHandler};
