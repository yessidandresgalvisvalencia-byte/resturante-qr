"use strict";
const {cents,safeCents}=require("./dineroExacto");
const METODOS=new Set(["efectivo","transferencia","tarjeta","nequi","daviplata","otro"]);
const invalido=()=>Object.assign(new Error("Los componentes del pago mixto deben ser válidos y sumar exactamente el total"),{statusCode:400});
function validarComponentesPago(total,componentes){
 try{
  if(typeof total!=="string"||total.length>20||!Array.isArray(componentes)||componentes.length<2||componentes.length>20)throw invalido();
  const esperado=cents(total);
  if(esperado<=0n)throw invalido();
  safeCents(esperado);
  let suma=0n;
  const normalizados=componentes.map(c=>{
   if(!c||typeof c!=="object"||Array.isArray(c)||Object.keys(c).some(k=>!["metodo","monto","cuentaId"].includes(k))||!METODOS.has(c.metodo)||typeof c.monto!=="string"||c.monto.length>20||c.cuentaId!=null&&(typeof c.cuentaId!=="string"||!/^[a-f0-9]{24}$/i.test(c.cuentaId)))throw invalido();
   const importe=cents(c.monto);
   if(importe<=0n)throw invalido();
   suma+=importe;
   return {metodo:c.metodo,monto:safeCents(importe),cuentaId:c.cuentaId?.toLowerCase()||null};
  });
  if(suma!==esperado)throw invalido();
  return normalizados;
 }catch{throw invalido();}
}
module.exports={validarComponentesPago};
