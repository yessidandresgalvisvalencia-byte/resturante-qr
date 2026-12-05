"use strict";
function auditarFiscal({scope,snapshot}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C019",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros))return r("NO_EVALUABLE","DOCUMENTOS_NO_ACREDITADOS");
 const keys=["empresaId","sedeId","periodo","moneda"];
 if(keys.some(k=>!scope[k]||snapshot[k]!==scope[k])||scope.moneda!=="COP")return r("ERROR","SCOPE_INVALIDO");
 const ids=new Set(),cufes=new Set(),origenes=new Set(),hallazgos=[],pendientes=[],estados={};
 for(const v of snapshot.registros){
  if(!v||keys.some(k=>v[k]!==scope[k])||typeof v.id!=="string"||!v.id||ids.has(v.id)||typeof v.ventaId!=="string"||!v.ventaId||!["FACTURA_VENTA","NOTA_CREDITO","NOTA_DEBITO"].includes(v.tipoDocumento)||!["BORRADOR","PENDIENTE_DATOS","LISTA_PARA_EMITIR","ENVIANDO","VALIDADA","RECHAZADA","ERROR"].includes(v.estado))return r("ERROR","DOCUMENTO_INVALIDO");
  ids.add(v.id);estados[v.estado]=(estados[v.estado]||0)+1;
  const origen=JSON.stringify([v.ventaId,v.tipoDocumento]);
  if(origenes.has(origen))hallazgos.push({id:v.id,codigo:"DOCUMENTO_ORIGEN_DUPLICADO"});origenes.add(origen);
  if(v.estado!=="VALIDADA"){pendientes.push({id:v.id,codigo:"ESTADO_FISCAL_"+v.estado});continue;}
  if(typeof v.numero!=="string"||!v.numero.trim())hallazgos.push({id:v.id,codigo:"VALIDADA_SIN_NUMERO"});
  if(v.tipoDocumento==="FACTURA_VENTA"){
   if(typeof v.cufe!=="string"||!v.cufe.trim())hallazgos.push({id:v.id,codigo:"FACTURA_VALIDADA_SIN_CUFE"});
   else {const c=v.cufe.trim().toLowerCase();if(cufes.has(c))hallazgos.push({id:v.id,codigo:"CUFE_REPETIDO_EN_ALCANCE"});cufes.add(c);}
  }
  if(!v.proveedor||v.proveedor==="NO_CONFIGURADO")pendientes.push({id:v.id,codigo:"PROVEEDOR_NO_ACREDITADO"});
 }
 return r(hallazgos.length?"HALLAZGO":"NO_EVALUABLE",hallazgos.length?"INCONSISTENCIAS_DOCUMENTALES":"CUMPLIMIENTO_TRIBUTARIO_NO_CERTIFICADO",{alcance:"DOCUMENTOS_FISCALES_REGISTRADOS_CREADOS_EN_PERIODO_NO_VALIDACION_DIAN",registros:ids.size,estados,hallazgos,pendientes});
}
module.exports={auditarFiscal};
