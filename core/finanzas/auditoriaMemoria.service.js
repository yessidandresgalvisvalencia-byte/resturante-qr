"use strict";
function resumirMemoriaAuditoria({scope,registros}={}){
 const no=()=>({estado:"EVIDENCIA_INSUFICIENTE",controles:[]});
 if(!scope||!["empresaId","sedeId","cuentaId"].every(k=>typeof scope[k]==="string"&&scope[k])||!Array.isArray(registros))return no();
 const eventos=new Set(),grupos=new Map();
 for(const fila of registros){
  const m=fila?.metadata;
  if(!m||String(fila.empresaId)!==scope.empresaId||String(fila.sedeId)!==scope.sedeId||m.cuentaId!==scope.cuentaId||m.moneda!=="COP"||typeof m.eventoId!=="string"||!m.eventoId||!/^AF-C0(?:0[1-9]|1[0-9]|20)$/.test(m.control)||typeof m.version!=="string"||typeof m.periodo!=="string"||!Number.isFinite(Date.parse(m.capturadoAt)))return no();
  if(eventos.has(m.eventoId))return no();
  eventos.add(m.eventoId);
  const key=JSON.stringify([m.control,m.version]);
  if(!grupos.has(key))grupos.set(key,{control:m.control,version:m.version,observaciones:0,periodos:new Set(),capturas:new Set()});
  const g=grupos.get(key);g.observaciones++;g.periodos.add(m.periodo);g.capturas.add(new Date(m.capturadoAt).toISOString());
 }
 return {estado:"MEMORIA_LIMITADA_A_PAGINA",observaciones:eventos.size,controles:[...grupos.values()].map(g=>({control:g.control,version:g.version,observaciones:g.observaciones,periodosObservados:g.periodos.size,capturasDistintas:g.capturas.size,estado:g.capturas.size>1?"OBSERVACIONES_REPETIDAS_DEL_CONTROL":"OBSERVACION_UNICA",hallazgosIndividuales:"NO_DETERMINADOS",efectividadCorrectiva:"NO_DETERMINADA"})).sort((a,b)=>b.capturasDistintas-a.capturasDistintas||a.control.localeCompare(b.control))};
}
module.exports={resumirMemoriaAuditoria};
