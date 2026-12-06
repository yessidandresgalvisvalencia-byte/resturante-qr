"use strict";
// Deterministic diagnostic hypotheses; never assign individual blame or mutate operations.
const RULES=Object.freeze([
 ["AO-C033","ABASTECIMIENTO","AO-C001","AO-C007","Revisar disponibilidad, órdenes de compra y fechas de reposición.","Verificar demanda, entregas y existencias físicas."],
 ["AO-C034","MERMA","AO-C004","AO-C002","Contrastar desperdicios con vencimientos y rotación por lote.","Verificar coincidencia de productos, lotes y fechas."],
 ["AO-C035","INVENTARIO","AO-C005","AO-C003","Conciliar movimientos con conteo físico y unidades de medida.","Revisar documentos de movimiento y ajustes autorizados."],
 ["AO-C036","VENTAS","AO-C006","AO-C011","Investigar motivos registrados de anulación y reprocesos.","Separar devoluciones legítimas, errores y cancelaciones."],
 ["AO-C037","COMPRAS","AO-C008","AO-C012","Revisar documentación y conciliación de importes de compras.","Contrastar documentos originales y condiciones pactadas."],
 ["AO-C038","ASISTENCIA","AO-C013","AO-C015","Revisar integridad de marcaciones y configuración de turnos.","Contrastar horarios autorizados y registros faltantes."],
 ["AO-C039","PROCESOS","AO-C022","AO-C023","Investigar etapas con mayor duración observada.","Medir demanda, colas, capacidad y variabilidad por etapa."],
 ["AO-C040","DETERIORO","AO-C026","AO-C030","Revisar desviación histórica y tendencia del desperdicio.","Contrastar cambios de demanda, mezcla de productos y método de registro."]
].map(([id,area,principal,contexto,accion,verificacion])=>Object.freeze({id,area,principal,contexto,accion,verificacion})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function diagnosticarOperaciones({scope,controles}={}){
 const result=(r,estado,codigo,evidencia={})=>({control:r.id,version:"1.0.0",fuente:r.principal,estado,codigo,evidencia});
 if(!scope||!oid(scope.empresaId)||!oid(scope.sedeId)||!["desde","hasta","corte"].every(k=>iso(scope[k]))||Date.parse(scope.desde)>=Date.parse(scope.hasta)||Date.parse(scope.hasta)>Date.parse(scope.corte)||Date.parse(scope.hasta)-Date.parse(scope.desde)>32*86400000||!Array.isArray(controles)||controles.length>60)return RULES.map(r=>result(r,"ERROR","ENTRADA_INVALIDA"));
 const map=new Map();
 for(const c of controles){if(!c||typeof c.control!=="string"||map.has(c.control))return RULES.map(r=>result(r,"ERROR","CONTROL_DUPLICADO_O_INVALIDO"));map.set(c.control,c);}
 const usable=c=>c&&["MEDIDO","OBSERVACION"].includes(c.estado)&&typeof c.version==="string"&&c.version.length>0&&c.evidencia&&typeof c.evidencia==="object";
 return RULES.map(r=>{
  const a=map.get(r.principal),b=map.get(r.contexto);
  if(!usable(a))return result(r,"NO_EVALUABLE","CONTROL_PRINCIPAL_NO_ACREDITADO");
  if(a.estado!=="OBSERVACION")return result(r,"MEDIDO","SIN_DISPARADOR_REGISTRADO",{referencias:[{control:a.control,version:a.version}],alcance:"SIN_CONCLUSION_CAUSAL"});
  // A downward waste anomaly is not deterioration.
  if(r.id==="AO-C040"&&!(a.evidencia.puntuacionRobusta>0))return result(r,"MEDIDO","SIN_DETERIORO_ACREDITADO");
  const corroborado=usable(b)&&b.estado==="OBSERVACION";
  const referencias=[a,...(usable(b)?[b]:[])].map(x=>({control:x.control,version:x.version,estado:x.estado}));
  return result(r,"OBSERVACION","HIPOTESIS_REQUIERE_VERIFICACION",{area:r.area,prioridad:corroborado?"REVISION_PRIORITARIA":"REVISION",referencias,accion:r.accion,verificacion:r.verificacion,contextoDisponible:!!usable(b),alcance:"HIPOTESIS_NO_CAUSA_DEMOSTRADA_NI_AHORRO_CERTIFICADO",ejecucionAutomatica:false});
 });
}
module.exports={RULES,diagnosticarOperaciones};
