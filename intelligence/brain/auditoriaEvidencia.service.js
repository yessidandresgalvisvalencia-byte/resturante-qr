"use strict";
const {generarInformeEjecutivo}=require("../../core/finanzas/auditoriaInforme.service");
function prepararEvidenciaAuditoria({auth,informe}={}){
 const negar=()=>({estado:"EVIDENCIA_NO_DISPONIBLE",referencias:[]});
 if(!auth||!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)||!auth.empresaId||!auth.sedeId||!informe?.scope)return negar();
 if(String(auth.empresaId)!==String(informe.scope.empresaId)||String(auth.sedeId)!==String(informe.scope.sedeId))return negar();
 const ejecutivo=generarInformeEjecutivo(informe);
 if(ejecutivo.estado!=="INTERPRETACION_LIMITADA_AL_ALCANCE")return negar();
 return {estado:"EVIDENCIA_LIMITADA",fuente:"AUDITORIA_FINANCIERA_GRUK",periodo:informe.scope.periodo,capturadoAt:informe.capturadoAt,resumen:ejecutivo.resumen,controlesNoIncluidos:ejecutivo.controlesNoIncluidos,referencias:ejecutivo.acciones.map(a=>({ ...a.referencia,naturaleza:a.naturaleza,prioridad:a.prioridad,recomendacion:a.recomendacion})),opinion:"NO_EMITIDA",fraude:"NO_DETERMINADO",permiteEscritura:false};
}
module.exports={prepararEvidenciaAuditoria};
