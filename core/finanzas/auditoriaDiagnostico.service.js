"use strict";
const {clasificarControl}=require("./auditoriaRiesgo.service");
function generarDiagnostico(informe){
 if(!informe?.scope||!Array.isArray(informe.controles)||!Number.isFinite(Date.parse(informe.capturadoAt)))return {estado:"EVIDENCIA_INSUFICIENTE",conclusiones:[]};
 const conclusiones=informe.controles.map(c=>{
  const clasificacion=clasificarControl(c);
  const naturaleza=({HALLAZGO:"IRREGULARIDAD_EN_ALCANCE",NO_EVALUABLE:"EVIDENCIA_PENDIENTE",ERROR:"LIMITACION_TECNICA",SATISFACTORIO:"CONTROL_SATISFACTORIO_EN_ALCANCE"})[c.estado]||"EVIDENCIA_PENDIENTE";
  return {control:c.control,version:c.version,codigo:c.codigo,naturaleza,clasificacion,referencia:{control:c.control,periodo:informe.scope.periodo,capturadoAt:informe.capturadoAt},fraude:"NO_DETERMINADO",materialidad:"NO_DETERMINADA"};
 });
 const orden={IRREGULARIDAD_EN_ALCANCE:0,LIMITACION_TECNICA:1,EVIDENCIA_PENDIENTE:2,CONTROL_SATISFACTORIO_EN_ALCANCE:3};
 conclusiones.sort((a,b)=>orden[a.naturaleza]-orden[b.naturaleza]);
 return {estado:"DIAGNOSTICO_LIMITADO_AL_ALCANCE",scope:informe.scope,conclusiones,opinionAuditoria:"NO_EMITIDA",accionesFinancierasEjecutadas:0};
}
module.exports={generarDiagnostico};
