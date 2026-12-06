"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {resultadoAcreditado,registrarMejoras}=require("../../core/operaciones/auditoriaOperativaMejoras.service");
const {mensajeOperativo}=require("../../core/operaciones/auditoriaOperativaMensaje.service");
const evidencia={antes:1500,despues:600,delta:-900,unidad:"PUNTOS_BASE",intervencionId:"a".repeat(24),referencias:["b".repeat(64),"c".repeat(64)],resultado:"MEJORA_OBSERVADA",alcance:"ASOCIACION_TEMPORAL_NO_EFECTO_CAUSAL",ajusteAutomatico:false};
const control={control:"AO-C048",estado:"MEDIDO",codigo:"CAMBIO_OBSERVADO",evidencia};
test("operational improvement explains measured before and after and avoids causal attribution",()=>{
 const mejora=resultadoAcreditado(control);assert.ok(mejora);
 const m=mensajeOperativo({control:"AO-C034",prioridad:"REVISION",tipo:"MEJORA_OBSERVADA",mejora});
 assert.match(m.mensaje,/15.00 % a 6.00 %/);assert.match(m.mensaje,/60.00 %/);assert.match(m.mensaje,/No demuestra causalidad/);
 assert.match(m.recomendacion,/Mantener/);
 assert.throws(()=>mensajeOperativo({control:"AO-C036",prioridad:"REVISION",tipo:"MEJORA_OBSERVADA",mejora}),/MEJORA_NO_ACREDITADA/);
});
test("operational improvement rejects fabricated or contradictory quantitative evidence",()=>{
 for(const patch of [{delta:1},{despues:1600},{antes:0},{referencias:[]},{ajusteAutomatico:true},{unidad:"MILISEGUNDOS"}])assert.equal(resultadoAcreditado({...control,evidencia:{...evidencia,...patch}}),null);
});
test("operational improvement outbox uses stable tenant-scoped idempotency keys",async()=>{
 const controles=Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0")}));controles[47]=control;
 const report={scope:{empresaId:"d".repeat(24),sedeId:"e".repeat(24),corte:"2026-12-06T15:00:00.000Z"},controles};
 const keys=new Set(),session={inTransaction:()=>true};
 const Outbox={updateOne:async(f,u,o)=>{assert.equal(o.session,session);assert.equal(u.$setOnInsert.tipo,"MEJORA_OBSERVADA");assert.equal(f.empresaId,report.scope.empresaId);const newKey=!keys.has(f.clave);keys.add(f.clave);return {upsertedCount:Number(newKey)};}};
 assert.equal(await registrarMejoras(report,Outbox,{session}),1);
 assert.equal(await registrarMejoras(report,Outbox,{session}),0);
 report.scope.empresaId="f".repeat(24);
 assert.equal(await registrarMejoras(report,Outbox,{session}),1);
 await assert.rejects(()=>registrarMejoras(report,Outbox),/TRANSACCION_REQUERIDA/);
});
test("operational diagnostic explains problem and concrete corrective plan",()=>{
 const m=mensajeOperativo({control:"AO-C034",prioridad:"REVISION",medicion:{registros:120,observados:18}});
 assert.match(m.mensaje,/18 de 120/);assert.match(m.mensaje,/Impacto posible/);assert.match(m.recomendacion,/Plan de solución/);assert.match(m.verificacion,/periodos equivalentes/);
});
