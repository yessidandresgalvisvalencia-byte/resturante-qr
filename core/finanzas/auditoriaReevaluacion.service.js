"use strict";
const {resumirMemoriaAuditoria}=require("./auditoriaMemoria.service");
const {recuperarObservaciones}=require("./auditoriaHistorial.service");
const {ejecutarAuditoriaFinanciera}=require("./auditoriaOrquestador.service");
async function reevaluarObservaciones({empresaId,sedeId,cuentaId,despuesId,limite=10}={}, {recuperar=recuperarObservaciones,ejecutar=ejecutarAuditoriaFinanciera,verificarCadena=require('./auditoriaCadena.service').auditarCadenaEmpresa}={}){
 if(![empresaId,sedeId,cuentaId].every(v=>typeof v==="string"&&/^[a-f0-9]{24}$/i.test(v))||!Number.isInteger(limite)||limite<1||limite>20)throw Error("SCOPE_O_LIMITE_INVALIDO");
 if(process.env.GRUK_AUDITORIA_CADENA==="true"){
  const {clasificarIncidenteCadena}=require("./auditoriaCadena.service");
  let diagnostico;
  try{diagnostico=clasificarIncidenteCadena(await verificarCadena({empresaId}));}catch{diagnostico=clasificarIncidenteCadena({estado:"NO_EVALUABLE",codigo:"CADENA_VERIFICACION_FALLIDA"});}
  if(!diagnostico.usarEvidencia)return {resultados:[],resumen:{observaciones:0,limitaciones:1,resolucionesAcreditadas:0},memoria:null,alcance:"EVIDENCIA_HISTORICA_RESTRINGIDA",continuacion:null,periodosEvaluados:0,diagnostico};
 }
 const pagina=await recuperar({empresaId,sedeId,cuentaId,despuesId,limite});
 const cache=new Map(),resultados=[];
 for(const fila of pagina.registros){
  const m=fila.metadata||{},base={eventoId:m.eventoId||null,estado:"PENDIENTE_VERIFICACION"};
  if(String(fila.empresaId)!==empresaId||String(fila.sedeId)!==sedeId||m.cuentaId!==cuentaId||m.moneda!=="COP"){resultados.push({...base,codigo:"SCOPE_INCONSISTENTE"});continue;}
  if(fila.autenticidad!=="FIRMA_VALIDA"||fila.integridad!=="HUELLA_COINCIDE"){resultados.push({...base,codigo:"EVIDENCIA_HISTORICA_NO_AUTENTICADA"});continue;}
  const partes=typeof m.periodo==="string"?m.periodo.split("/"):[],desde=new Date(partes[0]),hasta=new Date(partes[1]);
  if(partes.length!==2||!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde>=hasta||hasta-desde>32*86400000||desde.toISOString()+"/"+hasta.toISOString()!==m.periodo){resultados.push({...base,codigo:"PERIODO_INVALIDO"});continue;}
  try{
   if(!cache.has(m.periodo))cache.set(m.periodo,await ejecutar({scope:{empresaId,sedeId,cuentaId,moneda:"COP"},desde,hasta,incluirMulticuenta:true}));
   const informe=cache.get(m.periodo);
   const comparable=informe.scope&&["empresaId","sedeId","cuentaId"].every(k=>informe.scope[k]===({empresaId,sedeId,cuentaId})[k])&&informe.scope.periodo===m.periodo&&informe.scope.moneda==="COP"&&Date.parse(informe.capturadoAt)>Date.parse(m.capturadoAt);
   const control=comparable&&informe.controles?.find(c=>c.control===m.control&&c.version===m.version);
   resultados.push({...base,codigo:!comparable?"EVIDENCIA_NO_COMPARABLE":control?.estado==="HALLAZGO"?"CONTROL_CON_HALLAZGOS_REITERADOS":"RESOLUCION_INDIVIDUAL_NO_ACREDITADA",estadoControl:control?.estado||null,referencia:control?{control:control.control,version:control.version,periodo:m.periodo,capturadoAt:informe.capturadoAt}:null});
  }catch{resultados.push({...base,codigo:"REEVALUACION_NO_DISPONIBLE"});}
 }
 const resumen={observaciones:resultados.length,controlesConHallazgosReiterados:resultados.filter(r=>r.codigo==="CONTROL_CON_HALLAZGOS_REITERADOS").length,pendientesVerificacion:resultados.length,resolucionesAcreditadas:0,limitaciones:resultados.filter(r=>["SCOPE_INCONSISTENTE","PERIODO_INVALIDO","EVIDENCIA_NO_COMPARABLE","REEVALUACION_NO_DISPONIBLE","EVIDENCIA_HISTORICA_NO_AUTENTICADA"].includes(r.codigo)).length};
 return {resultados,resumen,memoria:resumirMemoriaAuditoria({scope:{empresaId,sedeId,cuentaId},registros:pagina.registros.filter(f=>f.autenticidad==="FIRMA_VALIDA"&&f.integridad==="HUELLA_COINCIDE")}),alcance:"PAGINA_DE_OBSERVACIONES_NO_CERTIFICA_RESOLUCION_INDIVIDUAL",continuacion:pagina.continuacion,periodosEvaluados:cache.size};
}
module.exports={reevaluarObservaciones};
