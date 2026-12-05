"use strict";
const {prepararEvidenciaAuditoria}=require("./auditoriaEvidencia.service");
const catalogo=Object.freeze({RIESGOS:null,RENTABILIDAD:["AF-C014","AF-C015","AF-C016","AF-C017"],LIQUIDEZ:["AF-C002","AF-C004","AF-C008","AF-C010","AF-C011","AF-C012"],FISCAL:["AF-C019"],CIERRE:["AF-C020"],ANOMALIAS:["AF-C003","AF-C006","AF-C018"]});
function interpretarContextoAuditoria({auth,informe,intencion}={}){
 const no=codigo=>({estado:codigo,referencias:[],accionesFinancierasEjecutadas:0});
 if(typeof intencion!=="string"||!Object.hasOwn(catalogo,intencion))return no("INTENCION_NO_ADMITIDA");
 const evidencia=prepararEvidenciaAuditoria({auth,informe});
 if(evidencia.estado!=="EVIDENCIA_LIMITADA")return no("EVIDENCIA_NO_DISPONIBLE");
 const filtro=catalogo[intencion];
 const referencias=evidencia.referencias.filter(r=>!filtro||filtro.includes(r.control));
 return {estado:referencias.length?"RESPUESTA_LIMITADA_A_EVIDENCIA":"SIN_CONCLUSION_ESPECIFICA",intencion,periodo:evidencia.periodo,capturadoAt:evidencia.capturadoAt,referencias,conclusiones:referencias.map(r=>({control:r.control,hechoRegistrado:r.codigo,naturaleza:r.naturaleza,accionRecomendada:r.recomendacion,prioridad:r.prioridad,causa:"NO_DETERMINADA",impactoMonetario:"NO_DETERMINADO"})),limitacion:"La ausencia de referencias no certifica ausencia de riesgos.",fraude:"NO_DETERMINADO",opinion:"NO_EMITIDA",accionesFinancierasEjecutadas:0};
}
module.exports={interpretarContextoAuditoria};
