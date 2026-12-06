"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {auditoriaFinanciera}=require("../../intelligence/brain/cerebro.controller");
const auth={empresaId:"a".repeat(24),sedeId:"b".repeat(24),rol:"ADMIN_SEDE"};
const query={cuentaId:"c".repeat(24),desde:"2026-11-01T00:00:00Z",hasta:"2026-11-02T00:00:00Z"};
async function llamar(auth,query){
 const r={code:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};
 await auditoriaFinanciera({auth,query},r);
 assert.equal(r.headers["Cache-Control"],"no-store");
 return r;
}
test("financial audit rejects tenant overrides and malformed query parameters before database access",async()=>{
 for(const extra of [{empresaId:"d".repeat(24)},{sedeId:"d".repeat(24)},{moneda:"USD"},{cuentaId:{$ne:null}},{cuentaId:[query.cuentaId]},{intencion:"EJECUTAR_PAGO"},{intencion:["RIESGOS"]},{desde:{$gt:"2026-01-01"}},{limite:100000}]){
 const r=await llamar(auth,{...query,...extra});assert.equal(r.code,400);assert.equal(r.body.error,"PARAMETROS_INVALIDOS");
 }
});
test("financial audit rejects absent authenticated branch and invalid calendar ranges",async()=>{
 for(const a of [undefined,{}, {empresaId:auth.empresaId},{sedeId:auth.sedeId}]){
 const r=await llamar(a,query);assert.equal(r.code,403);
 }
 for(const extra of [{desde:"2026-02-30T00:00:00Z"},{hasta:query.desde},{hasta:"2026-12-31T00:00:00Z"}]){
 const r=await llamar(auth,{...query,...extra});assert.equal(r.code,400);assert.equal(r.body.error,"PERIODO_INVALIDO");
 }
});

test("financial audit controller denies unauthorized roles even with valid tenant scope",async()=>{
 for(const rol of [undefined,null,"EMPLEADO","ADMIN","dueño","SUPERADMIN",["ADMIN_SEDE"]]){
 const r=await llamar({...auth,rol},query);
 assert.equal(r.code,403);assert.deepEqual(r.body,{ok:false,error:"ROL_AUDITORIA_NO_AUTORIZADO"});
 }
});
