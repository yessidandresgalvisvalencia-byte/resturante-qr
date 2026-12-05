"use strict";
const {cents}=require("./dineroExacto");
function auditarConciliacionInterna({scope,fuentes,movimientos}={}){
 const result=(estado,codigo,evidencia={})=>({control:"AF-C007",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||![fuentes,movimientos].every(s=>s?.completo===true&&Array.isArray(s.registros)))return result("NO_EVALUABLE","COBERTURA_INSUFICIENTE");
 const keys=["empresaId","sedeId","cuentaId","periodo","moneda"];
 if(keys.some(k=>!scope[k])||[fuentes,movimientos].some(s=>keys.some(k=>s[k]!==scope[k])||s.registros.some(r=>keys.some(k=>r[k]!==scope[k]))))return result("ERROR","SCOPE_INCONSISTENTE");
 const mapa=new Map(),totales=new Map(),pendientes=[],diferencias=[];
 const clave=(tipo,id)=>JSON.stringify([tipo,id]);
 try{
 for(const r of fuentes.registros){
  if(!["Venta","Gasto"].includes(r.origen)||!r.id||!/^\d+$/.test(r.montoCentavos))return result("ERROR","FUENTE_INVALIDA");
  const k=clave(r.origen.toUpperCase(),r.id);
  if(mapa.has(k))return result("ERROR","IDENTIDAD_AMBIGUA");
  mapa.set(k,r);
 }
 const ids=new Set();
 for(const r of movimientos.registros){
  if(!r.id||ids.has(r.id))return result("ERROR","IDENTIDAD_AMBIGUA");ids.add(r.id);
  if(!["VENTA","GASTO"].includes(r.origenTipo))continue;
  if(!r.origenId||!["ENTRADA","SALIDA"].includes(r.tipo))return result("NO_EVALUABLE","REFERENCIA_INSUFICIENTE");
  const k=clave(r.origenTipo,r.origenId),m=cents(r.monto);
  if(m<=0n)return result("ERROR","IMPORTE_INVALIDO");
  const signo=(r.origenTipo==="VENTA"?r.tipo==="ENTRADA":r.tipo==="SALIDA")?1n:-1n;
  totales.set(k,(totales.get(k)||0n)+signo*m);
 }
 for(const [k,neto] of totales){
  const r=mapa.get(k);
  if(!r){pendientes.push({referencia:k,codigo:"FUENTE_FUERA_DE_EVIDENCIA"});continue;}
  const declarado=BigInt(r.montoCentavos);
  if(neto!==declarado||r.estadoPago!=="PAGADO_DECLARADO")diferencias.push({referencia:k,registradoCentavos:String(neto),declaradoCentavos:String(declarado),diferenciaCentavos:String(neto-declarado),estadoPago:r.estadoPago});
 }
 for(const [k,r] of mapa)if(!totales.has(k)&&r.estadoPago==="PAGADO_DECLARADO")pendientes.push({referencia:k,codigo:"SIN_MOVIMIENTO_EN_CUENTA_Y_PERIODO"});
 }catch{return result("ERROR","EVIDENCIA_INVALIDA");}
 // Single account and period cannot establish completeness of settlement or reversals.
 return result("NO_EVALUABLE","CONTRASTE_PARCIAL_NO_CERTIFICA_LIQUIDACION",{alcance:"CUENTA_Y_PERIODO",referenciasComparadas:totales.size, diferencias,pendientes});
}
module.exports={auditarConciliacionInterna};
