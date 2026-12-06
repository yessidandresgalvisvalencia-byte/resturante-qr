"use strict";
function auditarCierre({scope,controles,capturadoAt}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C020",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||!Array.isArray(controles)||!Number.isFinite(Date.parse(capturadoAt)))return r("NO_EVALUABLE","EVIDENCIA_CIERRE_NO_DISPONIBLE");
 const fechas=typeof scope.periodo==="string"?scope.periodo.split("/").map(Date.parse):[];
 if(fechas.length!==2||!fechas.every(Number.isFinite)||fechas[0]>=fechas[1])return r("ERROR","PERIODO_INVALIDO");
 const ids=new Set(),bloqueos=[],pendientes=[];
 for(const c of controles){
  if(!c||!/^AF-C0(?:0[1-9]|1[0-9])$/.test(c.control)||ids.has(c.control)||!["ERROR","HALLAZGO","NO_EVALUABLE","SATISFACTORIO"].includes(c.estado))return r("ERROR","CONTROL_INVALIDO");
  ids.add(c.control);
  if(c.estado==="ERROR"||c.estado==="HALLAZGO")bloqueos.push({control:c.control,codigo:c.codigo,estado:c.estado});
  else if(c.estado==="NO_EVALUABLE")pendientes.push({control:c.control,codigo:c.codigo});
 }
 const faltantes=Array.from({length:19},(_,i)=>"AF-C"+String(i+1).padStart(3,"0")).filter(id=>!ids.has(id));
 return r("NO_EVALUABLE","CIERRE_CONTABLE_NO_CERTIFICADO",{alcance:"PREPARACION_DE_CIERRE_NO_CIERRE_CONTABLE",periodoFinalizado:Date.parse(capturadoAt)>=fechas[1],bloqueos,pendientes,faltantes,estadoPreparacion:bloqueos.length?"REQUIERE_CORRECCION":"EVIDENCIA_INSUFICIENTE",cierreEjecutado:false});
}
module.exports={auditarCierre};
