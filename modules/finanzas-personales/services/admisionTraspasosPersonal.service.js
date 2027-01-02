"use strict";
// Admisión compartida: calcula capacidad leyendo fuentes, sin alterarlas.
// El cursor mutable solo serializa; no sustituye los recuentos verificados.
// La revisión ya existente fuerza un conflicto entre ambas colecciones incluso
// cuando los traspasos concurrentes afectan cuentas distintas del mismo dueño.
async function confirmarEnSesion(usuarioId,session){
 const mongoose=require("mongoose");if(!mongoose.isObjectIdOrHexString(usuarioId))throw new TypeError("Propietario válido requerido");
 const dueno=String(usuarioId).toLowerCase();
 await require("./proteccionOriginalCompensadoPersonal.service").serializarEscrituraFuente(dueno,session);
 const G=require("./verificacionTraspasosCuentaPersonal.service"),s=await G.verificarEnSesion(dueno,{session}),p=s.reservasRestauracion;
 if(!Number.isSafeInteger(p)||p<0)throw Object.assign(Error("Reserva de restauración no verificable"),{statusCode:503});
 if(p){const N=require("./transferenciaDirectaPersonal.service"),c=s.capacidadDirectas;
  if(!c||![c.registros,c.recibosBytes,c.transporteBytes].every(v=>Number.isSafeInteger(v)&&v>=0))throw Object.assign(Error("Capacidad de restauración no verificable"),{statusCode:503});
  if(s.eventos.length+s.directas+p>G.MAX_EVENTOS||c.registros+p>N.MAX||c.recibosBytes+p*1024*1024>N.MAX_BYTES||c.transporteBytes+p*1024*1024>N.MAX_BYTES)throw Object.assign(Error("Conserva capacidad para restaurar transferencias anuladas"),{statusCode:409});
 }
 return s;
}
module.exports={confirmarEnSesion};
