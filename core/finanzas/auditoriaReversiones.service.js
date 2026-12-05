"use strict";
const {cents}=require("./dineroExacto");
function auditarReversiones({scope,snapshot}={}){
 const base={control:"AF-C006",version:"1.0.0"};
 const resultado=(estado,codigo,evidencia={})=>({...base,estado,codigo,evidencia});
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros))return resultado("NO_EVALUABLE","COBERTURA_INSUFICIENTE");
 const keys=["empresaId","sedeId","cuentaId","periodo","moneda"];
 if(keys.some(k=>!scope[k]||snapshot[k]!==scope[k])||snapshot.registros.some(r=>keys.some(k=>r[k]!==scope[k])))return resultado("ERROR","SCOPE_INCONSISTENTE");
 const mapa=new Map(snapshot.registros.map(r=>[r.id,r]));
 if(mapa.size!==snapshot.registros.length)return resultado("ERROR","IDENTIDAD_AMBIGUA");
 const vistas=new Set(),hallazgos=[],pendientes=[];
 try{
 for(const r of snapshot.registros){
  if(!r.movimientoOriginalId)continue;
  const id=r.movimientoOriginalId,original=mapa.get(id);
  if(vistas.has(id))hallazgos.push({id:r.id,codigo:"REVERSION_REPETIDA"});
  vistas.add(id);
  if(id===r.id){hallazgos.push({id:r.id,codigo:"AUTORREFERENCIA"});continue;}
  if(!original){pendientes.push(r.id);continue;}
  if(original.movimientoOriginalId||original.tipo===r.tipo||cents(original.monto)!==cents(r.monto))hallazgos.push({id:r.id,codigo:"REVERSION_INCONSISTENTE"});
 }
 }catch{return resultado("ERROR","IMPORTE_INVALIDO");}
 const evidencia={alcance:"REVERSIONS_DENTRO_DEL_PERIODO",hallazgos,pendientes,reversiones:vistas.size};
 return hallazgos.length?resultado("HALLAZGO","REVERSIONS_INCONSISTENTES",evidencia):pendientes.length?resultado("NO_EVALUABLE","ORIGEN_FUERA_DE_EVIDENCIA",evidencia):resultado("SATISFACTORIO","SIN_INCONSISTENCIAS_EN_ALCANCE",evidencia);
}
module.exports={auditarReversiones};
