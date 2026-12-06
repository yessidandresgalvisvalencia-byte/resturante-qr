"use strict";
const {cents,saleAmounts}=require("./dineroExacto");
function auditarRentabilidad({scope,snapshot}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C016",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros))return r("NO_EVALUABLE","VENTAS_NO_ACREDITADAS");
 const keys=["empresaId","sedeId","periodo","moneda"];
 if(keys.some(k=>!scope[k]||snapshot[k]!==scope[k])||scope.moneda!=="COP")return r("ERROR","SCOPE_INVALIDO");
 const ids=new Set(),hallazgos=[],pendientes=[];
 for(const v of snapshot.registros){
  if(!v||keys.some(k=>v[k]!==scope[k])||typeof v.id!=="string"||!v.id||ids.has(v.id)||!["pagada","pendiente","anulada"].includes(v.estado))return r("ERROR","REGISTRO_INVALIDO");
  ids.add(v.id);if(v.estado==="anulada")continue;
  try{
   const esperado=saleAmounts({precioUnitario:v.precioUnitario,precio:v.total,costoUnitario:v.costoUnitario,cantidad:v.cantidad});
   const costo=cents(v.costoTotal),utilidad=cents(v.utilidadBruta),total=cents(v.total);
   if(costo!==cents(esperado.costoTotal))hallazgos.push({id:v.id,codigo:"COSTO_TOTAL_INCONSISTENTE",diferenciaCentavos:String(costo-cents(esperado.costoTotal))});
   if(utilidad!==total-costo)hallazgos.push({id:v.id,codigo:"UTILIDAD_INCONSISTENTE",diferenciaCentavos:String(utilidad-total+costo)});
   if(typeof v.margenBruto!=="number"||!Number.isFinite(v.margenBruto))pendientes.push({id:v.id,codigo:"MARGEN_NO_ACREDITADO"});
   else if(v.margenBruto!==esperado.margenBruto)hallazgos.push({id:v.id,codigo:"MARGEN_DIFIERE_CONTRATO_ACTUAL"});
   if(costo>total)hallazgos.push({id:v.id,codigo:"VENTA_BAJO_COSTO_REGISTRADO",diferenciaCentavos:String(costo-total)});
   if(costo===0n||cents(v.costoUnitario)===0n)pendientes.push({id:v.id,codigo:"COSTO_CERO_NO_ACREDITADO"});
  }catch{pendientes.push({id:v.id,codigo:"DATOS_O_PRECISION_NO_ACREDITADOS"});}
 }
 return r(hallazgos.length?"HALLAZGO":"NO_EVALUABLE",hallazgos.length?"DIFERENCIAS_RENTABILIDAD_REGISTRADA":"COSTOS_REALES_NO_CERTIFICADOS",{alcance:"ARITMETICA_DE_VENTAS_NO_RENTABILIDAD_NETA",registros:ids.size,hallazgos,pendientes});
}
module.exports={auditarRentabilidad};
