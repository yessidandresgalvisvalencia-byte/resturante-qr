"use strict";
// Coverage is descriptive, not a calibrated probability of correctness.
const CATALOG_CONFIANZA=Object.freeze([
 ["AO-C051","Cobertura de controles directos"],
 ["AO-C052","Integridad de fuentes operativas"],
 ["AO-C053","Suficiencia de evidencia histórica"],
 ["AO-C054","Integridad de trazabilidad de procesos"],
 ["AO-C055","Priorización de hallazgos diagnósticos"],
 ["AO-C056","Limitaciones de evaluación y escalamiento"]
].map(([id,nombre])=>Object.freeze({id,nombre})));
const DIRECT=Object.freeze(Array.from({length:24},(_,i)=>"AO-C"+String(i+1).padStart(3,"0")));
const HIST=Object.freeze(Array.from({length:8},(_,i)=>"AO-C"+String(i+25).padStart(3,"0")));
const DIAG=Object.freeze(Array.from({length:8},(_,i)=>"AO-C"+String(i+33).padStart(3,"0")));
const SOURCES=Object.freeze(["Inventario","MovimientoInventario","Venta","Compra","AsistenciaLaboral","EventosProceso"]);
const STATES=["MEDIDO","OBSERVACION","NO_EVALUABLE","ERROR"];
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function evaluarConfianza({scope,controles,fuentes}={}){
 const r=(i,estado,codigo,evidencia={})=>({control:CATALOG_CONFIANZA[i].id,version:"1.0.0",fuente:"AuditoriaOperativa",estado,codigo,evidencia});
 const all=(e,c)=>CATALOG_CONFIANZA.map((_,i)=>r(i,e,c));
 if(!scope||!oid(scope.empresaId)||!oid(scope.sedeId)||!["desde","hasta","corte"].every(k=>iso(scope[k]))||Date.parse(scope.desde)>=Date.parse(scope.hasta)||Date.parse(scope.hasta)>Date.parse(scope.corte)||Date.parse(scope.hasta)-Date.parse(scope.desde)>32*86400000||!Array.isArray(controles)||controles.length>60||!fuentes||typeof fuentes!=="object"||Array.isArray(fuentes))return all("ERROR","ENTRADA_INVALIDA");
 const m=new Map();
 for(const c of controles){if(!c||typeof c.control!=="string"||m.has(c.control)||!STATES.includes(c.estado))return all("ERROR","CONTROL_INVALIDO_O_DUPLICADO");m.set(c.control,c);}
 const count=ids=>{const resultado={esperados:ids.length,medidos:0,observaciones:0,noEvaluables:0,errores:0,ausentes:0};
 for(const id of ids){switch(m.get(id)?.estado){case "MEDIDO":resultado.medidos++;break;case "OBSERVACION":resultado.observaciones++;break;case "NO_EVALUABLE":resultado.noEvaluables++;break;case "ERROR":resultado.errores++;break;default:resultado.ausentes++;}}
 return {...resultado,coberturaPuntosBase:Math.floor((resultado.medidos+resultado.observaciones)*10000/ids.length)};};
 const direct=count(DIRECT),hist=count(HIST);
 const f=SOURCES.map(nombre=>({nombre,estado:fuentes[nombre]?.completo===true?"LECTURA_COMPLETA":fuentes[nombre]?.completo===false?"LECTURA_INCOMPLETA":"SIN_FUENTE"}));
 const faltantes=f.filter(x=>x.estado!=="LECTURA_COMPLETA");
 const alcance="COBERTURA_DESCRIPTIVA_NO_PROBABILIDAD_NI_CERTIFICACION";
 const coverage=(i,codigo,x)=>r(i,x.errores?"ERROR":x.ausentes||x.noEvaluables?"NO_EVALUABLE":"MEDIDO",codigo,{...x,alcance});
 const trace=count(DIRECT.slice(16,24));
 const priorities=[];
 for(const id of DIAG){
  const c=m.get(id);
  if(c?.estado!=="OBSERVACION")continue;
  const e=c.evidencia;
  if(c.codigo!=="HIPOTESIS_REQUIERE_VERIFICACION"||!["REVISION","REVISION_PRIORITARIA"].includes(e?.prioridad)||!Array.isArray(e.referencias)||e.referencias.length<1||e.referencias.length>2||!e.referencias.every(ref=>{const x=m.get(ref?.control);return x&&DIRECT.concat(HIST).includes(ref.control)&&x.version===ref.version&&x.estado===ref.estado&&["MEDIDO","OBSERVACION"].includes(x.estado);})||!e.referencias.some(ref=>ref.estado==="OBSERVACION"))continue;
  if(e.prioridad==="REVISION_PRIORITARIA"&&(new Set(e.referencias.map(ref=>ref.control)).size!==2||!e.referencias.every(ref=>ref.estado==="OBSERVACION")))continue;
  priorities.push({control:id,prioridad:e.prioridad,referencias:e.referencias.map(ref=>ref.control)});
 }
 priorities.sort((a,b)=>Number(b.prioridad==="REVISION_PRIORITARIA")-Number(a.prioridad==="REVISION_PRIORITARIA")||a.control.localeCompare(b.control));
 const expected=DIAG.filter(id=>m.get(id)?.estado==="OBSERVACION").length;
 const diagn=count(DIAG);
 const limits={controlesNoEvaluables:direct.noEvaluables,controlesAusentes:direct.ausentes,controlesConError:direct.errores,fuentesInsuficientes:faltantes.map(x=>x.nombre),historicosNoEvaluables:hist.noEvaluables+hist.ausentes,diagnosticosNoVerificados:expected-priorities.length,alcance,requiereRevisionHumana:true};
 return [
 coverage(0,"COBERTURA_DIRECTA",direct),
 r(1,faltantes.length?"NO_EVALUABLE":"MEDIDO","ESTADO_DE_LECTURA",{fuentes:f,alcance:"LECTURA_COMPLETA_NO_IMPLICA_VERACIDAD_FISICA"}),
 coverage(2,"COBERTURA_HISTORICA",hist),
 coverage(3,"COBERTURA_TRAZABILIDAD",trace),
 r(4,expected!==priorities.length?"NO_EVALUABLE":priorities.length?"OBSERVACION":diagn.ausentes||diagn.noEvaluables||diagn.errores?"NO_EVALUABLE":"MEDIDO","COLA_DE_REVISION",{hallazgos:priorities,diagnosticosNoVerificados:expected-priorities.length,alcance:"PRIORIDAD_DE_REVISION_NO_SEVERIDAD_CALIBRADA"}),
 r(5,direct.errores?"ERROR":direct.noEvaluables||direct.ausentes||faltantes.length||hist.noEvaluables||hist.ausentes||hist.errores||diagn.noEvaluables||diagn.ausentes||diagn.errores||expected!==priorities.length?"NO_EVALUABLE":"MEDIDO","LIMITACIONES_DECLARADAS",limits)
 ];
}
module.exports={CATALOG_CONFIANZA,evaluarConfianza};
