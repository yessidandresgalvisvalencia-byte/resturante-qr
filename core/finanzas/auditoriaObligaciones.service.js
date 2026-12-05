"use strict";
const {cents}=require("./dineroExacto");
function resultado(control,estado,codigo,evidencia={}){return {control,version:"1.0.0",estado,codigo,evidencia};}
function auditarCartera({scope,fuentes}={}){
 const r=(estado,codigo,evidencia)=>resultado("AF-C010",estado,codigo,evidencia);
 if(!scope||fuentes?.completo!==true||!Array.isArray(fuentes.registros))return r("NO_EVALUABLE","CARTERA_NO_ACREDITADA");
 const keys=["empresaId","sedeId","cuentaId","periodo","moneda"];
 if(keys.some(k=>!scope[k]||fuentes[k]!==scope[k]))return r("ERROR","SCOPE_INCONSISTENTE");
 let total=0n;const ids=new Set();
 for(const v of fuentes.registros){
  if(!v||keys.some(k=>v[k]!==scope[k]))return r("ERROR","SCOPE_INCONSISTENTE");
  if(v.origen!=="Venta"||v.estadoPago!=="PENDIENTE")continue;
  if(typeof v.id!=="string"||!v.id||ids.has(v.id)||typeof v.montoCentavos!=="string"||!/^\d{1,30}$/.test(v.montoCentavos))return r("ERROR","REGISTRO_INVALIDO");
  ids.add(v.id);total+=BigInt(v.montoCentavos);
 }
 return r("NO_EVALUABLE","VENTAS_PENDIENTES_NO_ACREDITAN_CARTERA",{ventasPendientes:ids.size,totalDeclaradoCentavos:String(total)});
}
function auditarObligaciones({scope,snapshot}={}){
 const r=(estado,codigo,evidencia)=>resultado("AF-C011",estado,codigo,evidencia);
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros))return r("NO_EVALUABLE","OBLIGACIONES_NO_ACREDITADAS");
 const keys=["empresaId","sedeId","moneda","corte"];
 if(keys.some(k=>!scope[k]||snapshot[k]!==scope[k])||scope.moneda!=="COP"||!Number.isFinite(Date.parse(scope.corte)))return r("ERROR","SCOPE_INCONSISTENTE");
 let exigible=0n,proyectado=0n,pendiente=0n,desconocidas=0,sinFecha=0;const ids=new Set(),hallazgos=[];
 const corte=new Date(scope.corte);corte.setUTCHours(0,0,0,0);const horizonte=+corte+8*86400000;
 for(const v of snapshot.registros){
  if(!v||keys.some(k=>v[k]!==scope[k])||!["COMPRA","GASTO","RECURRENTE"].includes(v.origenTipo)||typeof v.origenId!=="string"||!v.origenId)return r("ERROR","REGISTRO_INVALIDO");
  const fecha=v.fechaVencimiento==null?null:Date.parse(v.fechaVencimiento);
  if(fecha!==null&&!Number.isFinite(fecha))return r("ERROR","FECHA_INVALIDA");
  const id=JSON.stringify([v.origenTipo,v.origenId,v.origenTipo==="RECURRENTE"?fecha:null]);
  if(ids.has(id))return r("ERROR","IDENTIDAD_DUPLICADA");ids.add(id);
  if(v.origenTipo==="RECURRENTE"&&v.estadoPago!=="PROYECTADO")return r("ERROR","ESTADO_INVALIDO");
  if(v.origenTipo!=="RECURRENTE"&&!["pendiente","parcial","desconocido"].includes(v.estadoPago))return r("ERROR","ESTADO_INVALIDO");
  if(v.origenTipo==="GASTO"&&v.estadoPago==="parcial")return r("ERROR","ESTADO_INVALIDO");
  if(v.estadoPago==="desconocido"||v.cuantificable!==true){desconocidas++;continue;}
  let monto;try{monto=cents(v.montoPendiente,"montoPendiente");if(monto<0n)throw Error();}catch{return r("ERROR","MONTO_INVALIDO");}
  if(fecha===null)sinFecha++;
  if(v.origenTipo==="RECURRENTE"){if(fecha!==null&&fecha<horizonte)proyectado+=monto;continue;}
  pendiente+=monto;if(fecha!==null&&fecha<horizonte)exigible+=monto;
  if(fecha!==null&&fecha<+corte&&monto>0n)hallazgos.push({origenTipo:v.origenTipo,origenId:v.origenId,codigo:"OBLIGACION_VENCIDA_DECLARADA"});
 }
 return r(hallazgos.length?"HALLAZGO":"NO_EVALUABLE",hallazgos.length?"VENCIMIENTOS_DECLARADOS":"SIN_CERTIFICACION_DE_PASIVOS",{pendienteCentavos:String(pendiente),exigible7DiasCentavos:String(exigible),proyectado7DiasCentavos:String(proyectado),desconocidas,sinFecha,hallazgos});
}
function auditarLiquidez({scope,obligaciones,tesoreria}={}){
 const r=(estado,codigo,evidencia)=>resultado("AF-C012",estado,codigo,evidencia);
 if(!scope||obligaciones?.completo!==true||tesoreria?.completo!==true||["empresaId","sedeId","moneda","corte"].some(k=>!scope[k]||obligaciones[k]!==scope[k]||tesoreria[k]!==scope[k])||scope.moneda!=="COP")return r("NO_EVALUABLE","COBERTURA_NO_ACREDITADA");
 if(obligaciones.desconocidas!==0||obligaciones.sinFecha!==0)return r("NO_EVALUABLE","OBLIGACIONES_INCOMPLETAS");
 try{
 const valores=[tesoreria.saldoCentavos,obligaciones.exigible7DiasCentavos,obligaciones.proyectado7DiasCentavos];
 if(valores.some(v=>typeof v!=="string"||! /^-?\d{1,30}$/.test(v)))throw Error();
 const [saldo,exigible,proyectado]=valores.map(BigInt);if(exigible<0n||proyectado<0n)throw Error();
 const diferencia=saldo-exigible;
 return r(diferencia<0n?"HALLAZGO":"NO_EVALUABLE",diferencia<0n?"BRECHA_LIQUIDEZ_REGISTRADA":"COBERTURA_REGISTRADA_NO_CERTIFICA_SOLVENCIA",{saldoCentavos:String(saldo),brechaCentavos:String(diferencia),escenarioProyectadoCentavos:String(diferencia-proyectado)});
 }catch{return r("ERROR","MONTO_INVALIDO");}
}
module.exports={auditarCartera,auditarObligaciones,auditarLiquidez};
