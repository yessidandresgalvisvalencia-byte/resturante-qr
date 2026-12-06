"use strict";
// Explicit counterfactual scenarios, not expected savings or autonomous changes.
const CATALOG_OPT=Object.freeze([
 ["AO-C041","Reducción hipotética de costo de desperdicio","AO-C009","costoParcialCentavos","CENTAVOS"],
 ["AO-C042","Reducción hipotética de importe anulado","AO-C011","importeAnuladoCentavos","CENTAVOS"],
 ["AO-C043","Reducción hipotética del tiempo de espera","AO-C018","sumaMs","MILISEGUNDOS"],
 ["AO-C044","Reducción hipotética del tiempo de preparación","AO-C019","sumaMs","MILISEGUNDOS"],
 ["AO-C045","Reducción hipotética del tiempo de entrega","AO-C020","sumaMs","MILISEGUNDOS"],
 ["AO-C046","Reducción hipotética de concentración de proveedor","AO-C010","mayorProveedorCentavos","CENTAVOS"]
].map(([id,nombre,origen,campo,unidad])=>Object.freeze({id,nombre,origen,campo,unidad})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const integer=v=>typeof v==="string"&&/^(0|[1-9][0-9]{0,29})$/.test(v);
const LEVELS=Object.freeze([500,1000,2000]);
function evaluarOptimizacion({scope,controles}={}){
 const r=(c,estado,codigo,evidencia={})=>({control:c.id,version:"1.0.0",fuente:c.origen,estado,codigo,evidencia});
 const all=(e,c)=>CATALOG_OPT.map(x=>r(x,e,c));
 if(!scope||!oid(scope.empresaId)||!oid(scope.sedeId)||!["desde","hasta","corte"].every(k=>iso(scope[k]))||Date.parse(scope.desde)>=Date.parse(scope.hasta)||Date.parse(scope.hasta)>Date.parse(scope.corte)||Date.parse(scope.hasta)-Date.parse(scope.desde)>32*86400000||!Array.isArray(controles)||controles.length>60)return all("ERROR","ENTRADA_INVALIDA");
 const m=new Map();for(const c of controles){if(!c||typeof c.control!=="string"||m.has(c.control))return all("ERROR","CONTROL_DUPLICADO_O_INVALIDO");m.set(c.control,c);}
 return CATALOG_OPT.map(c=>{
  const x=m.get(c.origen),e=x?.evidencia;
  if(!x||!["MEDIDO","OBSERVACION"].includes(x.estado)||typeof x.version!=="string"||!x.version||!e||typeof e.alcance!=="string"||!e.alcance||!integer(e[c.campo]))return r(c,"NO_EVALUABLE","BASE_NO_ACREDITADA");
  if(c.id==="AO-C041"&&(e.registrosSinCostoAcreditado!==0||e.alcanceMonetario!=="CANTIDAD_POR_COSTO_REGISTRADO_NO_PERDIDA_CONTABLE"))return r(c,"NO_EVALUABLE","COSTO_INCOMPLETO");
  if(c.id==="AO-C042"&&e.alcanceMonetario!=="IMPORTE_REGISTRADO_NO_INGRESO_PERDIDO")return r(c,"NO_EVALUABLE","IMPORTE_NO_ACREDITADO");
  if(c.unidad==="MILISEGUNDOS"&&(e.incompletos!==0||e.invalidos!==0||e.fuera!==0||!Number.isSafeInteger(e.completos)||e.completos<5))return r(c,"NO_EVALUABLE","COHORTE_INSUFICIENTE");
  const base=BigInt(e[c.campo]);
  if(!base)return r(c,"MEDIDO","SIN_BASE_POSITIVA",{base:"0",unidad:c.unidad});
  if(c.id==="AO-C046"&&(!integer(e.totalCentavos)||BigInt(e.totalCentavos)<base||!Number.isSafeInteger(e.proveedoresDeclarados)||e.proveedoresDeclarados<2))return r(c,"NO_EVALUABLE","DIVERSIFICACION_NO_ACREDITADA");
  const escenarios=LEVELS.map(p=>{const reduccion=base*BigInt(p)/10000n;return {supuestoReduccionPuntosBase:p,reduccionHipotetica:String(reduccion),remanente:String(base-reduccion)};});
  return r(c,"MEDIDO","ESCENARIOS_CONDICIONALES",{base:String(base),unidad:c.unidad,escenarios,referencia:{control:x.control,version:x.version},alcance:c.id==="AO-C046"?"REDISTRIBUCION_HIPOTETICA_NO_AHORRO":c.id==="AO-C042"?"IMPORTE_ANULADO_NO_INGRESO_RECUPERABLE":c.unidad==="MILISEGUNDOS"?"TIEMPO_HIPOTETICO_NO_CAPACIDAD_LIBERADA":"COSTO_REGISTRADO_NO_AHORRO_NETO",supuestos:"REDUCCION_ARITMETICA_CON_RESTO_CONSTANTE_NO_ESTIMACION_DE_FACTIBILIDAD",noSumarEntreControles:true,ejecucionAutomatica:false});
 });
}
module.exports={CATALOG_OPT,evaluarOptimizacion};
