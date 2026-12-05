"use strict";
const {interpretarContextoAuditoria}=require("./auditoriaContexto.service");
const vocabulario=Object.freeze({RIESGOS:["riesgo","riesgos","irregularidad","irregularidades","hallazgo","hallazgos"],RENTABILIDAD:["rentabilidad","margen","margenes","utilidad","utilidades","costos"],LIQUIDEZ:["liquidez","caja","tesoreria","cartera","cobros","pagos"],FISCAL:["fiscal","tributario","tributaria","dian","facturacion","impuestos"],CIERRE:["cierre","balance","estados contables","estados financieros"],ANOMALIAS:["anomalia","anomalias","duplicados","fraude","reversiones"]});
function inferirIntencionAuditoria(pregunta){
 if(typeof pregunta!=="string"||!pregunta.trim()||pregunta.length>500)return {estado:"ENTRADA_INVALIDA"};
 const normal=pregunta.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 const tokens=" "+normal+" ";
 const puntuaciones=Object.entries(vocabulario).map(([intencion,terminos])=>({intencion,puntos:terminos.filter(t=>tokens.includes(" "+t+" ")).length})).filter(x=>x.puntos>0).sort((a,b)=>b.puntos-a.puntos);
 if(!puntuaciones.length)return {estado:"INTENCION_NO_RECONOCIDA"};
 if(puntuaciones.length>1)return {estado:"ACLARACION_NECESARIA",opciones:puntuaciones.map(x=>x.intencion)};
 return {estado:"RECONOCIDA",intencion:puntuaciones[0].intencion};
}
function responderAuditoriaLocal({auth,informe,pregunta}={}){
 const inferencia=inferirIntencionAuditoria(pregunta);
 if(inferencia.estado!=="RECONOCIDA")return {...inferencia,referencias:[],accionesFinancierasEjecutadas:0,motor:"GRUK_LOCAL_REGLAS_V1"};
 return {...interpretarContextoAuditoria({auth,informe,intencion:inferencia.intencion}),motor:"GRUK_LOCAL_REGLAS_V1"};
}
module.exports={inferirIntencionAuditoria,responderAuditoriaLocal};
