"use strict";
const {fechaVerificable}=require("./fechaPersonal.service");
// Home admite hasta 5000 fuentes por conjunto: préstamos, tarjetas y recurrentes.
const MAX_COMPROMISOS=15000;
function verificarDetalleCompromisos({compromisos,totalMinor,desde,hasta}){
 try{
  if(!Array.isArray(compromisos)||compromisos.length>MAX_COMPROMISOS||
     !Number.isSafeInteger(totalMinor)||totalMinor<0)return false;
  const inicio=fechaVerificable(desde),fin=fechaVerificable(hasta);
  if(!inicio||!fin||+inicio>=+fin)return false;
  let total=0n;
  for(const c of compromisos){
   if(!c||typeof c!=="object"||Array.isArray(c)||
      typeof c.concepto!=="string"||!c.concepto.trim()||
      !Number.isSafeInteger(c.montoMinor)||c.montoMinor<=0)return false;
   const fecha=fechaVerificable(c.fecha);
   if(!fecha||+fecha<+inicio||+fecha>=+fin)return false;
   total+=BigInt(c.montoMinor);
   if(total>BigInt(Number.MAX_SAFE_INTEGER))return false;
  }
  return total===BigInt(totalMinor);
 }catch{return false;}
}
module.exports={verificarDetalleCompromisos,MAX_COMPROMISOS};
