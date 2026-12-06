"use strict";
const jwt=require("jsonwebtoken");
const {claimsValidas}=require("../auth/jwtClaims.guard");
const {validarVersionSesion}=require("../auth/sessionVersion.service");
// Process-local round robin by tenant, then by connection.
function crearRotacionDestinatarios(){
 let turno=0;
 return sockets=>{
  const grupos=new Map();
  for(const s of sockets){const a=s.auth;if(!a||!["DUEÑO","ADMIN_SEDE"].includes(a.rol)||!a.identityType||!s.connected)continue;const k=String(a.empresaId);if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(s);}
  const rotar=xs=>{if(!xs.length)return xs;const n=turno%xs.length;return xs.slice(n).concat(xs.slice(0,n));};
  const colas=rotar([...grupos.keys()].sort()).map(k=>rotar(grupos.get(k)));
  const salida=[];for(let i=0;colas.some(q=>i<q.length);i++)for(const q of colas)if(i<q.length)salida.push(q[i]);
  turno=(turno+1)%Number.MAX_SAFE_INTEGER;return salida;
 };
}
const rotarDestinatarios=crearRotacionDestinatarios();
async function entregarAlertasAuditoria(io,alertas,{verify=jwt.verify,validate=validarVersionSesion,maxIntentos=100,autorizarEmision=async()=>true}={}){
 if(!Number.isInteger(maxIntentos)||maxIntentos<1||maxIntentos>500)throw Error("LIMITE_INVALIDO");
 let entregas=0,intentos=0;
 const clavesEmitidas=new Set(),clavesConfirmadas=new Set();
 if(!io||!Array.isArray(alertas)||!process.env.JWT_SECRET)return {entregas,clavesEmitidas:[...clavesEmitidas],clavesConfirmadas:[...clavesConfirmadas]};
 // Local sockets only: no broad room broadcast or cross-instance delivery claim.
 const indice=new Map();
 for(const x of alertas){
  if(!x||typeof x.empresaId!=="string"||typeof x.sedeId!=="string")continue;
  const k=JSON.stringify([x.empresaId,x.sedeId]);
  if(!indice.has(k))indice.set(k,[]);
  indice.get(k).push(x);
 }
 const colas=[];
 for(const socket of rotarDestinatarios(io.of("/").sockets.values())){
  if(intentos>=maxIntentos)break;
  try{
   const a=socket.auth;
   if(!a||!["DUEÑO","ADMIN_SEDE"].includes(a.rol)||!a.identityType)continue;
   const candidatas=(indice.get(JSON.stringify([a.empresaId,a.sedeId]))||[]).filter(x=>x.soloDueno!==true||a.rol==="DUEÑO");
   if(!candidatas.length)continue;
   const raw=socket.handshake?.auth?.token;
   if(typeof raw!=="string")continue;
   const p=verify(raw.trim().replace(/^Bearer\s+/i,""),process.env.JWT_SECRET,{algorithms:["HS256"]});
   if(!claimsValidas(p)||String(p.sub)!==a.usuarioId||String(p.empresaId)!==a.empresaId||String(p.sedeId)!==a.sedeId||p.rol!==a.rol||p.identityType!==a.identityType||!(await validate(p)))continue;
   colas.push({socket,candidatas,p});
  }catch{/* fail closed for this recipient */}
 }
 for(let ronda=0;intentos<maxIntentos&&colas.some(q=>ronda<q.candidatas.length);ronda++){
  for(const {socket,candidatas,p} of colas){
   if(intentos>=maxIntentos)break;
   if(ronda>=candidatas.length||!socket.connected)continue;
   try{
    // Reverify expiration and signature before each delivery, not just when building the queue.
    const raw=socket.handshake?.auth?.token;
    if(typeof raw!=="string")continue;
    const actual=verify(raw.trim().replace(/^Bearer\s+/i,""),process.env.JWT_SECRET,{algorithms:["HS256"]});
    if(!claimsValidas(actual)||["sub","empresaId","sedeId","rol","identityType","tokenVersion"].some(k=>actual[k]!==p[k])||!(await validate(actual)))continue;
    const x=candidatas[ronda];
    if(!socket.connected)continue;
    if(!(await autorizarEmision(x)))return {entregas,clavesEmitidas:[...clavesEmitidas],clavesConfirmadas:[...clavesConfirmadas],interrumpida:true};
    if(!socket.connected||!(await validate(actual)))continue;
    if(typeof actual.exp==="number"&&actual.exp<=Date.now()/1000)continue;
    intentos++;
    const payload={clave:x.clave,control:x.control,tipo:x.tipo,prioridad:x.prioridad,codigo:x.codigo};
    if(typeof socket.timeout==="function"){
     const respuesta=await new Promise(resolve=>socket.timeout(2000).emit("gruk:auditoria:alerta",payload,(error,ack)=>resolve(!error&&ack?.recibida===true&&ack.clave===x.clave)));
     entregas++;clavesEmitidas.add(x.clave);
     if(respuesta)clavesConfirmadas.add(x.clave);
    }else{
     socket.emit("gruk:auditoria:alerta",payload);
     entregas++;clavesEmitidas.add(x.clave);
    }
   }catch{/* fail closed for this attempt */}
  }
 }
 return {entregas,clavesEmitidas:[...clavesEmitidas],clavesConfirmadas:[...clavesConfirmadas]};
}
module.exports={entregarAlertasAuditoria,crearRotacionDestinatarios};
