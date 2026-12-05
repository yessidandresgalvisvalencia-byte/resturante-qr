"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
const catalogo=Array.from({length:20},(_,i)=>"AF-C"+String(i+1).padStart(3,"0"));
test("all twenty financial controls are reported without fabricated assurance when evidence is unavailable",async()=>{
 const r=await ejecutarAuditoriaFinanciera({incluirMulticuenta:true},async()=>({completo:false,codigo:"LIMITE_EXCEDIDO"}));
 assert.deepEqual(r.controles.map(c=>c.control),catalogo);
 assert.equal(r.estado,"INCOMPLETA");
 assert.equal(r.resumen.SATISFACTORIO,0);
 assert.equal(r.resumen.NO_EVALUABLE,20);
 assert.equal(r.scope,null);
});
test("integrated report detects duplicated sale origin but never certifies independent financial evidence",async()=>{
 const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"p",moneda:"COP"};
 const registros=["1","2"].map(id=>({...scope,id,origen:"Venta",estadoPago:"PAGADO_DECLARADO",montoCentavos:"10001",referenciaOrigen:{tipo:"restaurante",id:"pedido"}}));
 const r=await ejecutarAuditoriaFinanciera({incluirMulticuenta:true},async()=>({completo:true,scope,fuentes:{registros}}));
 assert.deepEqual(r.controles.map(c=>c.control),catalogo);
 assert.equal(r.controles.find(c=>c.control==="AF-C003").estado,"HALLAZGO");
 for(const id of ["AF-C001","AF-C002","AF-C004","AF-C005"])assert.equal(r.controles.find(c=>c.control===id).estado,"NO_EVALUABLE");
 assert.notEqual(r.estado,"CONTROLES_SATISFACTORIOS");
 assert.equal(Object.values(r.resumen).reduce((a,b)=>a+b,0),20);
});
