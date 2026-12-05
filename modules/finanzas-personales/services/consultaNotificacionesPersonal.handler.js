"use strict";
function crearHandler({leer=(usuarioId,opciones)=>require("./consultaNotificacionesPersonal.service").listar(usuarioId,opciones)}={}){
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  const u=req.personalAuth?.userId;if(!u)return res.status(401).json({ok:false,codigo:"SESION_PERSONAL_REQUERIDA",error:"Sesión personal requerida"});
  const antes=req.query?.antes??"";if(typeof antes!=="string"||antes!==""&&!/^[a-f0-9]{24}$/.test(antes))return res.status(400).json({ok:false,codigo:"CURSOR_AVISOS_INVALIDO",error:"Referencia de avisos inválida"});
  try{return res.json({ok:true,...await leer(u,{antes})});}catch{return res.status(503).json({ok:false,codigo:"NOTIFICACIONES_NO_VERIFICABLES",error:"No fue posible verificar los recordatorios. Vuelve a consultar."});}
 };
}
module.exports={crearHandler};
