"use strict";
// No storage implementation here: reuse the shared GRUK fencing provider when approved.
// A lease is not sufficient unless the provider fences each persistent effect atomically.
function crearCoordinacionAuditoria({proveedor}={}){
 const disponible=proveedor&&["adquirir","ejecutarProtegido","liberar"].every(k=>typeof proveedor[k]==="function");
 return async function coordinar({empresaId,ejecutar}={}){
  if(typeof empresaId!=="string"||!/^[a-f0-9]{24}$/.test(empresaId)||typeof ejecutar!=="function")throw Error("COORDINACION_ENTRADA_INVALIDA");
  if(!disponible)return {estado:"COORDINACION_NO_DISPONIBLE"};
  const alcance=Object.freeze({empresaId,recurso:"AUDITORIA_FINANCIERA"});
  const lease=await proveedor.adquirir(alcance);
  if(!lease)return {estado:"OCUPADO"};
  try{
   if(typeof lease.token!=="string"||!lease.token||typeof lease.fence!=="string"||!/^[1-9][0-9]*$/.test(lease.fence)||lease.empresaId!==empresaId||lease.recurso!==alcance.recurso)throw Error("COORDINACION_LEASE_INVALIDO");
   // The provider must enforce scope, expiry and monotonic fencing at the effect boundary.
   const protegido=efecto=>{if(typeof efecto!=="function")throw Error("COORDINACION_EFECTO_INVALIDO");return proveedor.ejecutarProtegido(alcance,lease,efecto);};
   return {estado:"COMPLETADO",resultado:await ejecutar({protegido})};
  }finally{await proveedor.liberar(alcance,lease);}
 };
}
module.exports={crearCoordinacionAuditoria};
