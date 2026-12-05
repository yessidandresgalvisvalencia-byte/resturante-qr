"use strict";
const {createHash}=require("node:crypto");
function generarAlertasAuditoria(informe){
 const s=informe?.scope;
 if(!s||!["empresaId","sedeId","cuentaId"].every(k=>typeof s[k]==="string"&&s[k])||!Array.isArray(informe.controles))return [];
 return informe.controles.filter(c=>c.estado==="HALLAZGO"||c.estado==="ERROR"||c.estado==="NO_EVALUABLE").map(c=>{
  const tipo=c.estado==="HALLAZGO"?"HALLAZGO_FINANCIERO":c.estado==="ERROR"?"ERROR_TECNICO":"EVIDENCIA_PENDIENTE";
  const clave=createHash("sha256").update(JSON.stringify([s.empresaId,s.sedeId,s.cuentaId,c.control,tipo,c.codigo])).digest("hex");
  return {clave,empresaId:s.empresaId,sedeId:s.sedeId,cuentaId:s.cuentaId,control:c.control,tipo,codigo:c.codigo,prioridad:c.clasificacion?.prioridad||"NO_DETERMINADA",accion:c.clasificacion?.accion||"Revisar evidencia",periodo:s.periodo,capturadoAt:informe.capturadoAt};
 });
}
// Process-local suppression only; does not certify resolution or durable delivery.
function crearFiltroAlertas({ttlMs=86400000,max=10000,ahora=Date.now}={}){
 if(!Number.isSafeInteger(ttlMs)||ttlMs<1||!Number.isSafeInteger(max)||max<1)throw Error("CONFIGURACION_INVALIDA");
 const vistas=new Map();
 return alertas=>{
  const t=ahora(),salida=[];
  for(const [k,v] of vistas)if(t-v>=ttlMs)vistas.delete(k);
  for(const a of alertas){
   if(vistas.has(a.clave))continue;
   if(vistas.size>=max)vistas.delete(vistas.keys().next().value);
   vistas.set(a.clave,t);salida.push(a);
  }
  return salida;
 };
}
function crearControlEmisiones({ttlMs=86400000,max=10000,ahora=Date.now}={}){
 if(!Number.isSafeInteger(ttlMs)||ttlMs<1||!Number.isSafeInteger(max)||max<1)throw Error("CONFIGURACION_INVALIDA");
 const emitidas=new Map();
 return {
  pendientes(alertas){const t=ahora(),vistas=new Set();for(const [k,v] of emitidas)if(t-v>=ttlMs)emitidas.delete(k);return alertas.filter(a=>{if(emitidas.has(a.clave)||vistas.has(a.clave))return false;vistas.add(a.clave);return true;});},
  registrar(claves){for(const k of claves){if(typeof k!=="string"||!k)continue;emitidas.delete(k);if(emitidas.size>=max)emitidas.delete(emitidas.keys().next().value);emitidas.set(k,ahora());}}
 };
}
module.exports={generarAlertasAuditoria,crearFiltroAlertas,crearControlEmisiones};
