"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {validarComponentesPago}=require("../../core/finanzas/pagoMixto.validacion");
const componentes=[{metodo:"efectivo",monto:"30000"},{metodo:"nequi",monto:"20000"},{metodo:"transferencia",monto:"50000",cuentaId:"a".repeat(24)}];
test("mixed receipt has exact total and preserves component account",()=>{
 const r=validarComponentesPago("100000",componentes);
 assert.deepEqual(r.map(x=>x.monto),[30000,20000,50000]);
 assert.equal(r[2].cuentaId,"a".repeat(24));
});
test("mixed receipt rejects mismatches and invalid components",()=>{
 for(const [total,items] of [["99999",componentes],["100001",componentes],["100000",[{metodo:"efectivo",monto:"-1"},{metodo:"nequi",monto:"100001"}]],["1",[{metodo:"efectivo",monto:"0.005"},{metodo:"nequi",monto:"0.995"}]],["100000",[{...componentes[0],cuentaId:"invalid"},...componentes.slice(1)]]]){
 assert.throws(()=>validarComponentesPago(total,items),{statusCode:400});
 }
});
test("fractional cents are added exactly",()=>{
 assert.deepEqual(validarComponentesPago("0.30",[{metodo:"efectivo",monto:"0.10"},{metodo:"nequi",monto:"0.20"}]).map(x=>x.monto),[0.1,0.2]);
});
