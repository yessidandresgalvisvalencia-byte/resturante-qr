"use strict";
// Closed deterministic conversational intents; no arbitrary database queries.
const intents=Object.freeze({RESUMEN:[57,56],RIESGOS:[55,56,58],INVENTARIO:[1,2,3,4,5,9,33,34,35,41],COMPRAS:[7,8,10,12,37,46],VENTAS:[6,11,36,42],PERSONAL:[13,14,15,16,38],PROCESOS:[17,18,19,20,21,22,23,24,39],ANOMALIAS:[25,26,27,28,29,30,31,32],OPTIMIZACION:[59],APRENDIZAJE:[47,48,49,50,60],CONFIANZA:[51,52,53,54,56]});
const id=n=>"AO-C"+String(n).padStart(3,"0");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function interpretarOperativa({auth,informe,intencion="RESUMEN"}={}){
 if(!auth||!oid(auth.empresaId)||!oid(auth.sedeId)||!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)||!["ADMIN","PERSONAL","RESTAURANTE","USUARIO"].includes(auth.identityType)||informe?.scope?.empresaId!==auth.empresaId||informe?.scope?.sedeId!==auth.sedeId)throw Error("ALCANCE_NO_AUTORIZADO");
 if(!Object.hasOwn(intents,intencion)||!Array.isArray(informe.controles)||informe.controles.length!==60||new Set(informe.controles.map(x=>x?.control)).size!==60)throw Error("INFORME_INVALIDO");
 const controles=intents[intencion].map(n=>informe.controles.find(c=>c.control===id(n)));
 if(controles.some(c=>!c||!["MEDIDO","OBSERVACION","NO_EVALUABLE","ERROR"].includes(c.estado)))throw Error("CONTROL_INVALIDO");
 const referencias=controles.map(c=>({control:c.control,version:c.version,fuente:c.fuente,estado:c.estado,codigo:c.codigo}));
 const observaciones=controles.filter(c=>c.estado==="OBSERVACION").length,medidos=controles.filter(c=>c.estado==="MEDIDO").length;
 const limitados=controles.length-medidos-observaciones;
 const respuesta="Consulta "+intencion.toLowerCase()+": "+medidos+" controles medidos, "+observaciones+" con observaciones y "+limitados+" no evaluables o con error. "+(limitados?"La evidencia disponible limita las conclusiones. ":"")+(observaciones?"Las observaciones requieren revisión; no demuestran por sí solas una causa. ":"")+"Consulta las referencias para verificar cada resultado.";
 return {intencion,respuesta,referencias,controles,scope:informe.scope,alcance:"LECTURA_OPERATIVA_NO_CERTIFICACION_NI_ACCION_AUTONOMA"};
}
module.exports={intents,interpretarOperativa};
