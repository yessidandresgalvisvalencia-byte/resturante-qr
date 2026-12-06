"use strict";
const jwt=require("jsonwebtoken");
const {resolverResponsable}=require("./auditoriaOperativaResponsables.service");
const {mensajeOperativo}=require("./auditoriaOperativaMensaje.service");
const {claimsValidas}=require("../auth/jwtClaims.guard");
const {validarVersionSesion}=require("../auth/sessionVersion.service");
const {leerPendientes,registrarIntento,confirmarRecepcion}=require("./auditoriaOperativaOutbox.service");
async function entregarOperativas({io,empresaId,Model,protegido,verify=jwt.verify,validate=validarVersionSesion,secret=process.env.JWT_SECRET,Usuario,maxIntentos=25}={}){
 if(!io||!secret||typeof protegido!=="function")return {entregas:0,confirmadas:0};
 if(!/^[a-f0-9]{24}$/.test(empresaId)||!Number.isInteger(maxIntentos)||maxIntentos<1||maxIntentos>50)throw Error("ALCANCE_INVALIDO");
 const rows=await leerPendientes(empresaId,Model);
 let entregas=0,confirmadas=0,intentos=0;
 const sockets=io.of("/").sockets;
 for(const a of rows){
  if(String(a.empresaId)!==empresaId)throw Error("ALERTA_FUERA_ALCANCE");
  if(intentos>=maxIntentos)return {entregas,confirmadas};
  // Rotate even offline rows, preserving pending state and bounded scan size.
  if(!await protegido(session=>registrarIntento(a,Model,{session})))continue;
  let responsable;
  try{responsable=await resolverResponsable({empresaId,sedeId:String(a.sedeId),control:a.control},Usuario||require("../../models/usuario"));}catch{continue;}
  // Prefer the verified branch administrator, while retaining owner access via inbox.
  const orden=[...sockets.values()].sort((x,y)=>Number(y.auth?.identityType==="USUARIO"&&y.auth?.usuarioId===responsable.usuarioId)-Number(x.auth?.identityType==="USUARIO"&&x.auth?.usuarioId===responsable.usuarioId));
  for(const s of orden){
   if(intentos>=maxIntentos)return {entregas,confirmadas};
   const auth=s.auth;
   if(!s.connected||!auth||auth.empresaId!==empresaId||auth.sedeId!==String(a.sedeId)||!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)||typeof s.timeout!=="function")continue;
   try{
    const raw=s.handshake?.auth?.token;
    if(typeof raw!=="string")continue;
    const p=verify(raw.trim().replace(/^Bearer\s+/i,""),secret,{algorithms:["HS256"]});
    if(!claimsValidas(p)||String(p.sub)!==auth.usuarioId||String(p.empresaId)!==auth.empresaId||String(p.sedeId)!==auth.sedeId||p.rol!==auth.rol||p.identityType!==auth.identityType||!await validate(p))continue;
    if(!await protegido(async()=>true))continue;
    if(!s.connected||s.handshake?.auth?.token!==raw||!await validate(p)||typeof p.exp!=="number"||p.exp<=Date.now()/1000)continue;
    intentos++;
    // External effects outside retryable transactions; clients deduplicate by clave.
    const ack=await new Promise(resolve=>s.timeout(2000).emit("gruk:auditoria:operativa:alerta",{clave:a.clave,control:a.control,prioridad:a.prioridad,tipo:a.tipo||"NUEVO",areaResponsable:responsable.area,...mensajeOperativo(a)},(err,res)=>resolve(!err&&res?.recibida===true&&res.clave===a.clave)));
    entregas++;
    if(ack){if(await protegido(session=>confirmarRecepcion(a,Model,{session})))confirmadas++;break;}
   }catch(e){if(e?.message==="FENCE_OBSOLETO")throw e;}
  }
 }
 return {entregas,confirmadas};
}
module.exports={entregarOperativas};
