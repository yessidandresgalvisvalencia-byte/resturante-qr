"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
const {auditarObligaciones}=require("../../core/finanzas/auditoriaObligaciones.service");
const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"p",moneda:"COP"};
const s={empresaId:scope.empresaId,sedeId:scope.sedeId,moneda:"COP",corte:"2026-12-04T12:00:00Z"};
const row=(origenTipo,origenId,montoPendiente,fechaVencimiento,estadoPago)=>({...s,origenTipo,origenId,montoPendiente,fechaVencimiento,estadoPago,cuantificable:true});
async function run(extra=[]){
 const obligaciones={...s,completo:true,registros:[row("COMPRA","1",120000.01,"2026-12-03T00:00:00Z","parcial"),row("GASTO","2",80000,"2026-12-08T00:00:00Z","pendiente"),row("RECURRENTE","3",50000,"2026-12-09T00:00:00Z","PROYECTADO"),...extra]};
 const calculo=auditarObligaciones({scope:s,snapshot:obligaciones});
 return ejecutarAuditoriaFinanciera({incluirMulticuenta:true},async()=>({scope,completo:true,fuentes:{...scope,completo:true,registros:[]},obligacionesScope:s,obligaciones,obligacionesLiquidez:{...s,completo:true,...calculo.evidencia},tesoreria:{...s,completo:true,saldoCentavos:"15000000"}}));
}
test("integrated declared obligations and liquidity gap retain exact cents",async()=>{
 const r=await run(),a=r.controles.find(c=>c.control==="AF-C011"),b=r.controles.find(c=>c.control==="AF-C012");
 assert.equal(a.estado,"HALLAZGO");assert.equal(a.evidencia.exigible7DiasCentavos,"20000001");assert.equal(a.evidencia.proyectado7DiasCentavos,"5000000");
 assert.equal(b.estado,"HALLAZGO");assert.equal(b.evidencia.brechaCentavos,"-5000001");assert.equal(b.evidencia.escenarioProyectadoCentavos,"-10000001");
});
test("unknown payment status prevents integrated liquidity assurance",async()=>{
 const r=await run([row("GASTO","4",200,"2026-12-05T00:00:00Z","desconocido")]);
 assert.equal(r.controles.find(c=>c.control==="AF-C012").codigo,"OBLIGACIONES_INCOMPLETAS");
});
