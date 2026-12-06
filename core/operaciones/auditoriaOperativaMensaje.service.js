"use strict";
const {areaResponsable}=require("./auditoriaOperativaResponsables.service");
const {RULES}=require("./auditoriaOperativaDiagnostico.service");
const TITULOS=Object.freeze({"AO-C033":"Disponibilidad de inventario","AO-C034":"Desperdicio registrado","AO-C035":"Inconsistencias de inventario","AO-C036":"Anulaciones comerciales","AO-C037":"Documentación de compras","AO-C038":"Marcaciones laborales","AO-C039":"Plazos operativos","AO-C040":"Deterioro histórico del desperdicio"});
function mensajeOperativo({control,prioridad,tipo="NUEVO"}={}){
 const r=RULES.find(x=>x.id===control);
 if(!r||!["REVISION","REVISION_PRIORITARIA"].includes(prioridad))throw Error("ALERTA_INVALIDA");
 if(tipo==="RESUELTO_OBSERVADO")return {areaResponsable:areaResponsable(control),titulo:"Condición no observada: "+TITULOS[control],mensaje:"La reevaluación no encontró la condición registrada anteriormente. Esto no certifica una corrección física ni demuestra causalidad.",recomendacion:"Mantener la vigilancia.",verificacion:r.verificacion,referencias:[r.principal],alcance:"RESOLUCION_OBSERVADA_NO_CERTIFICACION"};
 const prefijos={NUEVO:"GRUK detectó",PERSISTENTE:"GRUK sigue observando",ESCALADO:"GRUK elevó la prioridad de",REINCIDENTE:"GRUK volvió a detectar"};
 if(!Object.hasOwn(prefijos,tipo))throw Error("TIPO_INVALIDO");
 return {areaResponsable:areaResponsable(control),titulo:TITULOS[control],mensaje:prefijos[tipo]+" una condición registrada que requiere "+(prioridad==="REVISION_PRIORITARIA"?"revisión prioritaria":"revisión")+". "+r.accion,recomendacion:r.accion,verificacion:r.verificacion,referencias:[r.principal],alcance:"HALLAZGO_REGISTRADO_NO_CAUSA_DEMOSTRADA"};
}
module.exports={mensajeOperativo};
