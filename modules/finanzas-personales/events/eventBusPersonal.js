"use strict";
const {EventEmitter}=require("events");
const {copiarSolicitudCaja}=require("../services/copiaSolicitudCajaPersonal.service");
const EVENTS=Object.freeze({GASTO_REGISTRADO:"GASTO_REGISTRADO",INGRESO_DETECTADO:"INGRESO_DETECTADO",PAGO_DEUDA:"PAGO_DEUDA",MOVIMIENTO_PATRIMONIAL:"MOVIMIENTO_PATRIMONIAL",CUENTA_POR_COBRAR_REGISTRADA:"CUENTA_POR_COBRAR_REGISTRADA",CUENTA_POR_COBRAR_COBRADA:"CUENTA_POR_COBRAR_COBRADA",RECORDATORIO_COBRO:"RECORDATORIO_COBRO",MOVIMIENTO_CORREGIDO:"MOVIMIENTO_CORREGIDO",MOVIMIENTO_ANULADO:"MOVIMIENTO_ANULADO",MOVIMIENTO_RESTAURADO:"MOVIMIENTO_RESTAURADO",ACCION_PROGRESO_ACTUALIZADA:"ACCION_PROGRESO_ACTUALIZADA",SALDO_RECONCILIADO:"SALDO_RECONCILIADO",PRESTAMO_PERSONAL_CORREGIDO:"PRESTAMO_PERSONAL_CORREGIDO",REVISION_ORIGEN_PERSONAL_CERRADA_SIN_APLICAR:"REVISION_ORIGEN_PERSONAL_CERRADA_SIN_APLICAR",COMPROMISO_CUOTAS_CREADO:"COMPROMISO_CUOTAS_CREADO",COMPROMISO_CUOTA_PAGADA:"COMPROMISO_CUOTA_PAGADA",COMPROMISO_CUOTA_REVERTIDA:"COMPROMISO_CUOTA_REVERTIDA"});
class PersonalEventBus extends EventEmitter{
 async emitFinancialConAcuse(eventName,event){
  let timer;
  try{
   const copia=copiarSolicitudCaja(null,event).input;
   if(!Object.values(EVENTS).includes(eventName)||typeof copia.eventId!=="string"||!copia.eventId||typeof copia.usuarioId!=="string"||!/^[a-f0-9]{24}$/i.test(copia.usuarioId))throw Error();
   const preparado={...copia,eventName,occurredAt:copia.occurredAt||new Date()},oyentes=this.rawListeners(eventName);
   if(!oyentes.length)throw Error();
   const trabajos=oyentes.map(fn=>Promise.resolve().then(()=>fn.call(this,Object.freeze(copiarSolicitudCaja(null,preparado).input))));
   const plazo=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("PLAZO")),10000);});
   await Promise.race([Promise.all(trabajos),plazo]);
   return{version:"FP_ACUSE_BUS_V1",eventId:copia.eventId,usuarioId:copia.usuarioId,consumidoresConfirmados:oyentes.length};
  }catch{throw Object.assign(Error("No se pudo confirmar consumo del aviso personal"),{code:"ACUSE_BUS_PERSONAL_NO_CONFIRMADO"});}
  finally{if(timer)clearTimeout(timer);}
 }

 emitFinancial(eventName,event){if(!Object.values(EVENTS).includes(eventName))throw new TypeError("Evento financiero personal no permitido");if(!event?.eventId||!event?.usuarioId)throw new TypeError("Evento sin identidad o aislamiento de usuario");return super.emit(eventName,Object.freeze({...event,eventName,occurredAt:event.occurredAt||new Date()}));}
}
const bus=new PersonalEventBus();bus.setMaxListeners(50);module.exports={personalEventBus:bus,PERSONAL_EVENTS:EVENTS};