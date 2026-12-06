"use strict";
const CATALOG_EJECUTIVO=Object.freeze([
 ["AO-C057","Estado ejecutivo de evaluación"],
 ["AO-C058","Agenda de revisión priorizada"],
 ["AO-C059","Oportunidades de mejora cuantificadas"],
 ["AO-C060","Seguimiento de resultados de intervenciones"]
].map(([id,nombre])=>Object.freeze({id,nombre})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const id=n=>"AO-C"+String(n).padStart(3,"0");
const validStates=["MEDIDO","OBSERVACION","NO_EVALUABLE","ERROR"];
function evaluarEjecutivo({scope,controles}={}){
 const r=(i,estado,codigo,evidencia={})=>({control:CATALOG_EJECUTIVO[i].id,version:"1.0.0",fuente:"AuditoriaOperativa",estado,codigo,evidencia});
 const all=(e,c)=>CATALOG_EJECUTIVO.map((_,i)=>r(i,e,c));
 if(!scope||!oid(scope.empresaId)||!oid(scope.sedeId)||!["desde","hasta","corte"].every(k=>iso(scope[k]))||Date.parse(scope.desde)>=Date.parse(scope.hasta)||Date.parse(scope.hasta)>Date.parse(scope.corte)||Date.parse(scope.hasta)-Date.parse(scope.desde)>32*86400000||!Array.isArray(controles)||controles.length>56)return all("ERROR","ENTRADA_INVALIDA");
 const map=new Map();
 for(const c of controles){if(!c||!/^AO-C0(?:[0-4][0-9]|5[0-6])$/.test(c.control)||c.control==="AO-C000"||map.has(c.control)||!validStates.includes(c.estado))return all("ERROR","CONTROL_INVALIDO_O_DUPLICADO");map.set(c.control,c);}
 const resumen={esperados:56,medidos:0,observaciones:0,noEvaluables:0,errores:0,ausentes:0};
 for(let i=1;i<=56;i++){const c=map.get(id(i));if(!c)resumen.ausentes++;else resumen[{MEDIDO:"medidos",OBSERVACION:"observaciones",NO_EVALUABLE:"noEvaluables",ERROR:"errores"}[c.estado]]++;}
 const estado=resumen.errores?"ERROR":resumen.noEvaluables||resumen.ausentes?"NO_EVALUABLE":resumen.observaciones?"OBSERVACION":"MEDIDO";
 const agenda=map.get("AO-C055");
 const hallazgos=[];
 if(agenda?.estado==="OBSERVACION"&&Array.isArray(agenda.evidencia?.hallazgos)){
  for(const h of agenda.evidencia.hallazgos.slice(0,8)){
   const d=map.get(h?.control);
   if(!d||d.estado!=="OBSERVACION"||d.codigo!=="HIPOTESIS_REQUIERE_VERIFICACION"||!["REVISION","REVISION_PRIORITARIA"].includes(h.prioridad)||h.prioridad!==d.evidencia?.prioridad||!Array.isArray(h.referencias)||h.referencias.length<1||h.referencias.length>2||!h.referencias.every(k=>map.has(k))||typeof d.evidencia.accion!=="string"||typeof d.evidencia.verificacion!=="string")continue;
   hallazgos.push({control:d.control,prioridad:h.prioridad,referencias:h.referencias,accion:d.evidencia.accion,verificacion:d.evidencia.verificacion});
  }
 }
 const agendaCompleta=agenda?.estado==="MEDIDO"||agenda?.estado==="OBSERVACION"&&hallazgos.length>0&&hallazgos.length===agenda.evidencia.hallazgos.length;
 const escenarios=[];
 for(let i=41;i<=46;i++){
  const c=map.get(id(i)),e=c?.evidencia;
  if(c?.estado!=="MEDIDO"||c.codigo!=="ESCENARIOS_CONDICIONALES"||!["CENTAVOS","MILISEGUNDOS"].includes(e?.unidad)||typeof e.base!=="string"||!/^[0-9]{1,30}$/.test(e.base)||!Array.isArray(e.escenarios)||e.escenarios.length!==3||e.noSumarEntreControles!==true||e.ejecucionAutomatica!==false)continue;
  const base=BigInt(e.base);
  if(!e.escenarios.every((x,j)=>x?.supuestoReduccionPuntosBase===[500,1000,2000][j]&&x.reduccionHipotetica===String(base*BigInt(x.supuestoReduccionPuntosBase)/10000n)&&x.remanente===String(base-BigInt(x.reduccionHipotetica))))continue;
  escenarios.push({control:c.control,unidad:e.unidad,base:e.base,escenarios:e.escenarios,alcance:e.alcance});
 }
 const resultados=[];
 for(let i=47;i<=50;i++){
  const c=map.get(id(i)),e=c?.evidencia;
  if(c?.estado!=="MEDIDO"||c.codigo!=="CAMBIO_OBSERVADO"||!Number.isSafeInteger(e?.antes)||!Number.isSafeInteger(e?.despues)||e.delta!==e.despues-e.antes||e.antes<0||e.despues<0||e.resultado!==(e.delta<0?"MEJORA_OBSERVADA":e.delta>0?"DETERIORO_OBSERVADO":"SIN_CAMBIO")||!oid(e.intervencionId)||!Array.isArray(e.referencias)||e.referencias.length!==2||!e.referencias.every(x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x))||e.ajusteAutomatico!==false)continue;
  resultados.push({control:c.control,resultado:e.resultado,delta:e.delta,unidad:e.unidad,referencias:e.referencias});
 }
 return [
 r(0,estado,"RESUMEN_EJECUTIVO",{...resumen,alcance:"ESTADO_DE_EVALUACION_NO_CERTIFICACION_EMPRESARIAL"}),
 r(1,agendaCompleta?(hallazgos.length?"OBSERVACION":"MEDIDO"):"NO_EVALUABLE","AGENDA_EJECUTIVA",{hallazgos,alcance:"REVISION_HUMANA_NO_ORDEN_AUTONOMA"}),
 r(2,escenarios.length?"MEDIDO":"NO_EVALUABLE","ESCENARIOS_DISPONIBLES",{escenarios,cobertura:escenarios.length,esperados:6,alcance:"ESCENARIOS_NO_SUMABLES_NO_AHORRO_CERTIFICADO"}),
 r(3,resultados.length?"MEDIDO":"NO_EVALUABLE","RESULTADOS_OBSERVADOS",{resultados,cobertura:resultados.length,esperados:4,alcance:"ASOCIACION_TEMPORAL_NO_CAUSALIDAD"})
 ];
}
module.exports={CATALOG_EJECUTIVO,evaluarEjecutivo};
