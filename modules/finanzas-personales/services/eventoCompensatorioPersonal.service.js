"use strict";
const crypto=require("node:crypto");
const auditoria=require("../security/contextoAuditoriaCompensacionPersonal.service");
const HEX=/^[a-f0-9]{64}$/;
function canon(v){
 if(v===null||typeof v==="string"||typeof v==="boolean")return JSON.stringify(v);
 if(typeof v==="number"&&Number.isSafeInteger(v))return String(v);
 if(Array.isArray(v))return "["+v.map(canon).join(",")+"]";
 if(v&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype)
  return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canon(v[k])).join(",")+"}";
 throw new TypeError("Dato no determinístico o inseguro en evento");
}
function originalVerificado(o){
 if(!o||typeof o!=="object"||!["INGRESO","GASTO","PAGO_DEUDA","COBRO_PRESTAMO"].includes(o.tipo)||
  o.tipo==="PAGO_DEUDA"&&typeof o.impactoCaja!=="boolean"||
  !Number.isSafeInteger(o.montoMinor)||o.montoMinor<=0||
  !/^[a-zA-Z0-9_-]{1,128}$/.test(o.usuarioId)||
  !/^[a-zA-Z0-9_-]{1,128}$/.test(o.movimientoId)||
  typeof o.concepto!=="string"||!o.concepto.trim()||
  typeof o.categoria!=="string"||!o.categoria.trim())throw new TypeError("Movimiento original no verificable");
 const credito=o.tipo==="PAGO_DEUDA"&&(o.prestamoId!==undefined||o.montoPagadoRealMinor!==undefined||o.numeroCuota!==undefined);
 if(credito&&(!/^[a-f0-9]{24}$/i.test(o.prestamoId||"")||
  !Number.isInteger(o.numeroCuota)||o.numeroCuota<1||o.numeroCuota>600||
  !Number.isSafeInteger(o.montoPagadoRealMinor)||o.montoPagadoRealMinor<o.montoMinor))
  throw new TypeError("Capital, pago real e identidad del crédito no verificables");
 return Object.freeze({usuarioId:o.usuarioId,movimientoId:o.movimientoId,tipo:o.tipo,montoMinor:o.montoMinor,concepto:o.concepto,categoria:o.categoria,
  ...(o.tipo==="PAGO_DEUDA"?{impactoCaja:o.impactoCaja}:{}),
  ...(credito?{prestamoId:o.prestamoId,numeroCuota:o.numeroCuota,montoPagadoRealMinor:o.montoPagadoRealMinor}:{})});
}
function originalDesdeFuente(f){
 const o={usuarioId:String(f.usuarioId),movimientoId:String(f._id),tipo:f.tipo,montoMinor:f.montoMinor,concepto:f.concepto,categoria:f.categoria};
 if(f.tipo==="PAGO_DEUDA"){
  o.impactoCaja=f.impactoCaja;
  if(f.prestamoId){
   const numero=/^Cuota ([1-9][0-9]{0,2}) confirmada(?: · pendiente de conciliación de origen)?$/.exec(f.descripcion||"");
   o.prestamoId=String(f.prestamoId);o.numeroCuota=numero?Number(numero[1]):NaN;
   o.montoPagadoRealMinor=f.montoPagadoRealMinor??f.montoMinor;
  }
 }
 return originalVerificado(o);
}
function eventoCompensatorio({original,tipo,cambios={},idempotencyKey,prevHash,secuencia,fechaISO,anulacionHash,auditoriaContexto,tarjeta,solicitudTarjetaHuella,ejecucionTarjetaHuella}){
 const anterior=originalVerificado(original);
 const efectosTarjeta=tarjeta===undefined?null:require("./contratoCompensacionTarjetaPersonal.service").deltas(tarjeta,anterior,tipo);
 const conRecibo=solicitudTarjetaHuella!==undefined||ejecucionTarjetaHuella!==undefined;if(conRecibo&&(!efectosTarjeta||!HEX.test(solicitudTarjetaHuella||"")||!HEX.test(ejecucionTarjetaHuella||"")))throw new TypeError("Huellas de intención y ejecución de tarjeta obligatorias");
 // V2 añade únicamente reversión de pagos de deuda, con su efecto de caja explícito.
 // Conservar el payload V1 de ingresos/gastos mantiene verificables los hashes históricos.
 if(anterior.tipo==="PAGO_DEUDA"&&tipo!=="ANULACION"&&tipo!=="RESTAURACION")throw new TypeError("Pago de deuda requiere su flujo específico");
 if(!["CORRECCION","ANULACION","RESTAURACION"].includes(tipo)||typeof idempotencyKey!=="string"||
  !/^[a-zA-Z0-9_-]{1,128}$/.test(idempotencyKey)||!HEX.test(prevHash)||
  !Number.isSafeInteger(secuencia)||secuencia<1||
  typeof fechaISO!=="string"||!/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/.test(fechaISO)||
  Number.isNaN(Date.parse(fechaISO))||new Date(fechaISO).toISOString()!==fechaISO)
  throw new TypeError("Encabezado del evento inválido");
 if(!cambios||typeof cambios!=="object"||Array.isArray(cambios)||Object.getPrototypeOf(cambios)!==Object.prototype)
  throw new TypeError("Cambios inválidos");
 const restaurar=tipo==="RESTAURACION";
 if(restaurar&&(!["INGRESO","GASTO","PAGO_DEUDA"].includes(anterior.tipo)||!HEX.test(anulacionHash||""))||
  !restaurar&&anulacionHash!==undefined)throw new TypeError("Referencia de restauración inválida");
 const keys=Object.keys(cambios);
 const reclasificacion=anterior.tipo==="COBRO_PRESTAMO"||cambios.tipo==="COBRO_PRESTAMO";
 if(reclasificacion&&(tipo!=="CORRECCION"||
  !((anterior.tipo==="COBRO_PRESTAMO"&&cambios.tipo==="INGRESO")||(anterior.tipo==="INGRESO"&&cambios.tipo==="COBRO_PRESTAMO"))||
  keys.some(k=>!["tipo","categoria"].includes(k))))
  throw new TypeError("Reclasificación entre cobro e ingreso requiere conservar el importe");
 if((["ANULACION","RESTAURACION"].includes(tipo)&&keys.length)||(tipo==="CORRECCION"&&!keys.length))
  throw new TypeError("Contenido de corrección o anulación inválido");
 const nuevo={...anterior};
 for(const key of keys){
  if(!["tipo","montoMinor","concepto","categoria"].includes(key))throw new TypeError("Campo no autorizado");
  const v=cambios[key];
  if(key==="montoMinor"&&(!Number.isSafeInteger(v)||v<=0))throw new TypeError("Importe inválido");
  if(key==="tipo"&&!["INGRESO","GASTO","COBRO_PRESTAMO"].includes(v))throw new TypeError("Tipo inválido");
  if(["concepto","categoria"].includes(key)&&(typeof v!=="string"||!v.trim()))throw new TypeError("Texto inválido");
  nuevo[key]=v;
 }
 if(tipo==="CORRECCION"&&keys.every(k=>nuevo[k]===anterior[k]))throw new TypeError("Corrección sin efecto");
 const signed=o=>o.tipo==="PAGO_DEUDA"&&!o.impactoCaja?0n:(["INGRESO","COBRO_PRESTAMO"].includes(o.tipo)?1n:-1n)*BigInt(o.montoPagadoRealMinor??o.montoMinor);
 const delta=efectosTarjeta?BigInt(efectosTarjeta.deltaCajaMinor):tipo==="ANULACION"?-signed(anterior):restaurar?signed(anterior):signed(nuevo)-signed(anterior);
 if(delta>BigInt(Number.MAX_SAFE_INTEGER)||delta<BigInt(Number.MIN_SAFE_INTEGER))
  throw new RangeError("Delta fuera de rango seguro");
 const payload={version:efectosTarjeta?(restaurar?9:8):restaurar?(anterior.tipo==="PAGO_DEUDA"?(anterior.prestamoId?7:6):5):reclasificacion?3:anterior.tipo==="PAGO_DEUDA"?(anterior.prestamoId?4:2):1,usuarioId:anterior.usuarioId,movimientoId:anterior.movimientoId,tipo,secuencia,fechaISO,
  idempotencyKey,prevHash,...(restaurar?{anulacionHash}:{}),original:anterior,cambios:Object.freeze({...cambios}),deltaCajaMinor:String(delta),...(efectosTarjeta?{tarjeta:efectosTarjeta.tarjeta,deltaDeudaMinor:efectosTarjeta.deltaDeudaMinor,deltaCupoMinor:efectosTarjeta.deltaCupoMinor}:{}),...(conRecibo?{solicitudTarjetaHuella,ejecucionTarjetaHuella}:{})};
 auditoria.validar(auditoriaContexto,anterior.usuarioId);
 const documento={...payload,...(auditoriaContexto===undefined?{}:{auditoriaContexto})};
 return Object.freeze({...documento,hashActual:hashEvento(documento)});
}
// El hash liga el compromiso del contexto privado; conserva exactamente el payload legado.
// El resumen público es informativo y no sustituye la evidencia almacenada.
function sinContexto(e){const {hashActual,auditoriaContexto,auditoriaCompromiso,contextoAuditoria,...financiero}=e;return financiero;}
function hashEvento(e){
 auditoria.validar(e.auditoriaContexto,e.usuarioId);
 return crypto.createHash("sha256").update(canon({...sinContexto(e),...auditoria.enlace(e)})).digest("hex");
}
function validarDocumento(e,u){auditoria.validarDocumento(e,u);if(e.contextoAuditoria!==undefined)throw Object.assign(Error("INTEGRIDAD_LEDGER: resumen público almacenado"),{statusCode:409});
 if([8,9].includes(e.version)||["tarjeta","deltaDeudaMinor","deltaCupoMinor","solicitudTarjetaHuella","ejecucionTarjetaHuella"].some(k=>Object.hasOwn(e,k))){
  if(![8,9].includes(e.version)||!e.tarjeta)throw new Error("INTEGRIDAD_LEDGER: versión de tarjeta inconsistente");
  const esperado=eventoCompensatorio({original:e.original,tipo:e.tipo,cambios:e.cambios,idempotencyKey:e.idempotencyKey,prevHash:e.prevHash,secuencia:e.secuencia,fechaISO:e.fechaISO,tarjeta:e.tarjeta,...(e.solicitudTarjetaHuella!==undefined||e.ejecucionTarjetaHuella!==undefined?{solicitudTarjetaHuella:e.solicitudTarjetaHuella,ejecucionTarjetaHuella:e.ejecucionTarjetaHuella}:{}),...(e.tipo==="RESTAURACION"?{anulacionHash:e.anulacionHash}:{})});
  if(e.hashActual!==hashEvento(e)||esperado.hashActual!==hashEvento(sinContexto(e)))throw new Error("INTEGRIDAD_LEDGER: efectos de tarjeta inconsistentes");
 }
}
function verificarCadena(eventos,{prevHash,secuenciaInicial=1}={}){
 if(!Array.isArray(eventos)||!HEX.test(prevHash)||!Number.isSafeInteger(secuenciaInicial)||secuenciaInicial<1)
  throw new TypeError("Cadena inválida");
 let h=prevHash,s=secuenciaInicial;
 const claves=new Set();
 for(const e of eventos){
  if(!e||e.prevHash!==h||e.secuencia!==s||claves.has(e.idempotencyKey))return false;
  const {hashActual}=e;
  if(typeof hashActual!=="string"||!HEX.test(hashActual)||
   hashEvento(e)!==hashActual)return false;
  claves.add(e.idempotencyKey);h=hashActual;s++;
 }
 return true;
}
module.exports={eventoCompensatorio,verificarCadena,canon,originalDesdeFuente,hashEvento,sinContexto,validarDocumento};
