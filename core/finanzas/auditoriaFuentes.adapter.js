"use strict";
const { cents }=require("./dineroExacto");
// Internal adapter. Completeness and period membership must be established by the authorized reader.
function adaptarFuentesFinancieras({scope,ventas,gastos,completo}={}) {
 const fail=codigo=>({completo:false,codigo});
 if(!scope || !["empresaId","sedeId","periodo"].every(k=>typeof scope[k]==="string"&&scope[k]) || scope.moneda!=="COP") return fail("SCOPE_INVALIDO");
 if(completo!==true || !Array.isArray(ventas)||!Array.isArray(gastos)) return fail("COBERTURA_INSUFICIENTE");
 const registros=[],ids=new Set();
 for(const [origen,rows] of [["Venta",ventas],["Gasto",gastos]]) for(const r of rows){
  if(!r || String(r.empresaId)!==scope.empresaId || String(r.sedeId)!==scope.sedeId || r.periodo!==scope.periodo) return fail("SCOPE_INCONSISTENTE");
  const id=r._id==null?"":String(r._id),key=JSON.stringify([origen,id]);
  if(!id||ids.has(key)) return fail("IDENTIDAD_AMBIGUA");
  ids.add(key);
  const venta=origen==="Venta";
  if(!(venta?["pendiente","pagada","anulada"]:["registrado","anulado"]).includes(r.estado)) return fail("ESTADO_INVALIDO");
  if(!venta&&!["desconocido","pendiente","pagado"].includes(r.estadoPago)) return fail("ESTADO_PAGO_INVALIDO");
  let monto;
  try {monto=cents(venta?r.total:r.monto);if(monto<0n)return fail("IMPORTE_INVALIDO");}catch{return fail("IMPORTE_INVALIDO");}
  const anulado=["anulada","anulado"].includes(r.estado);
  const estadoPago=anulado?"ANULADO":venta?(r.estado==="pagada"?"PAGADO_DECLARADO":"PENDIENTE"):{pagado:"PAGADO_DECLARADO",pendiente:"PENDIENTE",desconocido:"DESCONOCIDO"}[r.estadoPago];
  registros.push({...scope,id,origen,montoCentavos:String(monto),estadoPago,referenciaOrigen:venta&&r.origenId&&r.origen?{tipo:r.origen,id:String(r.origenId)}:null,alcance:"ESTADO_DECLARADO_NO_EVIDENCIA_DE_LIQUIDACION"});
 }
 return {...scope,completo:true,registros};
}
module.exports={adaptarFuentesFinancieras};
