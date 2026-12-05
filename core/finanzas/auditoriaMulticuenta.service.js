"use strict";
const {auditarConciliacionInterna}=require("./auditoriaConciliacionInterna.service");
function auditarMulticuenta({scope,fuentes,cuentas,snapshots}={}){
 const fail=(codigo)=>({control:"AF-C008",version:"1.0.0",estado:"NO_EVALUABLE",codigo,evidencia:{}});
 const keys=["empresaId","sedeId","periodo","moneda"];
 if(!scope||keys.some(k=>!scope[k])||scope.moneda!=="COP"||fuentes?.completo!==true||!Array.isArray(fuentes.registros)||!Array.isArray(cuentas)||!cuentas.length||!Array.isArray(snapshots))return fail("COBERTURA_INSUFICIENTE");
 const ids=new Set(cuentas);
 if(ids.size!==cuentas.length||cuentas.some(id=>typeof id!=="string"||!id)||snapshots.length!==ids.size)return fail("CUENTAS_INCONSISTENTES");
 const vistos=new Set(),movimientos=[],movIds=new Set();
 for(const s of snapshots){
  if(!s||s.completo!==true||!ids.has(s.cuentaId)||vistos.has(s.cuentaId)||keys.some(k=>s[k]!==scope[k])||!Array.isArray(s.registros))return fail("SNAPSHOT_INCONSISTENTE");
  vistos.add(s.cuentaId);
  for(const r of s.registros){
   if(!r||!r.id||movIds.has(r.id)||r.cuentaId!==s.cuentaId||keys.some(k=>r[k]!==scope[k]))return fail("MOVIMIENTO_INCONSISTENTE");
   movIds.add(r.id);movimientos.push({...r,cuentaId:"MULTICUENTA"});
  }
 }
 if(keys.some(k=>fuentes[k]!==scope[k])||fuentes.registros.some(r=>!r||keys.some(k=>r[k]!==scope[k])))return fail("FUENTES_INCONSISTENTES");
 const agregado={...scope,cuentaId:"MULTICUENTA"};
 const r=auditarConciliacionInterna({scope:agregado,fuentes:{...agregado,completo:true,registros:fuentes.registros.map(r=>({...r,cuentaId:agregado.cuentaId}))},movimientos:{...agregado,completo:true,registros:movimientos}});
 return {...r,control:"AF-C008",evidencia:{...r.evidencia,alcance:"CUENTAS_DECLARADAS_Y_PERIODO_NO_CERTIFICA_COBERTURA_TOTAL",cuentas:cuentas.length}};
}
module.exports={auditarMulticuenta};
