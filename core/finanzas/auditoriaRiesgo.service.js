"use strict";
const reglas=Object.freeze({
 AF_C001:{riesgo:"INTEGRIDAD",accion:"Verificar cadena y registros originales antes de corregir."},
 AF_C002:{riesgo:"LIQUIDEZ",accion:"Contrastar cobros y movimientos con soportes independientes."},
 AF_C003:{riesgo:"DUPLICIDAD",accion:"Revisar referencias originales y determinar si existe doble registro."},
 AF_C004:{riesgo:"SALDOS",accion:"Contrastar saldo reconstruido con saldo independiente."},
 AF_C005:{riesgo:"CONTABILIDAD",accion:"Revisar estados contables y ajustes del periodo."}
});
function clasificarControl(control){
 const regla=reglas[String(control.control).replace("-","_")];
 if(!regla)return {prioridad:"NO_DETERMINADA",materialidad:"NO_DETERMINADA",accion:"Revisar contrato del control."};
 const estado=control.estado;
 return {riesgo:regla.riesgo,prioridad:estado==="HALLAZGO"?(control.control==="AF-C001"?"ALTA":"REVISION_PRIORITARIA"):estado==="ERROR"?"REVISION_TECNICA":estado==="NO_EVALUABLE"?"OBTENER_EVIDENCIA":"SIN_HALLAZGO_EN_ALCANCE",materialidad:"NO_DETERMINADA",fraude:"NO_DETERMINADO",accion:estado==="SATISFACTORIO"?"Conservar evidencia y alcance de la verificacion.":regla.accion};
}
module.exports={clasificarControl};
