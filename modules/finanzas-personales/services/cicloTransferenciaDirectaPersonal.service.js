"use strict";
const mongoose=require("mongoose"),crypto=require("node:crypto"),C=require("../models/cuentaFinanciera.model"),O=require("../models/outboxPersonal.model"),{filtroSaldoSeguro}=require("./limitesSaldoPersonal.service"),Aud=require("../security/contextoAuditoriaTransferenciaPersonal.service");
const VERSION="FP_CICLO_TRANSFERENCIA_V1",N=()=>require("./transferenciaDirectaPersonal.service"),falla=(m,c=409)=>Object.assign(Error(m),{statusCode:c});
const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v),uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v),exacto=(s,ks)=>s&&Object.getPrototypeOf(s)===Object.prototype&&Object.keys(s).sort().join(",")===ks.split(",").sort().join(",");
function solicitud(tipo,s){
 const restaurar=tipo==="RESTAURACION";if(!["ANULACION","RESTAURACION"].includes(tipo)||!exacto(s,"confirmacion,motivo,versionTransferencia"+(restaurar?",anulacionHash":""))||s.confirmacion!==true||typeof s.motivo!=="string"||s.motivo!==s.motivo.trim()||s.motivo.length<8||s.motivo.length>240||/[\x00-\x1f\x7f]/.test(s.motivo)||!hex(s.versionTransferencia)||restaurar&&!hex(s.anulacionHash))throw falla("Confirma el cambio con motivo, versión y referencia verificables",400);
 return{confirmacion:true,motivo:s.motivo,versionTransferencia:s.versionTransferencia,...(restaurar?{anulacionHash:s.anulacionHash}:{})};
}
function validarBasico(c){if(!exacto(c,"version,tipo,originalExternalId,originalHash,referenciaHash,solicitud")||c.version!==VERSION||!uuid(c.originalExternalId)||!hex(c.originalHash)||!hex(c.referenciaHash))throw falla("Evento de ciclo de transferencia inválido");solicitud(c.tipo,c.solicitud);return c;}
function reconstruir(rs){
 const estados=new Map();for(const r of rs){if(r.ciclo===undefined){estados.set(r.externalId,{original:r,anulada:false,revision:0,version:r.hashActual,ultimo:null});continue;}
  const c=validarBasico(r.ciclo),e=estados.get(c.originalExternalId),restaurar=c.tipo==="RESTAURACION";
  if(!e||String(e.original.usuarioId)!==String(r.usuarioId)||c.originalHash!==e.original.hashActual||c.solicitud.versionTransferencia!==e.version||c.referenciaHash!==e.version||restaurar!==e.anulada||restaurar&&c.solicitud.anulacionHash!==e.ultimo?.hashActual||+r.fecha<+(e.ultimo||e.original).fecha)throw falla("Ciclo de transferencia huérfano, repetido o con versión obsoleta");
  const s=e.original.solicitud;if(r.solicitud.origenId!==(restaurar?s.origenId:s.destinoId)||r.solicitud.destinoId!==(restaurar?s.destinoId:s.origenId)||r.solicitud.montoMinor!==s.montoMinor)throw falla("Compensación no corresponde a la transferencia original");
  e.anulada=!restaurar;e.revision++;e.version=r.hashActual;e.ultimo=r;
 }
 return estados;
}
function identidad(u,id,key){if(!mongoose.isObjectIdOrHexString(u)||typeof id!=="string"||!uuid(id.toLowerCase())||key!==undefined&&(typeof key!=="string"||!uuid(key.toLowerCase())))throw falla("Propietario y referencias UUID propios requeridos",400);return{u:String(u).toLowerCase(),id:id.toLowerCase(),...(key!==undefined?{key:key.toLowerCase()}:{})};}
function estadoPublico(e){return{externalId:e.original.externalId,anulada:e.anulada,revision:e.revision,versionTransferencia:e.version,ultimaAnulacionHash:e.anulada?e.ultimo.hashActual:null,certificaSaldoActual:false,original:N().resumen(e.original),ultimoRecibo:e.ultimo?N().resumen(e.ultimo):null};}
async function estado(u,id){const i=identidad(u,id),session=await mongoose.startSession();try{let salida;await session.withTransaction(async()=>{const e=reconstruir(await N().contexto(i.u,session)).get(i.id);if(!e)throw falla("Transferencia original propia no encontrada",404);salida=estadoPublico(e);},{readConcern:{level:"snapshot"},readPreference:"primary"});return salida;}finally{await session.endSession();}}
function saldo(c){if(!c||c.activa!==true||c.moneda!=="COP"||!Number.isSafeInteger(c.saldoMinor)||c.saldoMinor<0)throw falla("Cuenta propia activa con saldo exacto requerida");}
async function aplicar(u,id,tipo,body,key,opciones={}){
 const i=identidad(u,id,key);if(!i.key)throw falla("Clave estable requerida",400);const s=solicitud(tipo,body),capturar=Aud.resolver(i.u,opciones),session=await mongoose.startSession();
 try{return await session.withTransaction(async()=>{
  const rs=await N().contexto(i.u,session),Cierre=require("./cierreTransferenciaPersonal.service"),cierres=await Cierre.contexto(i.u,session,rs),previo=rs.find(r=>r.externalId===i.key);
  if(previo){if(!previo.ciclo||previo.ciclo.originalExternalId!==i.id||previo.ciclo.tipo!==tipo||N().digest(previo.ciclo.solicitud)!==N().digest(s))throw falla("Clave de cambio usada con otros datos");return{duplicado:true,recibo:N().resumen(previo)};}
  const cerrada=cierres.find(r=>r.externalId===i.key);if(cerrada){if(!Cierre.coincide(cerrada,i.id,tipo,s))throw falla("Clave cerrada con otra solicitud");return{duplicado:true,recibo:Cierre.resumen(cerrada)};}
  const e=reconstruir(rs).get(i.id);if(!e)throw falla("Transferencia original propia no encontrada",404);if(e.version!==s.versionTransferencia||e.anulada!==(tipo==="RESTAURACION")||tipo==="RESTAURACION"&&e.ultimo.hashActual!==s.anulacionHash)throw falla("La transferencia cambió; consulta su estado antes de confirmar");
  const restaurar=tipo==="RESTAURACION",original=e.original.solicitud,mov=N().solicitud(i.u,{origenId:restaurar?original.origenId:original.destinoId,destinoId:restaurar?original.destinoId:original.origenId,montoMinor:original.montoMinor,externalId:i.key}),ciclo={version:VERSION,tipo,originalExternalId:i.id,originalHash:e.original.hashActual,referenciaHash:e.version,solicitud:s};
  const anterior={origen:await C.findOne({_id:mov.origenId,usuarioId:i.u,activa:true,moneda:"COP"}).session(session).lean(),destino:await C.findOne({_id:mov.destinoId,usuarioId:i.u,activa:true,moneda:"COP"}).session(session).lean()};
  for(const c of [anterior.origen,anterior.destino]){saldo(c);await require("./cicloCuentaPersonal.service").verificarCuenta(i.u,c,{session});}
  const origen=await C.findOneAndUpdate({_id:mov.origenId,usuarioId:i.u,activa:true,moneda:"COP",...filtroSaldoSeguro(-mov.montoMinor)},{$inc:{saldoMinor:-mov.montoMinor},$set:{requiereReconciliacion:true}},{new:true,session});if(!origen)throw falla("Saldo insuficiente o fuera de rango para compensar");saldo(origen);
  const destino=await C.findOneAndUpdate({_id:mov.destinoId,usuarioId:i.u,activa:true,moneda:"COP",...filtroSaldoSeguro(mov.montoMinor)},{$inc:{saldoMinor:mov.montoMinor},$set:{requiereReconciliacion:true}},{new:true,session});if(!destino)throw falla("Cuenta destino fuera de rango para compensar");saldo(destino);
  const eventId="fp-transfer-"+crypto.createHash("sha256").update(VERSION+":"+i.u+":"+i.key).digest("hex");
  await O.create([{usuarioId:i.u,eventId,eventName:"MOVIMIENTO_PATRIMONIAL",aggregateType:"TRANSFERENCIA_PROPIA",aggregateId:origen._id,payload:N().payload(mov,origen,destino,ciclo)}],{session});
  const r=await N().registrar(i.u,mov,anterior,{origen,destino},eventId,rs,session,capturar,ciclo);return{duplicado:false,recibo:N().resumen(r)};
 },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});}catch(e){if(e.code===11000)throw falla("Cambio concurrente; consulta el recibo con la misma clave");throw e;}finally{await session.endSession();}
}
async function listar(u,antes){
 if(!mongoose.isObjectIdOrHexString(u)||antes!==undefined&&(typeof antes!=="string"||!/^([1-9][0-9]{0,3})$/.test(antes)||Number(antes)>N().MAX))throw falla("Cursor de transferencias inválido",400);
 const dueno=String(u).toLowerCase(),session=await mongoose.startSession();try{let salida;await session.withTransaction(async()=>{const rs=await N().contexto(dueno,session),estados=reconstruir(rs),filas=rs.filter(r=>r.ciclo===undefined&&(antes===undefined||r.secuencia<Number(antes))).reverse(),pagina=filas.slice(0,20);salida={usuarioId:dueno,soloLectura:true,transferencias:pagina.map(r=>({externalId:r.externalId,origen:String(r.anterior.origen.nombre||"Cuenta de origen").slice(0,100),destino:String(r.anterior.destino.nombre||"Cuenta de destino").slice(0,100),montoMinor:r.solicitud.montoMinor,anulada:estados.get(r.externalId).anulada})),antesSiguiente:filas.length>20?pagina.at(-1).secuencia:null};},{readConcern:{level:"snapshot"},readPreference:"primary"});return salida;}finally{await session.endSession();}
}
async function historial(u,id,antes){
 const i=identidad(u,id);if(antes!==undefined&&(typeof antes!=="string"||!/^[1-9][0-9]{0,3}$/.test(antes)||Number(antes)>N().MAX))throw falla("Cursor de historial inválido",400);
 const session=await mongoose.startSession();try{let salida;await session.withTransaction(async()=>{const rs=await N().contexto(i.u,session);if(!reconstruir(rs).has(i.id))throw falla("Transferencia original propia no encontrada",404);const filas=rs.filter(r=>(r.externalId===i.id||r.ciclo?.originalExternalId===i.id)&&(antes===undefined||r.secuencia<Number(antes))).reverse(),pagina=filas.slice(0,20);salida={usuarioId:i.u,externalId:i.id,soloLectura:true,certificaSaldoActual:false,eventos:pagina.map(r=>({externalId:r.externalId,hash:r.hashActual,secuencia:r.secuencia,fecha:r.fecha.toISOString(),tipo:r.ciclo?.tipo||"ORIGINAL",motivo:r.ciclo?.solicitud.motivo||null})),antesSiguiente:filas.length>20?pagina.at(-1).secuencia:null};},{readConcern:{level:"snapshot"},readPreference:"primary"});return salida;}finally{await session.endSession();}
}
module.exports={VERSION,solicitud,validarBasico,reconstruir,estado,aplicar,listar,historial};
