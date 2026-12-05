"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"2026-11",moneda:"COP"};
const inventarioScope={empresaId:scope.empresaId,sedeId:scope.sedeId,corte:"2026-12-01T00:00:00.000Z"};
function evidencia(){
 const registros=[["v1","Venta","PAGADO_DECLARADO","1250050"],["v2","Venta","PENDIENTE","350025"],["g1","Gasto","PAGADO_DECLARADO","450010"],["g2","Gasto","PENDIENTE","120005"]].map(([id,origen,estadoPago,montoCentavos])=>({...scope,id,origen,estadoPago,montoCentavos,referenciaOrigen:origen==="Venta"?{tipo:"restaurante",id}:null}));
 return {completo:true,scope,fuentes:{...scope,completo:true,registros},inventarioScope,inventario:{...inventarioScope,completo:true,registros:[{...inventarioScope,id:"i1",anulado:false,cantidad:3,costo:1250.25,estado:"disponible"},{...inventarioScope,id:"i2",anulado:false,cantidad:2,costo:500.10,estado:"agotado"}]},rentabilidad:{...scope,completo:true,registros:[{...scope,id:"v1",estado:"pagada",precioUnitario:12500.50,total:12500.50,cantidad:1,costoUnitario:8000,costoTotal:8000,utilidadBruta:4400,margenBruto:0}]}};
}
const control=(r,id)=>r.controles.find(c=>c.control===id);
test("representative business report preserves exact amounts and identifies inventory and profit inconsistencies",async()=>{
 const r=await ejecutarAuditoriaFinanciera({incluirMulticuenta:true},async()=>evidencia());
 assert.deepEqual(control(r,"AF-C009").evidencia.totalesCentavos,{"Venta:PAGADO_DECLARADO":"1250050","Venta:PENDIENTE":"350025","Gasto:PAGADO_DECLARADO":"450010","Gasto:PENDIENTE":"120005"});
 assert.equal(control(r,"AF-C014").evidencia.valorHipoteticoCentavos,"475095");
 assert.equal(control(r,"AF-C013").estado,"HALLAZGO");
 assert.equal(control(r,"AF-C016").estado,"HALLAZGO");
 assert.ok(control(r,"AF-C016").evidencia.hallazgos.some(h=>h.codigo==="UTILIDAD_INCONSISTENTE"&&h.diferenciaCentavos==="-10050"));
 assert.equal(control(r,"AF-C009").estado,"NO_EVALUABLE");
 assert.equal(r.controles.length,20);
 assert.notEqual(r.estado,"CONTROLES_SATISFACTORIOS");
});
test("foreign tenant row invalidates operational totals instead of leaking its amount",async()=>{
 const e=evidencia();e.fuentes.registros[0].empresaId="d".repeat(24);
 const r=await ejecutarAuditoriaFinanciera({incluirMulticuenta:true},async()=>e);
 const c=control(r,"AF-C009");assert.equal(c.estado,"ERROR");assert.equal(c.evidencia.totalesCentavos,undefined);assert.equal(r.estado,"ERROR");
});
