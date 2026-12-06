"use strict";
// Operational metrics: registered evidence only, no inference of physical inventory or productivity.
const VERSION="1.1.0";
const {cents,exactProduct}=require("../finanzas/dineroExacto");
const CATALOG=Object.freeze([
 ["AO-C001","Disponibilidad registrada","Inventario"],
 ["AO-C002","Existencias vencidas","Inventario"],
 ["AO-C003","Coherencia de estado de existencias","Inventario"],
 ["AO-C004","Desperdicio registrado","MovimientoInventario"],
 ["AO-C005","Coherencia de movimientos de entrada y salida","MovimientoInventario"],
 ["AO-C006","Anulaciones de ventas","Venta"],
 ["AO-C007","Compras sin proveedor registrado","Compra"],
 ["AO-C008","Compras sin documento registrado","Compra"],
 ["AO-C009","Costo registrado del desperdicio","MovimientoInventario"],
 ["AO-C010","Concentración de compras por proveedor declarado","Compra"],
 ["AO-C011","Importe registrado de ventas anuladas","Venta"],
 ["AO-C012","Compras con totales inconsistentes","Compra"]
].map(([id,nombre,fuente])=>Object.freeze({id,nombre,fuente})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const validDate=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const number=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
function evaluarOperaciones({scope,snapshots}={}){
 const r=(c,estado,codigo,evidencia={})=>({control:c.id,version:VERSION,estado,codigo,fuente:c.fuente,evidencia});
 const valid=scope&&oid(scope.empresaId)&&oid(scope.sedeId)&&validDate(scope.desde)&&validDate(scope.hasta)&&validDate(scope.corte)&&Date.parse(scope.desde)<Date.parse(scope.hasta)&&Date.parse(scope.hasta)<=Date.parse(scope.corte)&&Date.parse(scope.hasta)-Date.parse(scope.desde)<=32*86400000;
 return CATALOG.map(c=>{
  if(!valid)return r(c,"ERROR","ALCANCE_INVALIDO");
  const s=snapshots?.[c.fuente];
  if(s?.completo!==true||!Array.isArray(s.registros))return r(c,"NO_EVALUABLE","FUENTE_NO_ACREDITADA");
  const keys=["empresaId","sedeId","desde","hasta","corte"];
  if(keys.some(k=>s[k]!==scope[k])||s.registros.length>5000)return r(c,"ERROR","SNAPSHOT_INVALIDO");
  const ids=new Set();
  for(const v of s.registros){
   if(!v||v.empresaId!==scope.empresaId||v.sedeId!==scope.sedeId||!oid(v.id)||ids.has(v.id))return r(c,"ERROR","REGISTRO_INVALIDO");
   ids.add(v.id);
   if(c.fuente!=="Inventario"&&(!validDate(v.fecha)||Date.parse(v.fecha)<Date.parse(scope.desde)||Date.parse(v.fecha)>=Date.parse(scope.hasta)))return r(c,"ERROR","FECHA_FUERA_ALCANCE");
  }
  if(!ids.size)return r(c,"NO_EVALUABLE","SIN_REGISTROS");
  let filas=s.registros,observados=[],base=filas.length,limite,metricas={};
  if(c.fuente==="Inventario"){
   if(filas.some(v=>v.anulado!==false||!number(v.cantidad)||!["vigente","proximo","vencido","agotado"].includes(v.estado)||v.fechaVencimiento!=null&&!validDate(v.fechaVencimiento)))return r(c,"ERROR","INVENTARIO_INVALIDO");
   if(c.id==="AO-C001")observados=filas.filter(v=>v.cantidad===0);
   if(c.id==="AO-C002")observados=filas.filter(v=>v.cantidad>0&&v.fechaVencimiento!=null&&Date.parse(v.fechaVencimiento)<Date.parse(scope.corte));
   if(c.id==="AO-C003")observados=filas.filter(v=>(v.cantidad===0)!==(v.estado==="agotado"));
   limite="EXISTENCIAS_REGISTRADAS_NO_CONTEO_FISICO";
  }else if(c.fuente==="MovimientoInventario"){
   if(filas.some(v=>!number(v.cantidad)||!number(v.stockAnterior)||!number(v.stockNuevo)||!["entrada","salida","ajuste","traslado"].includes(v.tipo)||!["compra","venta","devolucion","desperdicio","ajuste","traslado","produccion","otro"].includes(v.motivo)))return r(c,"ERROR","MOVIMIENTO_INVALIDO");
   if(c.id==="AO-C004"||c.id==="AO-C009"){
    observados=filas.filter(v=>v.tipo==="salida"&&v.motivo==="desperdicio"&&v.cantidad>0);
    if(c.id==="AO-C009"){
     let total=0n,pendientes=0;
     for(const v of observados){try{if(!number(v.costoUnitario)||v.costoUnitario===0)throw Error("COSTO_NO_ACREDITADO");total+=exactProduct(cents(v.costoUnitario),v.cantidad);}catch{pendientes++;}}
     metricas={costoParcialCentavos:String(total),registrosSinCostoAcreditado:pendientes,alcanceMonetario:"CANTIDAD_POR_COSTO_REGISTRADO_NO_PERDIDA_CONTABLE"};
     if(pendientes)return r(c,"NO_EVALUABLE","COSTO_INCOMPLETO",metricas);
    }
   }
   else {filas=filas.filter(v=>["entrada","salida"].includes(v.tipo));base=filas.length;observados=filas.filter(v=>Math.abs(v.stockNuevo-v.stockAnterior-(v.tipo==="entrada"?v.cantidad:-v.cantidad))>Number.EPSILON*8*Math.max(1,v.stockAnterior,v.stockNuevo,v.cantidad));}
   limite="MOVIMIENTOS_REGISTRADOS_NO_CAUSALIDAD_NI_COSTO";
  }else if(c.fuente==="Venta"){
   if(filas.some(v=>!["pendiente","pagada","anulada"].includes(v.estado)))return r(c,"ERROR","VENTA_INVALIDA");
   observados=filas.filter(v=>v.estado==="anulada");limite="ANULACION_NO_IMPLICA_ERROR_O_FRAUDE";
   if(c.id==="AO-C011"){
    let total=0n;
    try{for(const v of observados){if(!number(v.total))throw Error("TOTAL_INVALIDO");total+=cents(v.total);}}catch{return r(c,"NO_EVALUABLE","IMPORTE_NO_ACREDITADO");}
    metricas={importeAnuladoCentavos:String(total),alcanceMonetario:"IMPORTE_REGISTRADO_NO_INGRESO_PERDIDO"};
   }
  }else{
   if(filas.some(v=>!["registrada","anulada"].includes(v.estado)))return r(c,"ERROR","COMPRA_INVALIDA");
   filas=filas.filter(v=>v.estado==="registrada");base=filas.length;
   if(c.id==="AO-C010"){
    const grupos=new Map();let total=0n;
    try{for(const v of filas){if(typeof v.proveedor!=="string"||!v.proveedor.trim()||!number(v.total))throw Error("COMPRA_INCOMPLETA");const n=v.proveedor.trim().toLocaleLowerCase("es");const m=cents(v.total);total+=m;grupos.set(n,(grupos.get(n)||0n)+m);}}catch{return r(c,"NO_EVALUABLE","PROVEEDOR_O_IMPORTE_NO_ACREDITADO");}
    if(!total)return r(c,"NO_EVALUABLE","SIN_BASE_MONETARIA");
    const mayor=[...grupos.values()].reduce((a,b)=>a>b?a:b,0n);
    return r(c,"MEDIDO","CONCENTRACION_MEDIDA_SIN_UMBRAL",{registros:base,proveedoresDeclarados:grupos.size,totalCentavos:String(total),mayorProveedorCentavos:String(mayor),participacionMayorPuntosBase:Number(mayor*10000n/total),alcance:"NOMBRES_DECLARADOS_NO_IDENTIDADES_VERIFICADAS"});
   }
   if(c.id==="AO-C012"){
    try{for(const v of filas){if(![v.subtotal,v.impuestos,v.total].every(number))throw Error("TOTAL_INVALIDO");if(cents(v.subtotal)+cents(v.impuestos)!==cents(v.total))observados.push(v);}}catch{return r(c,"NO_EVALUABLE","IMPORTE_NO_ACREDITADO");}
   }else{
   const campo=c.id==="AO-C007"?"proveedor":"numeroDocumento";
   if(filas.some(v=>v[campo]!=null&&typeof v[campo]!=="string"))return r(c,"ERROR","CAMPO_INVALIDO");
   observados=filas.filter(v=>!v[campo]?.trim());}limite="REGISTRO_INTERNO_NO_VERIFICACION_EXTERNA";
  }
  if(!base)return r(c,"NO_EVALUABLE","SIN_REGISTROS_APLICABLES");
  return r(c,observados.length?"OBSERVACION":"MEDIDO",observados.length?"CONDICION_REGISTRADA":"SIN_CONDICION_REGISTRADA",{registros:base,observados:observados.length,ids:observados.slice(0,50).map(v=>v.id),referenciasTruncadas:observados.length>50,alcance:limite,tasaPuntosBase:Math.floor(observados.length*10000/base),...metricas});
 });
}
module.exports={CATALOG,evaluarOperaciones};
