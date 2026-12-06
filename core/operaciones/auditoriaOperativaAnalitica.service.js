"use strict";
// Native deterministic analytics. Historical inputs must be complete, comparable
// independently produced operational reports. No causal or probabilistic claims.
const {createHash}=require("node:crypto");
const CATALOG_ANALITICA=Object.freeze([
 ["AO-C025","Anomalía histórica de agotamiento","AO-C001","tasaPuntosBase"],
 ["AO-C026","Anomalía histórica de desperdicio","AO-C004","tasaPuntosBase"],
 ["AO-C027","Anomalía histórica de anulaciones","AO-C006","tasaPuntosBase"],
 ["AO-C028","Anomalía histórica de ciclo operativo","AO-C021","promedioMs"],
 ["AO-C029","Tendencia de agotamiento","AO-C001","tasaPuntosBase"],
 ["AO-C030","Tendencia de desperdicio","AO-C004","tasaPuntosBase"],
 ["AO-C031","Tendencia de anulaciones","AO-C006","tasaPuntosBase"],
 ["AO-C032","Tendencia de ciclo operativo","AO-C021","promedioMs"]
].map(([id,nombre,origen,campo])=>Object.freeze({id,nombre,origen,campo})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const med=a=>{const s=[...a].sort((x,y)=>x-y),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
function evaluarAnalitica({actual,historicos}={}){
 const scope=actual?.scope;
 const result=(c,estado,codigo,evidencia={})=>({control:c.id,version:"1.0.0",fuente:c.origen,estado,codigo,evidencia});
 const all=(e,c)=>CATALOG_ANALITICA.map(x=>result(x,e,c));
 const valid=s=>s&&oid(s.empresaId)&&oid(s.sedeId)&&["desde","hasta","corte"].every(k=>iso(s[k]))&&Date.parse(s.desde)<Date.parse(s.hasta)&&Date.parse(s.hasta)<=Date.parse(s.corte);
 if(!valid(scope))return all("ERROR","ALCANCE_INVALIDO");
 if(!Array.isArray(historicos)||historicos.length<8)return all("NO_EVALUABLE","HISTORIAL_INSUFICIENTE");
 if(historicos.length>52)return all("ERROR","HISTORIAL_EXCESIVO");
 const dur=Date.parse(scope.hasta)-Date.parse(scope.desde);
 if(dur>32*86400000)return all("ERROR","PERIODO_INVALIDO");
 if(historicos.some(h=>!valid(h?.scope)||h.scope.empresaId!==scope.empresaId||h.scope.sedeId!==scope.sedeId||Date.parse(h.scope.hasta)-Date.parse(h.scope.desde)!==dur||Date.parse(h.scope.hasta)>Date.parse(scope.desde)||Date.parse(h.scope.corte)>Date.parse(scope.corte)))return all("ERROR","HISTORIAL_NO_COMPARABLE");
 const orden=[...historicos].sort((a,b)=>Date.parse(a.scope.desde)-Date.parse(b.scope.desde));
 for(let i=0;i<orden.length;i++)if(orden[i].scope.hasta!==(orden[i+1]?.scope.desde||scope.desde))return all("NO_EVALUABLE","PERIODOS_NO_CONTIGUOS");
 const reports=[...orden,actual];
 return CATALOG_ANALITICA.map((c,i)=>{
  const values=[],refs=[];let version;
  for(const r of reports){
   if(r.completo!==true||!Array.isArray(r.controles))return result(c,"NO_EVALUABLE","REPORTE_INCOMPLETO");
   const matches=r.controles.filter(x=>x?.control===c.origen);
   if(matches.length!==1)return result(c,"NO_EVALUABLE","CONTROL_NO_ACREDITADO");
   const ctrl=matches[0],v=ctrl.evidencia?.[c.campo];
   if(!["MEDIDO","OBSERVACION"].includes(ctrl.estado)||typeof ctrl.version!=="string"||!ctrl.version||typeof ctrl.evidencia?.alcance!=="string"||!ctrl.evidencia.alcance)return result(c,"NO_EVALUABLE","METRICA_NO_ACREDITADA");
   const signature=ctrl.version+"|"+ctrl.evidencia.alcance;
   if(version!==undefined&&version!==signature)return result(c,"NO_EVALUABLE","METODOLOGIA_NO_COMPARABLE");version=signature;
   // Stock availability is a point-in-time snapshot, not retrospective history.
   if(c.origen==="AO-C001"&&r.scope.corte!==r.scope.hasta)return result(c,"NO_EVALUABLE","CORTE_INVENTARIO_NO_COMPARABLE");
   // Cycle sample only; avoid selection bias from incomplete cohorts.
   if(c.origen==="AO-C021"&&(ctrl.evidencia.incompletos!==0||ctrl.evidencia.invalidos!==0||ctrl.evidencia.fuera!==0||!Number.isSafeInteger(ctrl.evidencia.completos)||ctrl.evidencia.completos<5))return result(c,"NO_EVALUABLE","COHORTE_INSUFICIENTE");
   if(c.campo==="tasaPuntosBase"&&(!Number.isSafeInteger(ctrl.evidencia.registros)||ctrl.evidencia.registros<5||!Number.isSafeInteger(ctrl.evidencia.observados)||ctrl.evidencia.observados<0||ctrl.evidencia.observados>ctrl.evidencia.registros))return result(c,"NO_EVALUABLE","DENOMINADOR_INSUFICIENTE");
   const n=typeof v==="string"&&/^\d+$/.test(v)?Number(v):v;
   if(!Number.isSafeInteger(n)||n<0||n>(c.campo==="tasaPuntosBase"?10000:32*86400000))return result(c,"ERROR","METRICA_INVALIDA");
   if(c.campo==="tasaPuntosBase"&&n!==Math.floor(ctrl.evidencia.observados*10000/ctrl.evidencia.registros))return result(c,"ERROR","TASA_INCONSISTENTE");
   values.push(n);refs.push(createHash("sha256").update(JSON.stringify([r.scope,c.origen,signature,n,ctrl.evidencia.registros??ctrl.evidencia.completos])).digest("hex"));
  }
  const current=values.at(-1),base=values.slice(0,-1),median=med(base),mad=med(base.map(x=>Math.abs(x-median)));
  const evidence={actual:current,medianaHistorica:median,mad,periodos:base.length,unidad:c.campo==="tasaPuntosBase"?"PUNTOS_BASE":"MILISEGUNDOS",referenciasMetricas:refs,alcance:"COMPARACION_DESCRIPTIVA_NO_CAUSALIDAD_NI_PRONOSTICO_CERTIFICADO"};
  if(i<4){
   if(mad===0)return result(c,"NO_EVALUABLE","DISPERSION_HISTORICA_NULA",evidence);
   const score=0.67448975*(current-median)/mad;
   return result(c,Math.abs(score)>=3.5?"OBSERVACION":"MEDIDO","DESVIACION_ROBUSTA",{...evidence,puntuacionRobusta:Number(score.toFixed(4))});
  }
  // Theil-Sen median slope, robust against isolated outliers.
  const slopes=[];for(let a=0;a<values.length;a++)for(let b=a+1;b<values.length;b++)slopes.push((values[b]-values[a])/(b-a));
  const slope=med(slopes),next=current+slope;
  return result(c,"MEDIDO","TENDENCIA_DESCRIPTIVA",{...evidence,pendientePorPeriodo:Number(slope.toFixed(4)),escenarioLinealSiguiente:Number(Math.max(0,Math.min(c.campo==="tasaPuntosBase"?10000:32*86400000,next)).toFixed(4)),hipotesis:"ESCENARIO_LINEAL_NO_PROBABILIDAD"});
 });
}
module.exports={CATALOG_ANALITICA,evaluarAnalitica};
