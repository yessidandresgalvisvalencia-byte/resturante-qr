"use strict";
const { cents } = require("./dineroExacto");
// Pure adapter for authorized, consistent account snapshots; never writes.
function adaptarMovimientosCaja({scope, registros, completo}={}) {
  const fail=codigo=>({completo:false,codigo});
  if(!scope || !["empresaId","sedeId","cuentaId","periodo"].every(k=>typeof scope[k]==="string" && scope[k]) || scope.moneda!=="COP") return fail("SCOPE_INVALIDO");
  if(completo!==true || !Array.isArray(registros)) return fail("COBERTURA_INSUFICIENTE");
  const ids=new Set(), normalizados=[];
  for(const r of registros) {
    if(!r || String(r.empresaId)!==scope.empresaId || String(r.sedeId)!==scope.sedeId || String(r.cuentaTesoreriaId)!==scope.cuentaId || r.moneda!==scope.moneda || r.periodo!==scope.periodo) return fail("SCOPE_INCONSISTENTE");
    if(r.deletedAt!==null || r.estadoAsignacionCuenta!=="ASIGNADA") return fail("MOVIMIENTO_NO_EVALUABLE");
    const id=r._id==null?"":String(r._id);
    if(!id || ids.has(id)) return fail("IDENTIDAD_AMBIGUA");
    ids.add(id);
    if(!["ENTRADA","SALIDA"].includes(r.direccion) || !["CONFIRMACION","REVERSION"].includes(r.tipoAsiento)) return fail("CLASIFICACION_INSUFICIENTE");
    if(r.tipoAsiento==="REVERSION" && !r.movimientoOriginalId) return fail("REVERSION_SIN_ORIGEN");
    try {if(cents(r.monto)<=0n) return fail("IMPORTE_INVALIDO");} catch {return fail("IMPORTE_INVALIDO");}
    const tipo=r.tipoAsiento==="REVERSION"?(r.direccion==="ENTRADA"?"SALIDA":"ENTRADA"):r.direccion;
    normalizados.push({...scope,id,tipo,monto:r.monto,origen:"movimientos_caja",referencia:id,origenTipo:r.origenTipo||null,origenId:r.origenId?String(r.origenId):null,movimientoOriginalId:r.movimientoOriginalId?String(r.movimientoOriginalId):null});
  }
  return {...scope,completo:true,registros:normalizados,alcance:"MOVIMIENTOS_REGISTRADOS_NO_CONCILIACION_BANCARIA"};
}
module.exports={adaptarMovimientosCaja};
