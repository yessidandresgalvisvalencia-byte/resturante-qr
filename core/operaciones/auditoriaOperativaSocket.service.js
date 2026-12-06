"use strict";
const jwt=require("jsonwebtoken");
const {mensajeOperativo}=require("./auditoriaOperativaMensaje.service");
const {claimsValidas}=require("../auth/jwtClaims.guard");
const {validarVersionSesion}=require("../auth/sessionVersion.service");
const {leerPendientes,confirmarRecepcion}=require("./auditoriaOperativaOutbox.service");
async function entregarOperativas({io,empresaId,Model,protegido,verify=jwt.verify,validate=validarVersionSesion,secret=process.env.JWT_SECRET,maxIntentos=25}={}){
 if(!io||!secret||typeof protegido!=="function")return {entregas:0,confirmadas:0};
 if(!/^[a-f0-9]{24}$/.test(empresaId)||!Number.isInteger(maxIntentos)||maxIntentos<1||maxIntentos>50)throw Error("ALCANCE_INVALIDO");
 const rows=await leerPendientes(empresaId,Model);
 let entregas=0,confirmadas=0,intentos=0;
 const sockets=io.of("/").sockets;
 for(const a of rows){
  if(String(a.empresaId)!==empresaId)throw Error("ALERTA_FUERA_ALCANCE");
  for(const s of sockets.values()){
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
    const ack=await new Promise(resolve=>s.timeout(2000).emit("gruk:auditoria:operativa:alerta",{clave:a.clave,control:a.control,prioridad:a.prioridad,tipo:a.tipo||"NUEVO",...mensajeOperativo(a)},(err,res)=>resolve(!err&&res?.recibida===true&&res.clave===a.clave)));
    entregas++;
    if(ack){if(await protegido(session=>confirmarRecepcion(a,Model,{session})))confirmadas++;break;}
   }catch(e){if(e?.message==="FENCE_OBSOLETO")throw e;}
  }
 }
 return {entregas,confirmadas};
}
module.exports={entregarOperativas};
