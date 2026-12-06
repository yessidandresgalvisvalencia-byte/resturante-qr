"use strict";
const reglas=Object.freeze({
 AF_C001:{riesgo:"INTEGRIDAD",accion:"Verificar cadena y registros originales antes de corregir."},
 AF_C002:{riesgo:"LIQUIDEZ",accion:"Contrastar cobros y movimientos con soportes independientes."},
 AF_C003:{riesgo:"DUPLICIDAD",accion:"Revisar referencias originales y determinar si existe doble registro."},
 AF_C004:{riesgo:"SALDOS",accion:"Contrastar saldo reconstruido con saldo independiente."},
 AF_C008:{riesgo:"CONCILIACION_MULTICUENTA",accion:"Contrastar cobertura de cuentas y soportes independientes antes de concluir."},
 AF_C007:{riesgo:"CONCILIACION_INTERNA",accion:"Contrastar diferencias con todas las cuentas, periodos y soportes de liquidacion."},
 AF_C006:{riesgo:"INTEGRIDAD_CAJA",accion:"Contrastar reversiones con sus movimientos originales y soportes."},
 AF_C005:{riesgo:"CONTABILIDAD",accion:"Revisar estados contables y ajustes del periodo."},
 AF_C009:{riesgo:"DEVENGO",accion:"Contrastar ingresos y gastos con soportes y reconocimiento contable."},
 AF_C010:{riesgo:"CARTERA",accion:"Conciliar ventas pendientes con cuentas por cobrar y recaudos."},
 AF_C011:{riesgo:"OBLIGACIONES",accion:"Verificar vencimientos y saldos pendientes con soportes de acreedores."},
 AF_C012:{riesgo:"LIQUIDEZ",accion:"Contrastar disponibilidad bancaria y obligaciones exigibles."},
 AF_C013:{riesgo:"INVENTARIO",accion:"Contrastar existencias registradas con conteo fisico y vencimientos."},
 AF_C014:{riesgo:"VALORACION",accion:"Verificar unidades, costos y politica de valoracion."},
 AF_C015:{riesgo:"PRODUCCION",accion:"Contrastar componentes del costo, porciones y soportes de produccion."},
 AF_C016:{riesgo:"RENTABILIDAD",accion:"Revisar costos acreditados, precios y margenes registrados."},
 AF_C017:{riesgo:"MERMAS",accion:"Contrastar desperdicios declarados con movimientos y soportes fisicos."},
 AF_C018:{riesgo:"ANOMALIAS",accion:"Investigar señales estadisticas con evidencia independiente sin atribuir fraude."},
 AF_C019:{riesgo:"FISCAL",accion:"Contrastar documentos y estados registrados con proveedor y autoridad fiscal."},
 AF_C020:{riesgo:"CIERRE",accion:"Resolver bloqueos y completar evidencia contable antes de autorizar cierre."}
});
function clasificarControl(control){
 const regla=reglas[String(control.control).replace("-","_")];
 if(!regla)return {prioridad:"NO_DETERMINADA",materialidad:"NO_DETERMINADA",accion:"Revisar contrato del control."};
 const estado=control.estado;
 return {riesgo:regla.riesgo,prioridad:estado==="HALLAZGO"?(control.control==="AF-C001"?"ALTA":"REVISION_PRIORITARIA"):estado==="ERROR"?"REVISION_TECNICA":estado==="NO_EVALUABLE"?(control.control==="AF-C018"&&Array.isArray(control.evidencia?.senales)&&control.evidencia.senales.length?"INVESTIGAR_ANOMALIA":"OBTENER_EVIDENCIA"):"SIN_HALLAZGO_EN_ALCANCE",materialidad:"NO_DETERMINADA",fraude:"NO_DETERMINADO",accion:estado==="SATISFACTORIO"?"Conservar evidencia y alcance de la verificacion.":regla.accion};
}
// Policy supplied by authorized accounting configuration, not inferred from sales.
function evaluarMaterialidad({diferenciaCentavos,baseCentavos,umbralPuntosBasicos}={}){
 const no=()=>({estado:"NO_DETERMINADA"});
 if(typeof diferenciaCentavos!=="string"||! /^-?\d{1,30}$/.test(diferenciaCentavos)||typeof baseCentavos!=="string"||! /^\d{1,30}$/.test(baseCentavos)||!Number.isInteger(umbralPuntosBasicos)||umbralPuntosBasicos<1||umbralPuntosBasicos>10000)return no();
 const base=BigInt(baseCentavos),d=BigInt(diferenciaCentavos);
 if(base<=0n)return no();
 const absoluto=d<0n?-d:d;
 const umbral=BigInt(umbralPuntosBasicos);
 return {estado:absoluto*10000n>=base*umbral?"SUPERA_O_IGUALA_UMBRAL":"BAJO_UMBRAL_CUANTITATIVO",diferenciaAbsolutaCentavos:String(absoluto),baseCentavos:String(base),umbralPuntosBasicos,alcance:"SOLO_CRITERIO_CUANTITATIVO_NO_DESCARTA_RIESGO_CUALITATIVO"};
}
module.exports={clasificarControl,evaluarMaterialidad};
