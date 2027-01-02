"use strict";
const mongoose=require("mongoose"),home=require("./homePersonal.service"),{fechaVerificable,diaCivilBogota}=require("./fechaPersonal.service");
const exacto=v=>Number.isSafeInteger(v)&&v>=0,money=n=>new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(n);
const {verificarDetalleCompromisos}=require("./detalleCompromisosVerificablePersonal.service");
const fallar=(codigo,mensaje,accion)=>({autorizado:false,codigo,mensaje,accion});
function validar(h,ahora){
 const a=h?.asesor;

 if(!(ahora instanceof Date)||!Number.isFinite(+ahora))return fallar("CORTE_INVALIDO","No pude verificar la fecha de esta consulta.","Actualiza la consulta antes de gastar.");
 if(a?.tarjetasHoySinConfirmar!==undefined&&(!Array.isArray(a.tarjetasHoySinConfirmar)||a.tarjetasHoySinConfirmar.length))return fallar("TARJETA_HOY_SIN_CONFIRMAR","Hay una tarjeta con día de pago hoy cuyo ciclo requiere verificación.","Revisa el ciclo y sus pagos sin volver a registrarlos.");
 if(a?.pagosPrestamoSinImputar!==undefined&&(!Array.isArray(a.pagosPrestamoSinImputar)||a.pagosPrestamoSinImputar.length))return fallar("PAGOS_SIN_IMPUTACION","Hay pagos de préstamo sin ciclo verificable; no se usan para reducir otra cuota.","Revisa el ciclo y vencimiento de esos pagos sin volver a registrarlos.");
 if(a?.aptoParaDisponibleHoy!==true||a.saldoRealConocido!==true||a.saldoConfiabilidad!=="VERIFICADO"||a.saldoRequiereReconciliacion!==false||h?.caja?.liquidezConciliada!==true)return fallar("CONCILIACION_PENDIENTE","Falta verificar saldo u obligaciones; un saldo reconstruido no autoriza gasto.","Concilia el saldo y las obligaciones pendientes.");
 if(["obligacionesSinFecha","gastosRecurrentesHoySinConciliar","vencimientosAtrasados","cuotasSinDefinir"].some(k=>!Array.isArray(a[k])||a[k].length!==0))return fallar("OBLIGACIONES_PENDIENTES","Hay obligaciones o gastos previstos sin conciliar; no calculo otro cupo para reemplazarlos.","Confirma las obligaciones y gastos pendientes.");
 const ingreso=fechaVerificable(a.proximoIngreso?.fecha);
 if(a.proximoIngresoConocido!==true||!exacto(a.proximoIngreso?.montoMinor)||a.proximoIngreso.montoMinor===0||!ingreso||diaCivilBogota(ingreso)<=diaCivilBogota(ahora))return fallar("INGRESO_NO_VERIFICABLE","Falta una fecha futura válida y un importe exacto del próximo ingreso previsto.","Registra fecha e importe del próximo ingreso previsto.");
 if(!verificarDetalleCompromisos({compromisos:a.compromisosAntesProximoIngreso,totalMinor:a.gastosFijosAntesProximoIngresoMinor,desde:ahora,hasta:ingreso}))return fallar("COMPROMISOS_NO_VERIFICABLES","El detalle de compromisos no coincide con el total o el período de esta consulta.","Revisa las fechas e importes de los compromisos antes de gastar.");
 const corte=fechaVerificable(h.corte),saldo=h.verdadFinanciera?.saldo,decision=h.verdadFinanciera?.disponibleHoy,saldoCorte=fechaVerificable(saldo?.corte),decisionCorte=fechaVerificable(decision?.corte);
 if(h.moneda!=="COP"||!corte||+corte!==+ahora||!saldo||saldo.tipo!=="HECHO"||saldo.confianza!=="VERIFICADO"||saldo.requiereReconciliacion!==false||saldo.fuente!==a.fuenteSaldo||typeof saldo.fuente!=="string"||!saldo.fuente.trim()||!decision||decision.tipo!=="DECISION"||decision.confianza!=="ALTA"||decision.fuente!=="REGLA_DISPONIBLE_HOY"||decision.requiereReconciliacion!==false||!saldoCorte||!decisionCorte||+saldoCorte!==+corte||+decisionCorte!==+corte)return fallar("EVIDENCIA_NO_VERIFICABLE","La evidencia financiera no corresponde a esta consulta verificada.","Actualiza la consulta y revisa la conciliación.");
 try{
  for(const k of ["saldoRealMinor","gastosFijosAntesProximoIngresoMinor","colchonMinor","disponibleHoyMinor","gastoMaximoSiGravadoMinor","reservaGmfSiGravadoMinor"])if(!exacto(a[k]))throw Error();
  const calculo=home.calcularDisponibleHoy({saldoMinor:a.saldoRealMinor,gastosFijosAntesProximoIngresoMinor:a.gastosFijosAntesProximoIngresoMinor}),gmf=home.calcularEscenarioGmfGravado({saldoMinor:a.saldoRealMinor,gastosFijosAntesProximoIngresoMinor:a.gastosFijosAntesProximoIngresoMinor});
  if(calculo.colchonMinor!==a.colchonMinor||calculo.disponibleHoyMinor!==a.disponibleHoyMinor||calculo.estaEnRojo!==a.estaEnRojo||saldo.montoMinor!==a.saldoRealMinor||decision.montoMinor!==a.disponibleHoyMinor||a.escenarioGmf!=="SIMULACION_GRAVADO_NO_VERIFICADO"||gmf.gastoMaximoSiGravadoMinor!==a.gastoMaximoSiGravadoMinor||gmf.reservaGmfSiGravadoMinor!==a.reservaGmfSiGravadoMinor)throw Error();
  return{autorizado:true,codigo:"ASESOR_VERIFICADO",datos:{aptoParaDisponibleHoy:true,disponibleHoyMinor:a.disponibleHoyMinor,saldoRealMinor:a.saldoRealMinor,gastosFijosAntesProximoIngresoMinor:a.gastosFijosAntesProximoIngresoMinor,colchonMinor:a.colchonMinor,faltanteActualMinor:calculo.estaEnRojo?-calculo.baseMinor:0,estaEnRojo:calculo.estaEnRojo,gastoMaximoSiGravadoMinor:a.gastoMaximoSiGravadoMinor,reservaGmfSiGravadoMinor:a.reservaGmfSiGravadoMinor,escenarioGmf:a.escenarioGmf,proximoIngreso:{fecha:ingreso.toISOString(),montoMinor:a.proximoIngreso.montoMinor},corte:corte.toISOString()}};
 }catch{return fallar("IMPORTES_INCONSISTENTES","Los importes y la decisión del asesor no coinciden; no invento un disponible alternativo.","Revisa la conciliación de tus fuentes.");}
}
function presentar(v,tipo="DISPONIBLE_HOY"){
 if(!v.autorizado)return{tipo,respuesta:"🟡 No tengo un cupo de gasto autorizado.\n"+v.mensaje+"\nAcción: "+v.accion,datos:{aptoParaDisponibleHoy:false,disponibleHoyMinor:null,motivo:v.codigo,...(tipo==="META_INGRESOS_PARA_GASTAR"?{ingresoObjetivoMinor:null}:{}),...(v.codigo==="CONCILIACION_PENDIENTE"?{requiereReconciliacion:true}:{})},fuente:"ASESOR_HOME_VERIFICADO"};
 const a=v.datos,fecha=new Intl.DateTimeFormat("es-CO",{timeZone:"America/Bogota",day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date(a.proximoIngreso.fecha));let lineas;
 if(tipo==="META_INGRESOS_PARA_GASTAR")lineas=["🟡 Una meta de ingresos requiere objetivo de gasto y fecha.","Disponible Hoy autorizado: "+money(a.disponibleHoyMinor)+" entre gasto e impuestos.",a.estaEnRojo?"La brecha actual de cobertura es "+money(a.faltanteActualMinor)+"; no equivale al ingreso adicional necesario.":"La caja registrada cubre compromisos y colchón actuales.","Nuevos ingresos, gastos o impuestos cambian el cálculo; no invento una meta.","Acción: define el gasto objetivo y su fecha."];
 else if(a.estaEnRojo)lineas=["🔴 Disponible Hoy: "+money(a.disponibleHoyMinor)+".","Faltan "+money(a.faltanteActualMinor)+" para cubrir compromisos y colchón actuales.","Caja "+money(a.saldoRealMinor)+"; compromisos "+money(a.gastosFijosAntesProximoIngresoMinor)+"; colchón "+money(a.colchonMinor)+".","Próximo ingreso previsto registrado: "+fecha+".","Ese ingreso no cuenta como saldo recibido ni se garantiza su llegada.","Acción: no hagas gasto discrecional hoy."];
 else lineas=[(a.disponibleHoyMinor>0?"🟢":"🟡")+" Disponible Hoy registrado: "+money(a.disponibleHoyMinor)+" en salidas totales.","Caja "+money(a.saldoRealMinor)+" − compromisos "+money(a.gastosFijosAntesProximoIngresoMinor)+" − colchón "+money(a.colchonMinor)+".","Próximo ingreso previsto registrado: "+fecha+".","Si la salida está gravada: hasta "+money(a.gastoMaximoSiGravadoMinor)+" de gasto + "+money(a.reservaGmfSiGravadoMinor)+" de 4×1.000.","Es una simulación: no confirma exención ni garantiza el ingreso.",a.disponibleHoyMinor===0?"Acción: no hagas gasto discrecional hoy.":"Acción: no superes "+money(a.disponibleHoyMinor)+" entre gasto e impuestos."];
 return{tipo,respuesta:lineas.join("\n"),datos:{...a,...(tipo==="META_INGRESOS_PARA_GASTAR"?{ingresoObjetivoMinor:null,requiereObjetivo:true}:{})},fuente:"ASESOR_HOME_VERIFICADO"};
}
// Observación C2 común: otros textos no pueden relajar evidencia o recalcular cupos.
async function observar(usuarioId,{ahora=new Date()}={}){
 if(!mongoose.isValidObjectId(usuarioId))throw Object.assign(new Error("Consulta financiera inválida"),{statusCode:400});
 if(!(ahora instanceof Date)||!Number.isFinite(+ahora))return validar(null,ahora);
 const corte=new Date(+ahora);let h;
 try{h=await home.obtener(usuarioId,new Date(+corte));}catch{return fallar("SERVICIO_NO_VERIFICABLE","No pude verificar los registros actuales; no hay monto autorizado.","Reintenta la consulta cuando se restablezca la verificación.");}
 return validar(h,corte);
}
async function consultar(usuarioId,{ahora=new Date(),tipo="DISPONIBLE_HOY"}={}){
 if(!["DISPONIBLE_HOY","META_INGRESOS_PARA_GASTAR"].includes(tipo))throw Object.assign(new Error("Consulta financiera inválida"),{statusCode:400});
 return presentar(await observar(usuarioId,{ahora}),tipo);
}
module.exports={validar,presentar,observar,consultar};
