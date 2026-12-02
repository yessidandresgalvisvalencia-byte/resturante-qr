"use strict";
// Admisión compartida: calcula capacidad leyendo fuentes, sin alterarlas.
// El cursor mutable solo serializa; no sustituye los recuentos verificados.
// La revisión ya existente fuerza un conflicto entre ambas colecciones incluso
// cuando los traspasos concurrentes afectan cuentas distintas del mismo dueño.
async function confirmarEnSesion(usuarioId,session){
 await require("./proteccionOriginalCompensadoPersonal.service").serializarEscrituraFuente(usuarioId,session);
 return require("./verificacionTraspasosCuentaPersonal.service").verificarEnSesion(usuarioId,{session});
}
module.exports={confirmarEnSesion};
