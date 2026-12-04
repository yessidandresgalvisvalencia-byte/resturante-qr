"use strict";
const {copiarSolicitudCaja}=require("./copiaSolicitudCajaPersonal.service");
const id=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v),fallo=()=>{throw new TypeError("Contrato compensatorio de tarjeta no verificable");};
function normalizar(tarjeta,original){
 const copia=copiarSolicitudCaja(null,{tarjeta,original}).input,t=copia.tarjeta;original=copia.original;
 if(!t||Object.getPrototypeOf(t)!==Object.prototype||Object.keys(t).sort().join(",")!=="cuentaId,cupoTotalMinor,deltaCupoOriginalMinor,deltaDeudaOriginalMinor,deudaId,reciboHash,solicitudId,tipoOperacion,version"||t.version!=="FP_COMPENSACION_TARJETA_V1"||!id(t.deudaId)||typeof t.solicitudId!=="string"||!/^tarjeta_[A-Za-z0-9_-]{8,80}$/.test(t.solicitudId)||typeof t.reciboHash!=="string"||!/^[a-f0-9]{64}$/.test(t.reciboHash)||!Number.isSafeInteger(t.cupoTotalMinor)||t.cupoTotalMinor<=0||!["COMPRA","PAGO"].includes(t.tipoOperacion)||![t.deltaCupoOriginalMinor,t.deltaDeudaOriginalMinor].every(v=>typeof v==="string"&&/^-?(0|[1-9][0-9]*)$/.test(v)&&v.length<=17)||!original||!Number.isSafeInteger(original.montoMinor)||original.montoMinor<=0||original.prestamoId!==undefined||original.numeroCuota!==undefined||original.montoPagadoRealMinor!==undefined)fallo();
 const pago=t.tipoOperacion==="PAGO",m=BigInt(original.montoMinor),ds=BigInt(t.deltaDeudaOriginalMinor),dc=BigInt(t.deltaCupoOriginalMinor),total=BigInt(t.cupoTotalMinor);
 if(original.tipo!==(pago?"PAGO_DEUDA":"GASTO")||pago&&original.impactoCaja!==true||ds!==(pago?-m:m)||pago&&(!id(t.cuentaId)||dc<0n||dc>m||dc>total)||!pago&&(t.cuentaId!==null||dc!==-m||m>total)||String(ds)!==t.deltaDeudaOriginalMinor||String(dc)!==t.deltaCupoOriginalMinor)fallo();
 return Object.freeze(t);
}
function deltas(tarjeta,original,tipo){
 const t=normalizar(tarjeta,original);if(!["ANULACION","RESTAURACION"].includes(tipo))fallo();const signo=tipo==="ANULACION"?-1n:1n;
 return{tarjeta:t,deltaDeudaMinor:String(signo*BigInt(t.deltaDeudaOriginalMinor)),deltaCupoMinor:String(signo*BigInt(t.deltaCupoOriginalMinor)),deltaCajaMinor:String(t.tipoOperacion==="COMPRA"?0n:-signo*BigInt(original.montoMinor))};
}
function desdeRecibo(r){
 require("./operacionTarjetaRecuperablePersonal.service").verificar(r);
 const original=require("./eventoCompensatorioPersonal.service").originalDesdeFuente(r.transaccion);
 return normalizar({version:"FP_COMPENSACION_TARJETA_V1",tipoOperacion:r.tipo,deudaId:String(r.deudaId),solicitudId:r.solicitudId,reciboHash:r.hashActual,cuentaId:r.cuentaDespues?String(r.cuentaDespues._id):null,cupoTotalMinor:r.deudaAntes.cupoTotalMinor,deltaDeudaOriginalMinor:String(BigInt(r.deudaDespues.saldoMinor)-BigInt(r.deudaAntes.saldoMinor)),deltaCupoOriginalMinor:String(BigInt(r.deudaDespues.cupoDisponibleMinor)-BigInt(r.deudaAntes.cupoDisponibleMinor))},original);
}
function verificarFuente(e,f){
 const t=normalizar(e.tarjeta,e.original),pago=t.tipoOperacion==="PAGO";
 if(String(f?._id)!==e.movimientoId||String(f.usuarioId)!==e.usuarioId||f.tipo!==(pago?"PAGO_DEUDA":"GASTO")||f.montoMinor!==e.original.montoMinor||f.moneda!=="COP"||f.impactoCaja!==pago||f.medioPago!==(pago?"DEBITO":"CREDITO")||f.prestamoId||f.recurrente||f.recurrenteOrigenId||f.montoPagadoRealMinor!==undefined&&f.montoPagadoRealMinor!==null||pago&&String(f.cuentaId)!==t.cuentaId||!pago&&(f.cuenta!=="TARJETA:"+t.deudaId||f.cuentaId!=null))fallo();
 return t;
}
module.exports={normalizar,deltas,desdeRecibo,verificarFuente};
