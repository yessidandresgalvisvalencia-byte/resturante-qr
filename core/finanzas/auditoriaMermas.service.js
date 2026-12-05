"use strict";
const {cents,exactProduct,quantityParts}=require("./dineroExacto");
function unidades(v){if(v===0)return 0n;const p=quantityParts(v);return p.units*1000000n/p.denominator;}
function auditarMermas({scope,snapshot}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C017",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros))return r("NO_EVALUABLE","MOVIMIENTOS_NO_ACREDITADOS");
 const keys=["empresaId","sedeId","periodo","moneda"];
 if(keys.some(k=>!scope[k]||snapshot[k]!==scope[k])||scope.moneda!=="COP")return r("ERROR","SCOPE_INVALIDO");
 const ids=new Set(),hallazgos=[],pendientes=[];let valor=0n,mermas=0;
 for(const v of snapshot.registros){
  if(!v||keys.some(k=>v[k]!==scope[k])||typeof v.id!=="string"||!v.id||ids.has(v.id))return r("ERROR","REGISTRO_INVALIDO");
  ids.add(v.id);
  if(!["entrada","salida","ajuste","traslado"].includes(v.tipo))return r("ERROR","TIPO_INVALIDO");
  try{
   const q=unidades(v.cantidad),a=unidades(v.stockAnterior),b=unidades(v.stockNuevo);
   if((v.tipo==="entrada"&&b-a!==q)||(v.tipo==="salida"&&a-b!==q))hallazgos.push({id:v.id,codigo:"VARIACION_STOCK_INCONSISTENTE"});
   if(v.motivo!=="desperdicio")continue;
   if(v.tipo!=="salida"||q===0n||a-b!==q){hallazgos.push({id:v.id,codigo:"DESPERDICIO_INCONSISTENTE"});continue;}
   mermas++;
   const costo=cents(v.costoUnitario);
   if(costo<=0n){pendientes.push({id:v.id,codigo:"COSTO_NO_ACREDITADO"});continue;}
   valor+=exactProduct(costo,v.cantidad,"merma");
  }catch{pendientes.push({id:v.id,codigo:"DATOS_O_PRECISION_NO_ACREDITADOS"});}
 }
 return r(hallazgos.length?"HALLAZGO":"NO_EVALUABLE",hallazgos.length?"MOVIMIENTOS_INCONSISTENTES":"PERDIDAS_REALES_NO_CERTIFICADAS",{alcance:"DESPERDICIOS_DECLARADOS_VALORADOS_AL_COSTO_UNITARIO_REGISTRADO",registros:ids.size,mermas,valorRegistradoCentavos:String(valor),hallazgos,pendientes});
}
module.exports={auditarMermas};
