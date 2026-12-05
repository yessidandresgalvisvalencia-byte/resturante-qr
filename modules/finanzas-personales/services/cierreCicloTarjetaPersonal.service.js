"use strict";
const mongoose=require("mongoose"),crypto=require("node:crypto"),M=require("../models/cierreCicloTarjetaPersonal.model"),G=require("../models/CursorCompensacionPersonal"),R=require("../models/reciboOperacionTarjetaPersonal.model"),S=require("./operacionTarjetaRecuperablePersonal.service"),Aud=require("../security/contextoAuditoriaCompensacionPersonal.service"),{indiceExacto}=require("../security/auditoriaIndicesMongoV81.service");
const VERSION="FP_CIERRE_CICLO_TARJETA_V1",GENESIS="0".repeat(64),MAX=1000,MAX_BYTES=16*1024*1024,falla=(m,c=409)=>Object.assign(Error(m),{statusCode:c}),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),campos=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join(",")===ks.split(",").sort().join(",");
function validarSolicitud(tipo,s){const ks=tipo==="RESTAURACION"?"confirmacion,motivo,versionContexto,anulacionHash":"confirmacion,motivo,versionContexto";if(!["ANULACION","RESTAURACION"].includes(tipo)||!campos(s,ks)||s.confirmacion!==true||typeof s.motivo!=="string"||s.motivo!==s.motivo.trim()||s.motivo.length<8||s.motivo.length>240||/[\x00-\x1f\x7f]/.test(s.motivo)||!hex(s.versionContexto)||tipo==="RESTAURACION"&&!hex(s.anulacionHash))throw falla("Solicitud original de ciclo inválida",400);}
function decision(b){if(!campos(b,"confirmacionCierre,motivoCierre,solicitud")||b.confirmacionCierre!==true||typeof b.motivoCierre!=="string"||b.motivoCierre!==b.motivoCierre.trim()||b.motivoCierre.length<8||b.motivoCierre.length>240||/[\x00-\x1f\x7f]/.test(b.motivoCierre)||!campos(b.solicitud,"tipo,body"))throw falla("Confirma cierre y motivo conservando la solicitud original",400);validarSolicitud(b.solicitud.tipo,b.solicitud.body);return b;}
const hash=r=>crypto.createHash("sha256").update(JSON.stringify(S.canon({version:VERSION,...Object.fromEntries(["usuarioId","solicitudId","originalSolicitudId","tipoOperacion","solicitud","decision","reciboOriginalHash","secuencia","hashAnterior","fechaISO"].map(k=>[k,r[k]])),...Aud.enlace(r)}))).digest("hex");
async function indices(){let xs;try{xs=await M.collection.indexes();}catch{throw falla("Índices de cierre de tarjeta no disponibles",503);}if(!Array.isArray(xs)||xs.some(x=>!x||x.expireAfterSeconds!==undefined)||!indiceExacto(xs,["usuarioId","solicitudId"])||!indiceExacto(xs,["usuarioId","secuencia"]))throw falla("Índices o retención de cierres de tarjeta no verificados",503);}
function cabeza(c){const s=c?.cierreTarjetaSecuencia,h=c?.cierreTarjetaHash;if(s===undefined&&h===undefined)return{secuencia:0,hash:GENESIS,ausente:true};if(!Number.isSafeInteger(s)||s<0||!hex(h)||s===0&&h!==GENESIS||s>0&&h===GENESIS)throw falla("Control de cierres de tarjeta no verificable");return{secuencia:s,hash:h,ausente:false};}
async function leer(u,c,session){
 const head=cabeza(c.cursor),filas=[],keys=new Set(),originales=new Map([[c.r.solicitudId,c.r]]);let cursor,bytes=0,previo=GENESIS;
 try{cursor=M.collection.find({usuarioId:new mongoose.Types.ObjectId(u)},{session,raw:true}).sort({secuencia:1}).hint({usuarioId:1,secuencia:1}).limit(MAX+1).batchSize(1).maxTimeMS(5000);
  for await(const raw of cursor){
   if(!Buffer.isBuffer(raw)||raw.length>65536||(bytes+=raw.length)>MAX_BYTES||filas.length>=MAX)throw falla("Cierres de tarjeta fuera de capacidad");
   const r=mongoose.mongo.BSON.deserialize(raw);Aud.validarDocumento(r,u);
   if(String(r.usuarioId)!==u||!/^ciclo_tarjeta_[A-Za-z0-9_-]{8,80}$/.test(r.solicitudId)||!/^tarjeta_[A-Za-z0-9_-]{8,80}$/.test(r.originalSolicitudId)||!["COMPRA","PAGO"].includes(r.tipoOperacion)||r.secuencia!==filas.length+1||r.hashAnterior!==previo||keys.has(r.solicitudId)||r.hashActual!==hash(r)||!hex(r.reciboOriginalHash)||typeof r.fechaISO!=="string"||!Number.isFinite(Date.parse(r.fechaISO))||new Date(r.fechaISO).toISOString()!==r.fechaISO||Date.parse(r.fechaISO)>Date.now()||r.auditoriaContexto?.origen!=="HTTP_SOCKET"||Date.parse(r.auditoriaContexto.capturadoEn)>Date.parse(r.fechaISO)||c.cadena.some(e=>e.idempotencyKey===r.solicitudId))throw falla("Cadena de cierres de tarjeta contradictoria");
   decision({...r.decision,solicitud:r.solicitud});
   let original=originales.get(r.originalSolicitudId);if(!original){original=await S.leer(R,{usuarioId:new mongoose.Types.ObjectId(u),solicitudId:r.originalSolicitudId},session,{usuarioId:1,solicitudId:1});if(original)await S.verificarFuentes(original,session);originales.set(r.originalSolicitudId,original);}
   if(!original||original.tipo!==r.tipoOperacion||original.hashActual!==r.reciboOriginalHash)throw falla("Cierre sin recibo original propio verificable");
   filas.push(r);keys.add(r.solicitudId);previo=r.hashActual;
  }
 }catch(e){if(e.statusCode)throw e;throw falla("No se pudieron verificar cierres de tarjeta",503);}finally{if(cursor)try{await cursor.close();}catch{throw falla("No se pudo cerrar lectura de cierres de tarjeta",503);}}
 if(head.secuencia!==filas.length||head.hash!==previo)throw falla("Cadena y control de cierres no coinciden");return filas;
}
const coincide=(r,original,tipo,s)=>r.originalSolicitudId===original&&r.tipoOperacion===tipo&&JSON.stringify(S.canon(r.solicitud))===JSON.stringify(S.canon(s));
function resumen(r){return{version:VERSION,confirmado:true,noAplicada:true,afectaCaja:false,autorizaGasto:false,certificaEstadoActual:false,usuarioId:String(r.usuarioId),solicitudId:r.solicitudId,originalSolicitudId:r.originalSolicitudId,tipoOperacion:r.tipoOperacion,reciboOriginalHash:r.reciboOriginalHash,solicitud:S.canon(r.solicitud),decision:S.canon(r.decision),secuencia:r.secuencia,hashAnterior:r.hashAnterior,hash:r.hashActual,fechaISO:r.fechaISO};}
async function registrar(u,k,b,c,session,ctx){
 if(c.cierres.length>=MAX)throw falla("Capacidad de cierres agotada; conserva originales",422);
 if(ctx?.origen!=="HTTP_SOCKET")throw falla("Contexto HTTP de cierre requerido",503);
 const head=cabeza(c.cursor),r={usuarioId:new mongoose.Types.ObjectId(u),solicitudId:k,originalSolicitudId:c.r.solicitudId,tipoOperacion:c.r.tipo,solicitud:b.solicitud,decision:{confirmacionCierre:true,motivoCierre:b.motivoCierre},reciboOriginalHash:c.r.hashActual,secuencia:head.secuencia+1,hashAnterior:head.hash,fechaISO:new Date().toISOString(),auditoriaContexto:ctx};r.hashActual=hash(r);
 if(mongoose.mongo.BSON.calculateObjectSize(r)>65536)throw falla("Cierre fuera de capacidad",422);await M.create([r],{session});
 const filtro=head.ausente?{cierreTarjetaSecuencia:{$exists:false},cierreTarjetaHash:{$exists:false}}:{cierreTarjetaSecuencia:head.secuencia,cierreTarjetaHash:head.hash};
 const control=await G.findOneAndUpdate({_id:u,...filtro},{$set:{cierreTarjetaSecuencia:r.secuencia,cierreTarjetaHash:r.hashActual}},{session,returnDocument:"after"});
 if(!control)throw falla("El control de cierre cambió; consulta la misma clave");return r;
}
module.exports={VERSION,MAX,indices,decision,leer,registrar,resumen,coincide,hash,cabeza,validarSolicitud};
