"use strict";
const {areaResponsable}=require("./auditoriaOperativaResponsables.service");
const {MAP,resultadoAcreditado}=require("./auditoriaOperativaMejoras.service");
const {RULES}=require("./auditoriaOperativaDiagnostico.service");
const PLANES=Object.freeze({
 "AO-C033":["Disponibilidad de inventario","Hay existencias registradas en cero.","Puede interrumpir ventas o producción.","Identificar referencias agotadas; contrastar el conteo físico y pedidos pendientes; calcular la reposición según demanda y plazo de entrega; solicitar aprobación de compra.","Comprobar que las referencias necesarias recuperen disponibilidad."],
 "AO-C034":["Desperdicio registrado","Se registraron salidas por desperdicio.","Puede aumentar costos y reducir el margen.","Identificar productos y lotes afectados; verificar vencimientos, conservación y porciones; aplicar rotación por vencimiento y ajustar producción a demanda; registrar la acción autorizada.","Comparar la proporción de movimientos por desperdicio en periodos equivalentes."],
 "AO-C035":["Inconsistencias de inventario","Existen movimientos cuya aritmética de existencias no coincide.","Puede distorsionar existencias y decisiones de compra.","Revisar documentos y unidades de medida; hacer conteo físico de referencias afectadas; conciliar entradas y salidas; solicitar un ajuste autorizado con soporte si corresponde.","Recalcular movimientos y comprobar coincidencia con el conteo."],
 "AO-C036":["Anulaciones comerciales","Existen ventas registradas como anuladas.","Pueden representar reprocesos o cancelaciones legítimas.","Clasificar motivos de anulación; contrastar pedidos, comprobantes y devoluciones; corregir el procedimiento que genere errores repetidos; validar con el administrador.","Comparar la tasa de anulaciones y sus motivos en periodos equivalentes."],
 "AO-C037":["Documentación de compras","Hay compras registradas sin número de documento.","Puede dificultar la conciliación y trazabilidad.","Localizar compras afectadas; solicitar los soportes originales al proveedor; contrastar subtotal, impuestos y total; completar únicamente datos comprobados mediante el flujo autorizado.","Verificar que las compras revisadas tengan soporte y totales conciliados."],
 "AO-C038":["Marcaciones laborales","Hay marcaciones incompletas registradas.","Puede afectar la confiabilidad de los registros de asistencia.","Contrastar turnos y marcaciones con el responsable; solicitar justificación de registros faltantes; corregir mediante el procedimiento autorizado; verificar que no se dupliquen intervalos.","Reevaluar registros completos sin inferir incumplimiento individual ni modificar nómina."],
 "AO-C039":["Plazos operativos","Se observan incumplimientos del plazo registrado en la cohorte evaluable.","Puede afectar la experiencia del cliente y la capacidad operativa.","Revisar tiempos por etapa; contrastar demanda, capacidad y colas; redistribuir tareas con aprobación del responsable; probar el cambio durante un periodo comparable.","Medir cumplimiento de plazos y duración por etapa en una cohorte completa."],
 "AO-C040":["Deterioro histórico del desperdicio","La métrica de desperdicio presenta una desviación histórica positiva.","Puede reflejar un deterioro operativo o cambios de demanda y registro.","Contrastar periodos, mezcla de productos y método de registro; localizar los principales desperdicios; ajustar compras, rotación y producción según evidencia; registrar la intervención.","Comparar la tasa de desperdicio en periodos compatibles, sin atribuir causalidad automáticamente."]
});
function evidenciaCuantificada(c){
 const e=c?.evidencia;
 if(!e||!Number.isSafeInteger(e.registros)||e.registros<=0||!Number.isSafeInteger(e.observados)||e.observados<0||e.observados>e.registros)return null;
 return {registros:e.registros,observados:e.observados};
}
function mensajeOperativo({control,prioridad,tipo="NUEVO",medicion,mejora}={}){
 const r=RULES.find(x=>x.id===control),p=PLANES[control];
 if(!r||!p||!["REVISION","REVISION_PRIORITARIA"].includes(prioridad))throw Error("ALERTA_INVALIDA");
 if(tipo==="MEJORA_OBSERVADA"){
  const e=mejora;
  const valid=resultadoAcreditado({control:e?.controlAprendizaje,estado:"MEDIDO",codigo:"CAMBIO_OBSERVADO",evidencia:{...e,delta:e?.despues-e?.antes,resultado:"MEJORA_OBSERVADA",alcance:"ASOCIACION_TEMPORAL_NO_EFECTO_CAUSAL",ajusteAutomatico:false}});
  if(!valid||MAP[e.controlAprendizaje]!==control)throw Error("MEJORA_NO_ACREDITADA");
  const fmt=n=>e.unidad==="PUNTOS_BASE"?(n/100).toFixed(2)+" %":(n/60000).toFixed(2)+" min";
  const relativa=(Number(BigInt(e.antes-e.despues)*10000n/BigInt(e.antes))/100).toFixed(2);
  return {areaResponsable:areaResponsable(control),titulo:"Mejora observada: "+p[0],mensaje:"El indicador pasó de "+fmt(e.antes)+" a "+fmt(e.despues)+", una reducción relativa de "+relativa+" %. La comparación se realizó con periodos compatibles posteriores a una intervención registrada. No demuestra causalidad ni ahorro económico.",recomendacion:"Mantener la acción autorizada; comprobar que el cambio se sostenga; revisar efectos secundarios sobre calidad, demanda y capacidad antes de extenderlo.",verificacion:p[4],referencias:[e.controlAprendizaje,...e.referencias],alcance:"ASOCIACION_TEMPORAL_NO_EFECTO_CAUSAL"};
 }
 const m=evidenciaCuantificada({evidencia:medicion});
 const cifra=m?" Registros observados: "+m.observados+" de "+m.registros+".":" No hay un conteo agregado acreditado para este aviso.";
 if(tipo==="RESUELTO_OBSERVADO")return {areaResponsable:areaResponsable(control),titulo:"Condición no observada: "+p[0],mensaje:"La reevaluación no encontró la condición registrada anteriormente."+cifra+" Esto no certifica una corrección física ni demuestra causalidad.",recomendacion:"Mantener la vigilancia.",verificacion:r.verificacion,referencias:[r.principal],alcance:"RESOLUCION_OBSERVADA_NO_CERTIFICACION"};
 const prefijos={NUEVO:"GRUK detectó",PERSISTENTE:"GRUK sigue observando",ESCALADO:"GRUK elevó la prioridad de",REINCIDENTE:"GRUK volvió a detectar"};
 if(!Object.hasOwn(prefijos,tipo))throw Error("TIPO_INVALIDO");
 return {areaResponsable:areaResponsable(control),titulo:p[0],mensaje:prefijos[tipo]+" una condición que requiere "+(prioridad==="REVISION_PRIORITARIA"?"revisión prioritaria":"revisión")+". "+p[1]+cifra+" Impacto posible: "+p[2],recomendacion:r.accion+" Plan de solución: "+p[3],verificacion:p[4],referencias:[r.principal],alcance:"HALLAZGO_REGISTRADO_NO_CAUSA_DEMOSTRADA"};
}
module.exports={mensajeOperativo,evidenciaCuantificada};
