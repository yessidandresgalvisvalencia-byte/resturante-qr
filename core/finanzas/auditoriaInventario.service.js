"use strict";
function auditarInventario({scope,snapshot}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C013",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros))return r("NO_EVALUABLE","INVENTARIO_NO_ACREDITADO");
 const keys=["empresaId","sedeId","corte"];
 if(keys.some(k=>!scope[k]||snapshot[k]!==scope[k])||!Number.isFinite(Date.parse(scope.corte)))return r("ERROR","SCOPE_INVALIDO");
 const ids=new Set(),hallazgos=[];
 for(const v of snapshot.registros){
  if(!v||keys.some(k=>v[k]!==scope[k])||typeof v.id!=="string"||!v.id||ids.has(v.id)||v.anulado!==false)return r("ERROR","REGISTRO_INVALIDO");
  ids.add(v.id);
  if(typeof v.cantidad!=="number"||!Number.isFinite(v.cantidad)||typeof v.costo!=="number"||!Number.isFinite(v.costo))return r("ERROR","IMPORTE_INVALIDO");
  if(v.cantidad<0||v.costo<0)hallazgos.push({id:v.id,codigo:"EXISTENCIA_O_COSTO_NEGATIVO"});
  if(v.cantidad>0&&v.estado==="agotado")hallazgos.push({id:v.id,codigo:"ESTADO_AGOTADO_INCONSISTENTE"});
  if(v.fechaVencimiento!=null){
   const fecha=Date.parse(v.fechaVencimiento);
   if(!Number.isFinite(fecha))return r("ERROR","FECHA_INVALIDA");
   if(v.cantidad>0&&fecha<Date.parse(scope.corte))hallazgos.push({id:v.id,codigo:"EXISTENCIA_CON_FECHA_VENCIDA"});
  }
 }
 return r(hallazgos.length?"HALLAZGO":"NO_EVALUABLE",hallazgos.length?"INCONSISTENCIAS_REGISTRADAS":"SIN_CONTEO_FISICO_INDEPENDIENTE",{alcance:"EXISTENCIAS_REGISTRADAS_AL_CORTE",registros:ids.size,hallazgos});
}
function auditarValoracion({scope,snapshot}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C014",version:"1.0.0",estado,codigo,evidencia});
 const integridad=auditarInventario({scope,snapshot});
 if(integridad.estado==="ERROR"||!snapshot?.completo||!scope)return r("NO_EVALUABLE","INVENTARIO_NO_VALIDADO");
 if(!Array.isArray(snapshot.registros)||integridad.codigo==="INVENTARIO_NO_ACREDITADO")return r("NO_EVALUABLE","INVENTARIO_NO_VALIDADO");
 const {cents,exactProduct}=require("./dineroExacto");
 let total=0n;const pendientes=[];
 for(const v of snapshot.registros){
  if(v.cantidad===0&&v.costo>=0)continue;
  if(v.cantidad<0||v.costo<=0){pendientes.push({id:v.id,codigo:"COSTO_O_CANTIDAD_NO_ACREDITADO"});continue;}
  try{total+=exactProduct(cents(v.costo),v.cantidad,"inventario");}catch{pendientes.push({id:v.id,codigo:"PRECISION_NO_ACREDITADA"});}
 }
 return r("NO_EVALUABLE","BASE_DE_COSTO_UNITARIO_NO_CERTIFICADA",{valorHipoteticoCentavos:String(total),pendientes,alcance:"ESCENARIO_CANTIDAD_POR_COSTO_REGISTRADO_NO_VALORACION_CONTABLE"});
}
module.exports={auditarInventario,auditarValoracion};
