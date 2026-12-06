"use strict";
function auditarAnomalias({scope,fuentes}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C018",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||fuentes?.completo!==true||!Array.isArray(fuentes.registros))return r("NO_EVALUABLE","FUENTES_NO_ACREDITADAS");
 const keys=["empresaId","sedeId","cuentaId","periodo","moneda"];
 if(keys.some(k=>!scope[k]||fuentes[k]!==scope[k])||scope.moneda!=="COP")return r("ERROR","SCOPE_INVALIDO");
 const grupos=new Map(),ids=new Set(),senales=[],cobertura=[];
 for(const v of fuentes.registros){
  if(!v||keys.some(k=>v[k]!==scope[k])||!["Venta","Gasto"].includes(v.origen)||!["PAGADO_DECLARADO","PENDIENTE","DESCONOCIDO","ANULADO"].includes(v.estadoPago)||typeof v.id!=="string"||!v.id||typeof v.montoCentavos!=="string"||!/^\d{1,30}$/.test(v.montoCentavos))return r("ERROR","REGISTRO_INVALIDO");
  const id=JSON.stringify([v.origen,v.id]);if(ids.has(id))return r("ERROR","IDENTIDAD_DUPLICADA");ids.add(id);
  if(v.estadoPago==="ANULADO")continue;
  const k=v.origen+":"+v.estadoPago;
  if(!grupos.has(k))grupos.set(k,[]);
  grupos.get(k).push({id:v.id,monto:BigInt(v.montoCentavos)});
 }
 for(const [grupo,rows] of grupos){
  rows.sort((a,b)=>a.monto<b.monto?-1:a.monto>b.monto?1:0);
  if(rows.length<20){cobertura.push({grupo,n:rows.length,estado:"MUESTRA_INSUFICIENTE"});continue;}
  const q1=rows[Math.floor((rows.length-1)/4)].monto,q3=rows[Math.floor(3*(rows.length-1)/4)].monto;
  if(q3===q1){cobertura.push({grupo,n:rows.length,estado:"DISPERSION_INSUFICIENTE"});continue;}
  const umbral=q3+3n*(q3-q1);
  cobertura.push({grupo,n:rows.length,estado:"EVALUADO",umbralCentavos:String(umbral)});
  for(const v of rows)if(v.monto>umbral)senales.push({grupo,id:v.id,montoCentavos:String(v.monto),umbralCentavos:String(umbral),codigo:"IMPORTE_ATIPICO"});
 }
 return r("NO_EVALUABLE",senales.length?"SENALES_ESTADISTICAS_REQUIEREN_INVESTIGACION":"FRAUDE_NO_DETERMINADO",{alcance:"COMPARACION_INTERNA_DEL_PERIODO_NO_HISTORICA",fraude:"NO_DETERMINADO",senales,cobertura});
}
module.exports={auditarAnomalias};
