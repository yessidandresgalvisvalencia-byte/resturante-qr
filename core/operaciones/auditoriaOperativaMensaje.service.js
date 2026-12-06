"use strict";
const {RULES}=require("./auditoriaOperativaDiagnostico.service");
const TITULOS=Object.freeze({"AO-C033":"Disponibilidad de inventario","AO-C034":"Desperdicio registrado","AO-C035":"Inconsistencias de inventario","AO-C036":"Anulaciones comerciales","AO-C037":"Documentación de compras","AO-C038":"Marcaciones laborales","AO-C039":"Plazos operativos","AO-C040":"Deterioro histórico del desperdicio"});
function mensajeOperativo({control,prioridad}={}){
 const r=RULES.find(x=>x.id===control);
 if(!r||!["REVISION","REVISION_PRIORITARIA"].includes(prioridad))throw Error("ALERTA_INVALIDA");
 return {titulo:TITULOS[control],mensaje:"GRUK detectó una condición registrada que requiere "+(prioridad==="REVISION_PRIORITARIA"?"revisión prioritaria":"revisión")+". "+r.accion,recomendacion:r.accion,verificacion:r.verificacion,referencias:[r.principal],alcance:"HALLAZGO_REGISTRADO_NO_CAUSA_DEMOSTRADA"};
}
module.exports={mensajeOperativo};
