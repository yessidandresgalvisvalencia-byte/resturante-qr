"use strict";
const crypto=require("node:crypto");
const mongoose=require("mongoose");
const Transaccion=require("../models/TransaccionPersonal");
const Evento=require("../models/EventoCompensatorioPersonal");
const Cuenta=require("../models/cuentaFinanciera.model");
const Outbox=require("../models/outboxPersonal.model");
const {crearRegistrador,leerCadenaVerificada}=require("./registradorCompensacionPersonal.service");
const {vigente}=require("./estadoCompensadoPersonal.service");
const {filtroSaldoSeguro}=require("./limitesSaldoPersonal.service");
const {liberarReserva}=require("./liberarReservaCompensadaPersonal.service");
const {restaurarReserva}=require("./restaurarReservaCompensadaPersonal.service");
const {canon}=require("./eventoCompensatorioPersonal.service");
const {serializarEscrituraFuente}=require("./proteccionOriginalCompensadoPersonal.service");
const auditoria=require("../security/contextoAuditoriaCompensacionPersonal.service");
const Registro=require("./auditoriaRegistroPersonal.service");
const {copiarSolicitudCaja}=require("./copiaSolicitudCajaPersonal.service");
const registrar=crearRegistrador();
const error=(mensaje,statusCode=409)=>Object.assign(new Error(mensaje),{statusCode});
// Evento, saldo, reserva y outbox se confirman juntos sin modificar el asiento original.
function crearAplicador({OutboxModelo=Outbox}={}){
 return async function compensar(solicitud,opciones={}){
  const {usuarioId,movimientoId,tipo,cambios={},idempotencyKey,anulacionHash}=copiarSolicitudCaja(null,solicitud).input;
  if(!mongoose.isObjectIdOrHexString(usuarioId)||!mongoose.isObjectIdOrHexString(movimientoId))
   throw error("Usuario o movimiento inválido",400);
  if(typeof idempotencyKey!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(idempotencyKey))
   throw error("Idempotencia obligatoria",400);
  if(cambios?.tipo!==undefined&&!["INGRESO","GASTO"].includes(cambios.tipo))
   throw error("Reclasificación requiere el flujo de cuentas por cobrar",400);
  if(cambios?.concepto!==undefined&&(typeof cambios.concepto!=="string"||cambios.concepto.length>140)||
     cambios?.categoria!==undefined&&(typeof cambios.categoria!=="string"||cambios.categoria.length>80))
   throw error("Texto de corrección inválido",400);
  if(tipo==="RESTAURACION"&&!/^[a-f0-9]{64}$/.test(anulacionHash||""))throw error("Anulación exacta obligatoria",400);
  const contexto=auditoria.resolver(usuarioId,{capturarContexto:opciones.capturarContexto});
  const session=await mongoose.startSession();
  try{
   let evento;
   await session.withTransaction(async()=>{
    // Un recibo ya existente se valida en el snapshot completo sin escribir el
    // contador de coordinación. En una carrera nueva, el conflicto de escritura
    // obliga a reintentar y entonces observar el recibo confirmado.
    const reciboExistente=await Evento.exists({usuarioId:String(usuarioId),movimientoId:String(movimientoId),idempotencyKey}).session(session);
    if(!reciboExistente)await serializarEscrituraFuente(usuarioId,session);
    const fuente=await Transaccion.findOne({_id:movimientoId,usuarioId}).select("+auditoriaRegistro").session(session).lean();
    if(!fuente)throw error("Movimiento no disponible",404);
    Registro.verificar(fuente);
    if(fuente.estado!=="ACTIVA"||!["INGRESO","GASTO"].includes(fuente.tipo)||
       fuente.moneda!=="COP"||fuente.impactoCaja!==true||fuente.medioPago==="CREDITO"||
       fuente.recurrente||fuente.prestamoId||!fuente.cuentaId)
     throw error("Movimiento requiere tratamiento especial; compensación de caja bloqueada");
    if(fuente.recurrenteOrigenId&&(!["ANULACION","RESTAURACION"].includes(tipo)||fuente.tipo!=="GASTO"))
     throw error("El abono vinculado solo admite anulación o restauración compensatoria");
    const original={usuarioId:String(fuente.usuarioId),movimientoId:String(fuente._id),
     tipo:fuente.tipo,montoMinor:fuente.montoMinor,concepto:fuente.concepto,categoria:fuente.categoria};
    const {cadena}=await leerCadenaVerificada(original.usuarioId,{session});
    const historial=cadena.filter(e=>e.movimientoId===original.movimientoId);
    const estado=vigente(original,historial);
    const repetido=historial.find(e=>e.idempotencyKey===idempotencyKey);
    if(repetido){
     if(repetido.tipo!==tipo||canon(repetido.cambios)!==canon(cambios)||tipo==="RESTAURACION"&&repetido.anulacionHash!==anulacionHash)
      throw error("Clave idempotente reutilizada con datos distintos");
     evento=repetido;return; // Ya fue confirmado: no volver a tocar cuenta, reserva ni outbox.
    }
    if(tipo==="RESTAURACION"){
     if(!estado.anulado||historial.at(-1)?.hashActual!==anulacionHash||historial.at(-1)?.tipo!=="ANULACION")
      throw error("La anulación cambió; vuelve a consultar antes de restaurar");
    }else if(estado.anulado)throw error("Movimiento ya anulado");
    const auditoriaContexto=copiarSolicitudCaja(null,{contexto:contexto()}).input.contexto;
    let reservaRecurrente;
    if(fuente.recurrenteOrigenId){
     const ajustarReserva=tipo==="RESTAURACION"?restaurarReserva:liberarReserva;
     reservaRecurrente=await ajustarReserva({usuarioId,fuente,montoMinor:estado.actual.montoMinor,session});
    }
    evento=await registrar({original:estado.actual,tipo,cambios,idempotencyKey,
     fechaISO:new Date().toISOString(),auditoriaContexto,...(tipo==="RESTAURACION"?{anulacionHash}:{})},{session});
    const delta=Number(BigInt(evento.deltaCajaMinor));
    if(!Number.isSafeInteger(delta))throw error("Delta de caja fuera de rango");
    const cuenta=await Cuenta.findOneAndUpdate({_id:fuente.cuentaId,usuarioId,
     activa:true,moneda:"COP",...filtroSaldoSeguro(delta)},{$inc:{saldoMinor:delta}},
     {session,returnDocument:"after"});
    if(!cuenta)throw error("Cuenta no disponible o saldo insuficiente para compensar");
    await OutboxModelo.create([{usuarioId,eventId:crypto.randomUUID(),
     eventName:tipo==="RESTAURACION"?"MOVIMIENTO_RESTAURADO":tipo==="ANULACION"?"MOVIMIENTO_ANULADO":"MOVIMIENTO_CORREGIDO",
     aggregateId:fuente._id,payload:{transaccionId:String(fuente._id),
      compensacionHash:evento.hashActual,secuencia:evento.secuencia,...(tipo==="RESTAURACION"?{anulacionHash}:{}),
      ...(reservaRecurrente?{reservaRecurrente:{origenId:String(fuente.recurrenteOrigenId),
       periodoInicio:reservaRecurrente.periodoInicio,periodoFin:reservaRecurrente.periodoFin,
       reservadoMinor:reservaRecurrente.reservadoMinor,importeCuotaMinor:reservaRecurrente.importeCuotaMinor}}:{}),
      deltaCajaMinor:evento.deltaCajaMinor,antes:estado.actual,
      despues:tipo==="ANULACION"?null:{...estado.actual,...cambios}}}],{session});
   },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
   return evento;
  }finally{await session.endSession();}
 };
}
module.exports={crearAplicador};
