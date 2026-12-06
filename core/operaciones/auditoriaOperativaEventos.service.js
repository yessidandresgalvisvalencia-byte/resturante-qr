"use strict";
// Embedded event history: no second write, no fabricated legacy timestamps.
const {randomBytes}=require("node:crypto");
const estados=["pendiente","preparando","listo","entregado"];
const etapas=["CREADO","PREPARANDO","LISTO","ENTREGADO"];
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const eventId=()=>randomBytes(12).toString("hex");
function crearTraza({empresaId,sedeId,plazoMinutos,ahora=new Date()}={}){
 if(!oid(empresaId)||!oid(sedeId)||!(ahora instanceof Date)||!Number.isFinite(+ahora))return null;
 const plazo=Number.isSafeInteger(plazoMinutos)&&plazoMinutos>0&&plazoMinutos<=1440?plazoMinutos*60000:null;
 return {version:1,empresaId,sedeId,eventos:[{id:eventId(),secuencia:0,etapa:"CREADO",fecha:ahora.toISOString(),plazoMs:plazo}],completa:true};
}
function prepararTransicion({pedido,empresaId,sedeId,estado,ahora=new Date()}={}){
 const t=pedido?.trazaOperativa;
 if(!t||t.version!==1||t.completa!==true)return {modo:"SIN_TRAZA"};
 if(!oid(empresaId)||!oid(sedeId)||t.empresaId!==empresaId||t.sedeId!==sedeId||String(pedido.empresaId)!==empresaId||String(pedido.sedeId)!==sedeId)return {modo:"DENEGADO"};
 const i=estados.indexOf(pedido.estado),j=estados.indexOf(estado),ev=t.eventos;
 if(i<0||j<0||!Array.isArray(ev)||ev.length!==i+1||ev.some((e,k)=>!oid(e.id)||e.secuencia!==k||e.etapa!==etapas[k]||!Number.isFinite(Date.parse(e.fecha))||(k&&Date.parse(e.fecha)<Date.parse(ev[k-1].fecha)))||new Set(ev.map(e=>e.id)).size!==ev.length)return {modo:"TRAZA_INVALIDA"};
 if(j===i)return {modo:"REPETIDO"};
 // Existing business transitions may skip/reopen stages. Mark that evidence
 // incomplete atomically rather than changing established business semantics.
 if(j!==i+1||!(ahora instanceof Date)||!Number.isFinite(+ahora)||+ahora<Date.parse(ev[i].fecha))return {modo:"INVALIDAR",filtro:{estado:pedido.estado,"trazaOperativa.version":1,"trazaOperativa.completa":true,"trazaOperativa.eventos.id":ev[i].id},update:{$set:{"trazaOperativa.completa":false}}};
 return {modo:"CAPTURAR",filtro:{estado:pedido.estado,"trazaOperativa.version":1,"trazaOperativa.completa":true,"trazaOperativa.eventos.id":ev[i].id},update:{$push:{"trazaOperativa.eventos":{id:eventId(),secuencia:j,etapa:etapas[j],fecha:ahora.toISOString()}}}};
}
module.exports={crearTraza,prepararTransicion};
