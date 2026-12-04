"use strict";

// Un trabajo activo por instancia y proceso. No es un lock distribuido ni un timeout.
function crearTrabajoAuxiliar(ejecutar, informarError){
 if(typeof ejecutar!=="function"||typeof informarError!=="function")throw new TypeError("Trabajo auxiliar personal inválido");
 let activo=null;
 return function iniciar(){
  if(activo)return activo;
  activo=Promise.resolve().then(ejecutar)
   .then(()=>({estado:"COMPLETADO"}))
   .catch(async()=>{try{await informarError();}catch{}return{estado:"ERROR"};})
   .finally(()=>{activo=null;});
  return activo;
 };
}
module.exports={crearTrabajoAuxiliar};
