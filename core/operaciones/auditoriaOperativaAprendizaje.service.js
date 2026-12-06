"use strict";
// Compare observed outcomes; temporal association does not establish causality.
// Inputs are trusted internal reports recovered from the historical store.
const {recuperarHistorico}=require("./auditoriaOperativaHistorico.service");
const CATALOG_APRENDIZAJE=Object.freeze([
 ["AO-C047","AO-C001","tasaPuntosBase","AGOTAMIENTO"],
 ["AO-C048","AO-C004","tasaPuntosBase","DESPERDICIO"],
 ["AO-C049","AO-C006","tasaPuntosBase","ANULACIONES"],
 ["AO-C050","AO-C021","promedioMs","CICLO"]
].map(([id,origen,campo,area])=>Object.freeze({id,origen,campo,area})));
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function evaluarIntervencion({antes,despues,intervencion}={}){
 const r=(c,estado,codigo,evidencia={})=>({control:c.id,version:"1.0.0",fuente:c.origen,estado,codigo,evidencia});
 const all=(e,c)=>CATALOG_APRENDIZAJE.map(x=>r(x,e,c));
 let a,b;
 try{a=recuperarHistorico(antes);b=recuperarHistorico(despues);}catch{return all("NO_EVALUABLE","HISTORICO_NO_ACREDITADO");}
 const s=a.scope,t=b.scope;
 if(s.empresaId!==t.empresaId||s.sedeId!==t.sedeId)return all("ERROR","ALCANCE_NO_COMPARABLE");
 if(!intervencion||intervencion.empresaId!==s.empresaId||intervencion.sedeId!==s.sedeId||typeof intervencion.id!=="string"||!/^[a-f0-9]{24}$/.test(intervencion.id)||intervencion.estado!=="IMPLEMENTADA"||!iso(intervencion.fecha)||!CATALOG_APRENDIZAJE.some(c=>c.area===intervencion.area))return all("NO_EVALUABLE","INTERVENCION_NO_ACREDITADA");
 if(Date.parse(s.hasta)>Date.parse(intervencion.fecha)||Date.parse(s.corte)>Date.parse(intervencion.fecha)||Date.parse(intervencion.fecha)>Date.parse(t.desde)||Date.parse(s.hasta)-Date.parse(s.desde)!==Date.parse(t.hasta)-Date.parse(t.desde))return all("NO_EVALUABLE","PERIODOS_NO_COMPARABLES");
 return CATALOG_APRENDIZAJE.map(c=>{
  if(c.area!==intervencion.area)return r(c,"NO_EVALUABLE","INTERVENCION_NO_APLICABLE");
  const x=a.controles.find(v=>v.control===c.origen),y=b.controles.find(v=>v.control===c.origen);
  if(![x,y].every(v=>v&&["MEDIDO","OBSERVACION"].includes(v.estado)&&v.evidencia?.alcance)||x.version!==y.version||x.evidencia.alcance!==y.evidencia.alcance)return r(c,"NO_EVALUABLE","METODOLOGIA_NO_COMPARABLE");
  if(c.origen==="AO-C001"&&(s.corte!==s.hasta||t.corte!==t.hasta))return r(c,"NO_EVALUABLE","CORTE_INVENTARIO_NO_COMPARABLE");
  const vals=[];
  for(const v of [x,y]){
   const e=v.evidencia;
   if(c.campo==="tasaPuntosBase"){
    if(!Number.isSafeInteger(e.registros)||e.registros<5||!Number.isSafeInteger(e.observados)||e.observados<0||e.observados>e.registros||e.tasaPuntosBase!==Number(BigInt(e.observados)*10000n/BigInt(e.registros)))return r(c,"NO_EVALUABLE","DENOMINADOR_NO_ACREDITADO");
   }else if(e.incompletos!==0||e.invalidos!==0||e.fuera!==0||!Number.isSafeInteger(e.completos)||e.completos<5)return r(c,"NO_EVALUABLE","COHORTE_INSUFICIENTE");
   const n=Number(e[c.campo]);if(!Number.isSafeInteger(n)||n<0||n>(c.campo==="tasaPuntosBase"?10000:32*86400000))return r(c,"NO_EVALUABLE","METRICA_INVALIDA");vals.push(n);
  }
  const [inicial,final]=vals,delta=final-inicial;
  return r(c,"MEDIDO","CAMBIO_OBSERVADO",{antes:inicial,despues:final,delta,unidad:c.campo==="tasaPuntosBase"?"PUNTOS_BASE":"MILISEGUNDOS",resultado:delta<0?"MEJORA_OBSERVADA":delta>0?"DETERIORO_OBSERVADO":"SIN_CAMBIO",referencias:[antes.hash,despues.hash],intervencionId:intervencion.id,alcance:"ASOCIACION_TEMPORAL_NO_EFECTO_CAUSAL",ajusteAutomatico:false});
 });
}
module.exports={CATALOG_APRENDIZAJE,evaluarIntervencion};
