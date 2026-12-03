"use strict";
// Lee originales protegidos. No reconstruye ni altera recibos, outbox o saldos.
const mongoose=require("mongoose"),R=require("./reciboAprobacionPersonal.service"),E=require("./eventoTraspasoConversacionalPersonal.service"),{fechaVerificable}=require("./fechaPersonal.service");
const MAX_RECIBOS=500,MAX_EVENTOS=1000,MAX_BYTES=16*1024*1024,falla=(m,c=409)=>Object.assign(Error(m),{statusCode:c});
function acumular(u,r,estado){
 if(String(r?.usuarioId)!==String(u)||estado.recibos>=MAX_RECIBOS)throw falla("Recibos de traspaso ajenos o fuera de capacidad; originales conservados");
 estado.bytes+=Buffer.byteLength(JSON.stringify(E.canon(r)));if(estado.bytes>MAX_BYTES)throw falla("Evidencia de traspasos fuera de capacidad; originales conservados");
 R.verificar(r);if(estado.solicitudes.has(r.solicitudId))throw falla("Recibo de aprobación repetido");estado.solicitudes.add(r.solicitudId);estado.recibos++;
 const eventos=E.verificarRecibo(r);
 if(!r.resultado?.traspasosVersion&&r.resultado?.operaciones?.some(o=>["TRANSFERENCIA_PROPIA","AHORRO_ACTIVO"].includes(o.tipo)))estado.legados++;
 for(const e of eventos){if(estado.eventos.length>=MAX_EVENTOS||estado.ids.has(e.outboxEventId))throw falla("Traspasos repetidos o fuera de capacidad verificable");estado.ids.add(e.outboxEventId);estado.eventos.push(e);for(const c of [e.origen,e.destino]){const anterior=estado.ultimoPorCuenta.get(c.cuentaId);if(!anterior||e.fechaRegistro>anterior)estado.ultimoPorCuenta.set(c.cuentaId,e.fechaRegistro);}}
}
function inicial(){return{recibos:0,bytes:0,legados:0,solicitudes:new Set(),ids:new Set(),eventos:[],ultimoPorCuenta:new Map()};}
function analizar(u,recibos,outboxes){
 const s=inicial();if(!Array.isArray(recibos)||!Array.isArray(outboxes))throw falla("Fuentes de traspaso inválidas");for(const r of recibos)acumular(u,r,s);validarOutboxes(u,s,outboxes);return s;
}
function validarOutboxes(u,s,rows){
 if(rows.length!==s.eventos.length)throw falla("Transporte de traspasos ausente, duplicado o incompleto; no se repara");
 const mapa=new Map();for(const o of rows){if(String(o.usuarioId)!==String(u)||mapa.has(o.eventId)||!s.ids.has(o.eventId))throw falla("Transporte de traspaso ajeno o duplicado");mapa.set(o.eventId,o);}for(const e of s.eventos)E.verificarOutbox(e,mapa.get(e.outboxEventId));
}
function exigirFechaPosterior(s,id,fecha){
 const f=fechaVerificable(fecha),ultimo=s.ultimoPorCuenta.get(String(id));
 if(!f||ultimo&&+f<=+new Date(ultimo))throw falla("La conciliación debe ser posterior al último traspaso protegido de la cuenta");
}
function verificarAnclas(s,u,cuentas){
 if(!Array.isArray(cuentas)||cuentas.length>500||cuentas.some(c=>String(c.usuarioId)!==String(u))||new Set(cuentas.map(c=>String(c._id))).size!==cuentas.length)throw falla("Cuentas propias fuera de capacidad verificable");
 const mapa=new Map(cuentas.map(c=>[String(c._id),c]));for(const [id,fecha] of s.ultimoPorCuenta){const c=mapa.get(id);if(!c)throw falla("Traspaso protegido sin cuenta original; requiere revisión");if(c.requiereReconciliacion===false){const ancla=fechaVerificable(c.saldoAnclaEn);if(!ancla||+ancla<=+new Date(fecha))throw falla("Ancla no posterior al traspaso protegido; no autoriza disponible");}}
 return true;
}
async function cerrarCursor(c){if(c)try{await c.close();}catch{throw falla("No se pudo cerrar la lectura verificada de traspasos",503);}}
async function verificarEnSesion(u,{session,cuentas}={}){
 if(!mongoose.isObjectIdOrHexString(u)||!session?.inTransaction())throw falla("Traspasos requieren propietario y snapshot activos",503);
 const usuarioId=new mongoose.Types.ObjectId(String(u)),s=inicial();await R.exigirIndices();let cursor;
 try{
  cursor=require("../models/reciboAprobacionPersonal.model").collection.find({usuarioId},{session}).sort({solicitudId:1}).hint({usuarioId:1,solicitudId:1}).limit(MAX_RECIBOS+1).batchSize(1).maxTimeMS(5000);
  for await(const r of cursor)acumular(usuarioId,r,s);
 }catch(e){if(e.statusCode)throw e;throw falla("No se pudo verificar evidencia de traspasos; conserva los originales",503);}finally{await cerrarCursor(cursor);}
 if(s.eventos.length){let transporte;const rows=[];try{
  transporte=require("../models/outboxPersonal.model").collection.find({usuarioId,eventId:{$in:[...s.ids]}},{session}).hint({eventId:1}).limit(MAX_EVENTOS+1).batchSize(50).maxTimeMS(5000);
  for await(const o of transporte){if(rows.length>=MAX_EVENTOS)throw falla("Transporte fuera de capacidad verificable");rows.push(o);}validarOutboxes(usuarioId,s,rows);
 }catch(e){if(e.statusCode)throw e;throw falla("No se pudo comprobar transporte de traspasos",503);}finally{await cerrarCursor(transporte);}}
 const directas=await require("./transferenciaDirectaPersonal.service").contexto(usuarioId,session);await require("./cierreTransferenciaPersonal.service").contexto(usuarioId,session,directas);s.directas=directas.length;s.capacidadDirectas=directas.capacidad;
 s.reservasRestauracion=[...require("./cicloTransferenciaDirectaPersonal.service").reconstruir(directas).values()].filter(e=>e.anulada).length;
 if(s.eventos.length+directas.length>MAX_EVENTOS)throw falla("Traspasos combinados fuera de capacidad verificable");
 for(const r of directas)for(const id of [r.solicitud.origenId,r.solicitud.destinoId]){const f=r.fecha.toISOString(),previo=s.ultimoPorCuenta.get(id);if(!previo||f>previo)s.ultimoPorCuenta.set(id,f);}
 if(cuentas)verificarAnclas(s,usuarioId,cuentas);return s;
}
module.exports={verificarEnSesion,analizar,exigirFechaPosterior,verificarAnclas,MAX_RECIBOS,MAX_EVENTOS,MAX_BYTES};
