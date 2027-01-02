"use strict";
const {vigente}=require("./estadoCompensadoPersonal.service");
const {eventoCompensatorio}=require("./eventoCompensatorioPersonal.service");
const {MAX_BYTES,MAX_EVENTOS,bytesEvento,bytesCadena}=require("./bytesCompensacionPersonal.service");
const fallo=(m,c=409)=>Object.assign(Error(m),{statusCode:c});
function reservaRetorno(anulacion){
 // Original e identidad no cambian mientras esté anulado. Clave máxima y
 // 16KiB para contexto validado/overhead del esquema vigente, no para dinero.
 const retorno=eventoCompensatorio({original:anulacion.original,tipo:"RESTAURACION",cambios:{},
  idempotencyKey:"r".repeat(128),fechaISO:"2026-01-01T00:00:00.000Z",prevHash:"0".repeat(64),
  secuencia:MAX_EVENTOS,anulacionHash:anulacion.hashActual,...(anulacion.tarjeta?{tarjeta:anulacion.tarjeta}:{}),...(anulacion.solicitudTarjetaHuella?{solicitudTarjetaHuella:"0".repeat(64),ejecucionTarjetaHuella:"0".repeat(64)}:{})});
 return bytesEvento(retorno)+16*1024;
}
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
 const anuladas=new Map(),retornosBytes=new Map();let bytesReservados=0;
 for(const [id,es] of grupos){
  let estado;try{estado=vigente(es[0].original,es);}catch{throw fallo("INTEGRIDAD_LEDGER: ciclo compensatorio no verificable");}
  if(estado.anulado){const ultima=es.at(-1),cota=reservaRetorno(ultima);anuladas.set(id,ultima.hashActual);retornosBytes.set(id,cota);bytesReservados+=cota;}
 }
 return{ocupados:cadena.length,reservados:anuladas.size,anuladas,retornosBytes,bytesOcupados:bytesCadena(cadena),bytesReservados};
}
function exigirPresupuestoRetorno(antes,despues,evento){
 const nuevos=despues.bytesOcupados-antes.bytesOcupados;
 if(!Number.isSafeInteger(nuevos)||nuevos<=0||despues.bytesOcupados>MAX_BYTES)throw fallo("El historial de ajustes supera la capacidad verificable; conserva sus originales y solicita revisión",422);
 if(evento.tipo==="RESTAURACION"&&nuevos>(antes.retornosBytes.get(evento.movimientoId)||0))throw fallo("La restauración supera el espacio reservado para recuperarla; solicita revisión de capacidad");
 const total=despues.bytesOcupados+despues.bytesReservados;
 if(total>MAX_BYTES&&!(evento.tipo==="RESTAURACION"&&total<=antes.bytesOcupados+antes.bytesReservados))throw fallo("No queda espacio para conservar la recuperación de los movimientos anulados; solicita revisión de capacidad");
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
 const bytesReservados=antes.bytesReservados+(evento.tipo==="ANULACION"?reservaRetorno(evento):evento.tipo==="RESTAURACION"?-antes.retornosBytes.get(evento.movimientoId):0);
 const despues={ocupados,reservados,bytesOcupados:antes.bytesOcupados+bytesEvento(evento),bytesReservados};
 exigirPresupuestoRetorno(antes,despues,evento);
 return{...despues,anterior:antes};
}
module.exports={MAX_EVENTOS,MAX_BYTES,capacidadRetorno,exigirCupoRetorno,reservaRetorno,exigirPresupuestoRetorno};
