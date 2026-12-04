"use strict";
const {copiarSolicitudCaja}=require("./copiaSolicitudCajaPersonal.service");
const MAX=BigInt(Number.MAX_SAFE_INTEGER),id=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v),falla=m=>Object.assign(Error(m),{statusCode:409});
function calcular(entrada){
 const d=copiarSolicitudCaja(null,entrada).input,{usuarioId,tipo,montoMinor,deudaId,cuentaId,cupoTotalOriginalMinor,deltaDeudaOriginalMinor,deltaCupoOriginalMinor,deuda,cuenta}=d;
 if(!id(usuarioId)||!id(deudaId)||!["COMPRA","PAGO"].includes(tipo)||!Number.isSafeInteger(montoMinor)||montoMinor<=0||![deltaDeudaOriginalMinor,deltaCupoOriginalMinor].every(v=>typeof v==="string"&&/^-?(0|[1-9][0-9]*)$/.test(v)&&v.length<=17))throw falla("Original de tarjeta no verificable para simular");
 const accion=d.accion??"ANULACION";if(!["ANULACION","RESTAURACION"].includes(accion))throw falla("Ciclo de tarjeta inválido");const factor=accion==="ANULACION"?-1n:1n;
 const monto=BigInt(montoMinor),ds=BigInt(deltaDeudaOriginalMinor),dc=BigInt(deltaCupoOriginalMinor),pago=tipo==="PAGO";
 if(ds!==(pago?-monto:monto)||pago&&(dc<0n||dc>monto)||!pago&&dc!==-monto)throw falla("Deltas originales de tarjeta contradictorios");
 if(!deuda||String(deuda._id)!==deudaId||String(deuda.usuarioId)!==usuarioId||deuda.tipo!=="TARJETA_CREDITO"||deuda.activa!==true||deuda.moneda!=="COP"||![deuda.saldoMinor,deuda.cupoDisponibleMinor,deuda.cupoTotalMinor,cupoTotalOriginalMinor].every(Number.isSafeInteger)||deuda.saldoMinor<0||deuda.cupoTotalMinor<=0||deuda.cupoTotalMinor!==cupoTotalOriginalMinor||deuda.cupoDisponibleMinor<0||deuda.cupoDisponibleMinor>deuda.cupoTotalMinor)throw falla("Tarjeta vigente o cupo original requieren revisión");
 const saldo=BigInt(deuda.saldoMinor)+factor*ds,cupo=BigInt(deuda.cupoDisponibleMinor)+factor*dc;
 if(saldo<0n||saldo>MAX||cupo<0n||cupo>BigInt(deuda.cupoTotalMinor))throw falla("La anulación simulada excede saldo o cupo; revisa operaciones posteriores");
 let caja=null,cajaSimulada=null;
 if(pago){
  if(!id(cuentaId)||!cuenta||String(cuenta._id)!==cuentaId||String(cuenta.usuarioId)!==usuarioId||cuenta.activa!==true||cuenta.moneda!=="COP"||!Number.isSafeInteger(cuenta.saldoMinor)||cuenta.saldoMinor<0||typeof cuenta.nombre!=="string"||!cuenta.nombre.trim()||cuenta.nombre.length>100||/[\x00-\x1f\x7f]/.test(cuenta.nombre))throw falla("Cuenta original del pago no disponible para simular");
  const nuevo=BigInt(cuenta.saldoMinor)-factor*monto;if(nuevo<0n||nuevo>MAX)throw falla("Caja simulada fuera de rango exacto");caja={id:cuentaId,nombre:cuenta.nombre,saldoMinor:cuenta.saldoMinor};cajaSimulada={...caja,saldoMinor:Number(nuevo)};
 }else if(cuenta!==null||cuentaId!==null)throw falla("Compra de tarjeta sin efecto de caja esperado");
 return{deltasSimulados:{deudaMinor:String(factor*ds),cupoMinor:String(factor*dc),cajaMinor:String(pago?-factor*monto:0n)},observado:{deuda:{saldoMinor:deuda.saldoMinor,cupoDisponibleMinor:deuda.cupoDisponibleMinor,cupoTotalMinor:deuda.cupoTotalMinor},cuenta:caja},simulado:{deuda:{saldoMinor:Number(saldo),cupoDisponibleMinor:Number(cupo),cupoTotalMinor:deuda.cupoTotalMinor},cuenta:cajaSimulada}};
}
module.exports={calcular};
