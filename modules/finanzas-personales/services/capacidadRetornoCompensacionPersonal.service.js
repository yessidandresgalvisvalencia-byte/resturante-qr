"use strict";
const {vigente}=require("./estadoCompensadoPersonal.service");
const MAX_EVENTOS=10000;
const fallo=(m,c=409)=>Object.assign(Error(m),{statusCode:c});
// Solo sobre la cadena completa ya verificada en el snapshot del registrador.
function capacidadRetorno(cadena){
 if(!Array.isArray(cadena)||cadena.length>MAX_EVENTOS)throw fallo("Capacidad compensatoria no verificable",422);
 const grupos=new Map();let usuario;
 for(const e of cadena){
  if(!e||typeof e.usuarioId!=="string"||typeof e.movimientoId!=="string"||usuario!==undefined&&usuario!==e.usuarioId)throw fallo("INTEGRIDAD_LEDGER: capacidad de otro propietario");
  usuario=e.usuarioId;
  if(!grupos.has(e.movimientoId))grupos.set(e.movimientoId,[]);
  grupos.get(e.movimientoId).push(e);
 }
 const anuladas=new Map();
 for(const [id,es] of grupos){
  let estado;try{estado=vigente(es[0].original,es);}catch{throw fallo("INTEGRIDAD_LEDGER: ciclo compensatorio no verificable");}
  if(estado.anulado)anuladas.set(id,es.at(-1).hashActual);
 }
 return{ocupados:cadena.length,reservados:anuladas.size,anuladas};
}
function exigirCupoRetorno(cadena,evento){
 const antes=capacidadRetorno(cadena),anulada=antes.anuladas.get(evento.movimientoId);
 if(antes.ocupados>=MAX_EVENTOS)throw fallo("Ledger compensatorio alcanza el límite verificable; requiere ampliación de capacidad",422);
 let reservados=antes.reservados;
 if(evento.tipo==="ANULACION"){
  if(anulada)throw fallo("Movimiento ya anulado; no reservar dos retornos");
  reservados++;
 }else if(evento.tipo==="RESTAURACION"){
  if(!anulada||anulada!==evento.anulacionHash)throw fallo("Anulación exacta no verificable para consumir retorno");
  reservados--;
 }else if(evento.tipo!=="CORRECCION"||anulada)throw fallo("Operación compensatoria no verificable para capacidad");
 const ocupados=antes.ocupados+1,total=ocupados+reservados;
 // Históricos sin cupo reservado pueden recuperar lo que físicamente cabe,
 // sin empeorar su déficit. Nunca autoriza superar el límite de lectura.
 if(total>MAX_EVENTOS&&!(evento.tipo==="RESTAURACION"&&total<=antes.ocupados+antes.reservados))
  throw fallo("Conserva cupo para restaurar movimientos anulados; requiere ampliación de capacidad");
 return{ocupados,reservados};
}
module.exports={MAX_EVENTOS,capacidadRetorno,exigirCupoRetorno};
