"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {crearCicloAuditoria}=require("../../core/finanzas/auditoriaAutomatica.service");
const cuenta=id=>({_id:id,empresaId:"e"+id,sedeId:"s"+id,moneda:"COP"});
function modelo(paginas,filtros=[]){
 return {find(f){filtros.push(f);return {select(){return this},sort(){return this},limit(){return this},maxTimeMS(){return this},lean(){return this},async exec(){const p=paginas.shift();if(p instanceof Error)throw p;return p||[];}}}};
}
test("ciclo recorre paginas con alcance por cuenta y ventana de 24 horas",async()=>{
 const filtros=[],args=[],hasta=new Date("2026-12-04T12:00:00Z");
 const ciclo=crearCicloAuditoria({CuentaTesoreria:modelo([[cuenta("1")],[cuenta("2")],[]],filtros),maxCuentas:1,ahora:()=>hasta,ejecutar:async a=>{args.push(a);return {controles:[]}}});
 assert.equal((await ciclo()).continuacion,true);await ciclo();assert.equal((await ciclo()).continuacion,false);
 assert.equal(filtros[1]._id.$gt,"1");assert.equal(filtros[0].estado,"activa");assert.equal(args[1].scope.empresaId,"e2");assert.equal(+args[0].hasta-+args[0].desde,86400000);
});
test("ciclo rechaza ejecucion simultanea local",async()=>{
 let liberar;const espera=new Promise(r=>liberar=r);
 const ciclo=crearCicloAuditoria({CuentaTesoreria:modelo([[cuenta("1")]]),ejecutar:async()=>{await espera;return {controles:[]}}});
 const primera=ciclo();assert.equal((await ciclo()).estado,"OCUPADO");liberar();assert.equal((await primera).estado,"COMPLETADO");
});
test("error de una cuenta no impide auditar las siguientes",async()=>{
 const ciclo=crearCicloAuditoria({CuentaTesoreria:modelo([[cuenta("1"),cuenta("2")]]),ejecutar:async a=>{if(a.scope.cuentaId==="1")throw Error("fallo");return {controles:[]}}});
 const r=await ciclo();assert.equal(r.informes[0].estado,"ERROR");assert.ok(r.informes[1].informe);
});
test("error de consulta libera bloqueo para siguiente ciclo",async()=>{
 const ciclo=crearCicloAuditoria({CuentaTesoreria:modelo([Error("fallo"),[]])});
 await assert.rejects(ciclo());assert.equal((await ciclo()).estado,"COMPLETADO");
});
test("ciclo genera alertas y suprime repeticion local",async()=>{
 const ciclo=crearCicloAuditoria({CuentaTesoreria:modelo([[cuenta("1")],[cuenta("1")]]),ejecutar:async a=>({scope:a.scope,controles:[{control:"AF-C003",estado:"HALLAZGO",codigo:"DUPLICADO"}]})});
 assert.equal((await ciclo()).alertas.length,1);assert.equal((await ciclo()).alertas.length,0);
});
