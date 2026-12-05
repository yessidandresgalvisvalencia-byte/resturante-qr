"use strict";
function auditarIngresosGastos({scope,fuentes}={}){
 const result=(estado,codigo,evidencia={})=>({control:"AF-C009",version:"1.0.0",estado,codigo,evidencia});
 const keys=["empresaId","sedeId","cuentaId","periodo","moneda"];
 if(!scope||fuentes?.completo!==true||!Array.isArray(fuentes.registros))return result("NO_EVALUABLE","COBERTURA_INSUFICIENTE");
 if(keys.some(k=>!scope[k]||fuentes[k]!==scope[k])||scope.moneda!=="COP")return result("ERROR","SCOPE_INCONSISTENTE");
 const totales={},ids=new Set();
 for(const r of fuentes.registros){
  if(!r||keys.some(k=>r[k]!==scope[k])||!["Venta","Gasto"].includes(r.origen)||!["PAGADO_DECLARADO","PENDIENTE","DESCONOCIDO","ANULADO"].includes(r.estadoPago)||typeof r.montoCentavos!=="string"||!/^\d{1,30}$/.test(r.montoCentavos)||typeof r.id!=="string"||!r.id)return result("ERROR","REGISTRO_INVALIDO");
  const id=JSON.stringify([r.origen,r.id]);if(ids.has(id))return result("ERROR","IDENTIDAD_DUPLICADA");ids.add(id);
  const k=r.origen+":"+r.estadoPago;totales[k]=(totales[k]||0n)+BigInt(r.montoCentavos);
 }
 return result("NO_EVALUABLE","TOTALES_OPERATIVOS_NO_CERTIFICAN_DEVENGO",{alcance:"VENTAS_Y_GASTOS_REGISTRADOS_EN_SEDE_Y_PERIODO_NO_SUMAR_ENTRE_CUENTAS",registros:ids.size,totalesCentavos:Object.fromEntries(Object.entries(totales).map(([k,v])=>[k,String(v)]))});
}
module.exports={auditarIngresosGastos};
