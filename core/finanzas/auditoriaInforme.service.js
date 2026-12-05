"use strict";
const {clasificarControl}=require("./auditoriaRiesgo.service");
const titulos=["Integridad","Conciliacion de caja","Duplicidad","Saldos","Ecuacion contable","Reversiones","Conciliacion interna","Multicuenta","Ingresos y gastos","Cartera","Obligaciones","Liquidez","Inventario","Valoracion","Produccion","Rentabilidad","Mermas","Anomalias","Documentacion fiscal","Preparacion de cierre"];
function generarInformeEjecutivo(informe){
 const insuficiente=()=>({estado:"EVIDENCIA_INSUFICIENTE",acciones:[],opinion:"NO_EMITIDA"});
 if(!informe?.scope||!Array.isArray(informe.controles)||!Number.isFinite(Date.parse(informe.capturadoAt)))return insuficiente();
 const ids=new Set(),acciones=[],resumen={HALLAZGO:0,ERROR:0,NO_EVALUABLE:0,SATISFACTORIO:0};
 for(const c of informe.controles){
  if(!c||!/^AF-C0(?:0[1-9]|1[0-9]|20)$/.test(c.control)||ids.has(c.control)||!Object.hasOwn(resumen,c.estado)||typeof c.codigo!=="string"||typeof c.version!=="string")return insuficiente();
  ids.add(c.control);resumen[c.estado]++;
  if(c.estado==="SATISFACTORIO")continue;
  const riesgo=clasificarControl(c);
  acciones.push({titulo:titulos[Number(c.control.slice(-3))-1],estado:c.estado,prioridad:riesgo.prioridad,recomendacion:riesgo.accion,materialidad:"NO_DETERMINADA",prioridadCualitativa:c.control==="AF-C001"&&c.estado==="HALLAZGO"?"ALTA":"NO_DETERMINADA",referencia:{control:c.control,version:c.version,codigo:c.codigo,periodo:informe.scope.periodo,capturadoAt:informe.capturadoAt},naturaleza:riesgo.prioridad==="INVESTIGAR_ANOMALIA"?"SENAL_NO_CONCLUYENTE":c.estado==="HALLAZGO"?"HALLAZGO_EN_ALCANCE":c.estado==="ERROR"?"LIMITACION_TECNICA":"EVIDENCIA_PENDIENTE"});
 }
 const orden={ALTA:0,REVISION_PRIORITARIA:1,REVISION_TECNICA:2,INVESTIGAR_ANOMALIA:3,OBTENER_EVIDENCIA:4};
 acciones.sort((a,b)=>(orden[a.prioridad]??5)-(orden[b.prioridad]??5)||a.referencia.control.localeCompare(b.referencia.control));
 const cierre=informe.controles.find(c=>c.control==="AF-C020");
 const estadoPreparacion=resumen.HALLAZGO||resumen.ERROR?"REQUIERE_REVISION":"EVIDENCIA_INSUFICIENTE_PARA_CERTIFICAR";
 return {estado:"INTERPRETACION_LIMITADA_AL_ALCANCE",alcance:informe.scope,capturadoAt:informe.capturadoAt,cobertura:informe.cobertura||"NO_ACREDITADA",confiabilidad:{estado:"NO_CERTIFICADA",controlesSatisfactorios:resumen.SATISFACTORIO,controlesConLimitaciones:resumen.ERROR+resumen.NO_EVALUABLE,controlesAusentes:20-ids.size},cierre:{estado:estadoPreparacion,referencia:cierre?{control:cierre.control,version:cierre.version,codigo:cierre.codigo}:null,certificado:false},exposicionEconomica:{estado:"NO_DETERMINADA",totalCentavos:null},evolucionHistorica:{estado:"NO_EVALUADA_EN_ESTE_INFORME"},resumen,controlesEvaluados:ids.size,controlesNoIncluidos:20-ids.size,acciones,opinion:"NO_EMITIDA",fraude:"NO_DETERMINADO",materialidad:"NO_DETERMINADA",accionesFinancierasEjecutadas:0};
}
module.exports={generarInformeEjecutivo};
