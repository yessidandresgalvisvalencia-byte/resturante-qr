"use strict";
// Admisión compartida: calcula capacidad leyendo fuentes, sin alterarlas.
// El cursor mutable solo serializa; no sustituye los recuentos verificados.
// La revisión ya existente fuerza un conflicto entre ambas colecciones incluso
// cuando los traspasos concurrentes afectan cuentas distintas del mismo dueño.
async function confirmarEnSesion(usuarioId,session){
 const mongoose=require("mongoose");if(!mongoose.isObjectIdOrHexString(usuarioId))throw new TypeError("Propietario válido requerido");
 const dueno=String(usuarioId).toLowerCase();
 await require("./proteccionOriginalCompensadoPersonal.service").serializarEscrituraFuente(dueno,session);
 return require("./verificacionTraspasosCuentaPersonal.service").verificarEnSesion(dueno,{session});
}
module.exports={confirmarEnSesion};
