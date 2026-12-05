"use strict";
const jwt=require("jsonwebtoken");
const {claimsValidas}=require("../auth/jwtClaims.guard");
const {validarVersionSesion}=require("../auth/sessionVersion.service");
async function entregarAlertasAuditoria(io,alertas,{verify=jwt.verify,validate=validarVersionSesion}={}){
 let entregas=0;
 const clavesEmitidas=new Set();
 if(!io||!Array.isArray(alertas)||!process.env.JWT_SECRET)return {entregas,clavesEmitidas:[...clavesEmitidas]};
 // Local sockets only: no broad room broadcast or cross-instance delivery claim.
 for(const socket of io.of("/").sockets.values()){
  try{
   const a=socket.auth;
   if(!a||!["DUEÑO","ADMIN_SEDE"].includes(a.rol)||!a.identityType)continue;
   const candidatas=alertas.filter(x=>x.empresaId===a.empresaId&&x.sedeId===a.sedeId);
   if(!candidatas.length)continue;
   const raw=socket.handshake?.auth?.token;
   if(typeof raw!=="string")continue;
   const p=verify(raw.trim().replace(/^Bearer\s+/i,""),process.env.JWT_SECRET,{algorithms:["HS256"]});
   if(!claimsValidas(p)||String(p.sub)!==a.usuarioId||String(p.empresaId)!==a.empresaId||String(p.sedeId)!==a.sedeId||p.rol!==a.rol||p.identityType!==a.identityType||!(await validate(p)))continue;
   for(const x of candidatas){
    if(!socket.connected)break;
    socket.emit("gruk:auditoria:alerta",{clave:x.clave,control:x.control,tipo:x.tipo,prioridad:x.prioridad,codigo:x.codigo});
    entregas++;clavesEmitidas.add(x.clave);
   }
  }catch{/* fail closed for this recipient */}
 }
 return {entregas,clavesEmitidas:[...clavesEmitidas]};
}
module.exports={entregarAlertasAuditoria};
