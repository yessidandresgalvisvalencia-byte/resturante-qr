"use strict";
const {generarInformeEjecutivo}=require("./auditoriaInforme.service");
const areas=["CONTABILIDAD","TESORERIA","CONTABILIDAD","TESORERIA","CONTABILIDAD","TESORERIA","TESORERIA","TESORERIA","CONTABILIDAD","CARTERA","TESORERIA","TESORERIA","INVENTARIO","CONTABILIDAD","OPERACIONES","FINANZAS","INVENTARIO","AUDITORIA","TRIBUTARIA","CONTABILIDAD"];
function generarTratamiento(informe){
 const ejecutivo=generarInformeEjecutivo(informe);
 if(ejecutivo.estado!=="INTERPRETACION_LIMITADA_AL_ALCANCE")return {estado:"EVIDENCIA_INSUFICIENTE",planes:[]};
 return {estado:"PROPUESTAS_NO_EJECUTADAS",planes:ejecutivo.acciones.map(a=>({
 referencia:a.referencia,areaSugerida:areas[Number(a.referencia.control.slice(-3))-1],
 responsableId:null,prioridad:a.prioridad,accion:a.recomendacion,
 estado:"PENDIENTE_VERIFICACION",requiereAsignacion:true,
 criterioVerificacion:a.estado==="ERROR"?"REPETIR_CONTROL_SIN_ERROR":a.estado==="HALLAZGO"?"VERIFICAR_HALLAZGO_INDIVIDUAL_CON_EVIDENCIA": "OBTENER_EVIDENCIA_Y_REEVALUAR",
 cierreAutomaticoPermitido:false,fechaLimite:null
 })),accionesFinancierasEjecutadas:0};
}
module.exports={generarTratamiento};
