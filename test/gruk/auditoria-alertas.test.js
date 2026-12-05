"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {generarAlertasAuditoria,crearFiltroAlertas}=require("../../core/finanzas/auditoriaAlertas.service");
const informe=(empresaId="e1",sedeId="s1",cuentaId="c1",estado="HALLAZGO")=>({scope:{empresaId,sedeId,cuentaId,periodo:"p1"},controles:[{control:"AF-C003",estado,codigo:"DUPLICADO"}]});
test("alerta distingue hallazgo, error y evidencia pendiente",()=>{
 for(const [estado,tipo] of [["HALLAZGO","HALLAZGO_FINANCIERO"],["ERROR","ERROR_TECNICO"],["NO_EVALUABLE","EVIDENCIA_PENDIENTE"]])assert.equal(generarAlertasAuditoria(informe("e1","s1","c1",estado))[0].tipo,tipo);
});
test("control satisfactorio no genera alerta",()=>assert.deepEqual(generarAlertasAuditoria(informe("e1","s1","c1","SATISFACTORIO")),[]));
test("informe sin alcance no genera alerta",()=>assert.deepEqual(generarAlertasAuditoria({controles:[]}),[]));
test("claves estables y separadas por empresa sede y cuenta",()=>{
 const clave=(...args)=>generarAlertasAuditoria(informe(...args))[0].clave;
 assert.equal(clave(),clave());
 assert.equal(new Set([clave(),clave("e2"),clave("e1","s2"),clave("e1","s1","c2")]).size,4);
});
test("supresion local expira exactamente al TTL",()=>{
 let t=0;const filtro=crearFiltroAlertas({ttlMs:100,ahora:()=>t});const a=generarAlertasAuditoria(informe());
 assert.equal(filtro(a).length,1);t=99;assert.equal(filtro(a).length,0);t=100;assert.equal(filtro(a).length,1);
});
test("supresion no mezcla empresas",()=>{
 const filtro=crearFiltroAlertas();assert.equal(filtro([...generarAlertasAuditoria(informe()),...generarAlertasAuditoria(informe("e2"))]).length,2);
});
test("cache limitada y configuracion invalida rechazada",()=>{
 const filtro=crearFiltroAlertas({max:1});const a=generarAlertasAuditoria(informe());filtro(a);filtro(generarAlertasAuditoria(informe("e2")));assert.equal(filtro(a).length,1);assert.throws(()=>crearFiltroAlertas({max:0}));
});
