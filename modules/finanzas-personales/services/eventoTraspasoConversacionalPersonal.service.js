"use strict";
// Cadena local de traspasos dentro de UNA aprobación; no es ancla externa/global.
const crypto=require("node:crypto");
const VERSION="FP_TRASPASOS_RECIBO_V1",GENESIS="0".repeat(64),falla=m=>Object.assign(Error(m),{statusCode:409});
const id=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v),entero=v=>Number.isSafeInteger(v)&&v>=0;
function canon(v){if(v instanceof Date)return v.toISOString();if(v===null||typeof v!=="object")return v;if(Array.isArray(v))return v.map(canon);return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])]));}
const digest=v=>crypto.createHash("sha256").update(JSON.stringify(canon(v))).digest("hex"),hash=e=>digest(Object.fromEntries(Object.entries(e).filter(([k])=>k!=="hashActual")));
const claves=(v,ks)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===ks.split(",").sort().join(",");
const nombre=v=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=100&&!/[\x00-\x1f\x7f]/.test(v);
function payload(e){return{tipo:"TRANSFERENCIA_PROPIA",tipoSolicitud:e.tipo,origenId:e.origen.cuentaId,destinoId:e.destino.cuentaId,cuentaOrigen:e.origen.nombre,cuentaDestino:e.destino.nombre,montoMinor:e.montoMinor,saldoOrigenPosteriorMinor:e.origen.saldoPosteriorMinor,saldoDestinoPosteriorMinor:e.destino.saldoPosteriorMinor,requiereReconciliacion:true,origen:"CONVERSACIONAL"};}
function verificar(e){
 if(!claves(e,"version,usuarioId,itemId,tipo,montoMinor,origen,destino,fechaMovimiento,fechaRegistro,outboxEventId,outboxPayloadHash,hashAnterior,hashActual")||e.version!==VERSION||!id(e.usuarioId)||!id(e.itemId)||!["TRANSFERENCIA_PROPIA","AHORRO_ACTIVO"].includes(e.tipo)||!entero(e.montoMinor)||e.montoMinor===0||!/^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.test(e.outboxEventId||"")||!/^[a-f0-9]{64}$/.test(e.hashAnterior||""))throw falla("Evento financiero de traspaso no verificable");
 for(const c of [e.origen,e.destino])if(!claves(c,"cuentaId,nombre,saldoAnteriorMinor,saldoPosteriorMinor")||!id(c.cuentaId)||!nombre(c.nombre)||!entero(c.saldoAnteriorMinor)||!entero(c.saldoPosteriorMinor))throw falla("Fotografía de cuenta del traspaso no verificable");
 const fecha=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&Number.isFinite(+new Date(s))&&new Date(s).toISOString()===s;
 if(e.origen.cuentaId===e.destino.cuentaId||!fecha(e.fechaMovimiento)||!fecha(e.fechaRegistro)||+new Date(e.fechaMovimiento)>+new Date(e.fechaRegistro)||+new Date(e.fechaRegistro)>Date.now()||BigInt(e.origen.saldoAnteriorMinor)-BigInt(e.origen.saldoPosteriorMinor)!==BigInt(e.montoMinor)||BigInt(e.destino.saldoPosteriorMinor)-BigInt(e.destino.saldoAnteriorMinor)!==BigInt(e.montoMinor)||e.outboxPayloadHash!==digest(payload(e))||e.hashActual!==hash(e))throw falla("Débito, crédito o hash del traspaso no coinciden");
 return e;
}
function crear({usuarioId,item,origen,destino,salida,entrada,outboxEventId,hashAnterior=GENESIS,fechaRegistro=new Date()}){
 for(const [antes,despues] of [[origen,salida],[destino,entrada]])if(String(antes?._id)!==String(despues?._id)||String(antes?.usuarioId)!==String(usuarioId)||String(despues?.usuarioId)!==String(usuarioId))throw falla("Resultado de traspaso ajeno a la cuenta original");
 const foto=(a,d)=>({cuentaId:String(a._id),nombre:a.nombre,saldoAnteriorMinor:a.saldoMinor,saldoPosteriorMinor:d.saldoMinor});
 const e={version:VERSION,usuarioId:String(usuarioId),itemId:String(item._id),tipo:item.tipo,montoMinor:item.montoMinor,origen:foto(origen,salida),destino:foto(destino,entrada),fechaMovimiento:item.fecha instanceof Date?item.fecha.toISOString():item.fecha,fechaRegistro:fechaRegistro.toISOString(),outboxEventId,hashAnterior};e.outboxPayloadHash=digest(payload(e));e.hashActual=hash(e);return verificar(e);
}
function verificarRecibo(r,{exigirNuevo=false}={}){
 const ops=r.resultado?.operaciones,marcado=r.resultado?.traspasosVersion!==undefined;
 if(!marcado&&!exigirNuevo){if(Array.isArray(ops)&&ops.some(o=>o.eventoFinanciero!==undefined))throw falla("Traspaso versionado sin contrato de recibo");return[];}
 if(!Array.isArray(ops)||(marcado&&r.resultado.traspasosVersion!==VERSION))throw falla("Contrato de traspasos del recibo no verificable");
 const eventos=[],items=new Set(),ids=new Set();let anterior=GENESIS;
 for(const o of ops){if(!["TRANSFERENCIA_PROPIA","AHORRO_ACTIVO"].includes(o.tipo)){if(o.eventoFinanciero!==undefined)throw falla("Evento de traspaso en operación distinta");continue;}
  const e=verificar(o.eventoFinanciero),item=r.original?.items?.find(x=>String(x._id)===e.itemId),normalizar=v=>typeof v==="string"?v.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase():null;
  if(e.usuarioId!==String(r.usuarioId)||e.tipo!==o.tipo||String(o.id)!==e.destino.cuentaId||String(o.origenId)!==e.origen.cuentaId||String(o.destinoId)!==e.destino.cuentaId||e.hashAnterior!==anterior||items.has(e.itemId)||ids.has(e.outboxEventId)||!r.itemIds?.some(i=>String(i)===e.itemId)||!item||item.tipo!==e.tipo||item.montoMinor!==e.montoMinor||normalizar(item.cuentaOrigen)!==normalizar(e.origen.nombre)||normalizar(item.cuentaDestino)!==normalizar(e.destino.nombre)||canon(item.fecha)!==e.fechaMovimiento||[e.origen.cuentaId,e.destino.cuentaId].some(i=>!r.fuentes?.some(f=>f.modelo==="CUENTA"&&String(f.id)===i)))throw falla("Evento no corresponde al original, operación o cadena del recibo");
  eventos.push(e);items.add(e.itemId);ids.add(e.outboxEventId);anterior=e.hashActual;
 }
 const esperados=(r.original?.items||[]).filter(i=>r.itemIds?.some(id=>String(id)===String(i._id))&&["TRANSFERENCIA_PROPIA","AHORRO_ACTIVO"].includes(i.tipo));
 if((marcado&&!eventos.length)||esperados.length!==eventos.length)throw falla("Recibo sin todos sus traspasos verificables");return eventos;
}
function verificarOutbox(e,o){verificar(e);if(!o||String(o.usuarioId)!==e.usuarioId||o.eventId!==e.outboxEventId||o.eventName!=="MOVIMIENTO_PATRIMONIAL"||o.aggregateType!=="TRANSFERENCIA_PROPIA"||String(o.aggregateId)!==e.origen.cuentaId||digest(o.payload)!==e.outboxPayloadHash)throw falla("Outbox de traspaso ausente o alterado; conserva recibo y originales");return true;}
module.exports={VERSION,GENESIS,canon,digest,hash,payload,crear,verificar,verificarRecibo,verificarOutbox};
