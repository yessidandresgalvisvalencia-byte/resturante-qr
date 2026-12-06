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
const {prepararHistorico}=require("../../core/operaciones/auditoriaOperativaHistorico.service");
const {evaluarIntervencion}=require("../../core/operaciones/auditoriaOperativaAprendizaje.service");
function fixture(empresaId="d".repeat(24)){
 const sedeId="e".repeat(24),scope={empresaId,sedeId},id="a".repeat(24);
 const report=(desde,hasta,corte,observados)=>({scope:{...scope,desde,hasta,corte},completo:true,controles:Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0"),version:"1.0.0",estado:"NO_EVALUABLE",evidencia:{}})).map(x=>x.control==="AO-C004"?{...x,estado:"OBSERVACION",evidencia:{registros:100,observados,tasaPuntosBase:observados*100,alcance:"MOVIMIENTOS_REGISTRADOS_NO_CAUSALIDAD_NI_COSTO"}}:x)});
 const base=prepararHistorico(report("2026-12-01T05:00:00.000Z","2026-12-02T05:00:00.000Z","2026-12-02T06:00:00.000Z",15));
 const actual=report("2026-12-03T05:00:00.000Z","2026-12-04T05:00:00.000Z","2026-12-04T06:00:00.000Z",6);
 const post=prepararHistorico(actual);
 const intervencion={id,...scope,area:"DESPERDICIO",fecha:"2026-12-02T12:00:00.000Z",estado:"IMPLEMENTADA"};
 actual.controles[47]=evaluarIntervencion({antes:base,despues:post,intervencion}).find(x=>x.control==="AO-C048");
 assert.ok(resultadoAcreditado(actual.controles[47]));
 const db={},session={inTransaction:()=>true},keys=new Set();
 const state={base,post,intervencion:{...intervencion,_id:id,fecha:new Date(intervencion.fecha),baseHash:base.hash,periodoMs:86400000},writes:0};
 const query=value=>({session(s){assert.equal(s,session);return this;},lean:async()=>value});
 const Historico={db,findOne(f){assert.equal(f.empresaId,empresaId);assert.equal(f.sedeId,sedeId);assert.equal(f.version,1);return query([state.base,state.post].find(x=>x?.hash===f.hash)||null);}};
 const Intervencion={db,findOne(f){assert.equal(f.empresaId,empresaId);assert.equal(f.sedeId,sedeId);assert.equal(f._id,id);return query(state.intervencion);}};
 const Outbox={db,updateOne:async(f,u,o)=>{assert.equal(o.session,session);assert.equal(u.$setOnInsert.tipo,"MEJORA_OBSERVADA");assert.equal(f.empresaId,empresaId);state.writes++;const newKey=!keys.has(f.clave);keys.add(f.clave);return {upsertedCount:Number(newKey)};}};
 return {actual,Outbox,options:{session,Historico,Intervencion},state,keys};
}
test("operational improvement outbox uses persisted before after and intervention with stable tenant scoped idempotency",async()=>{
 const f=fixture(),g=fixture("f".repeat(24));
 assert.equal(await registrarMejoras(f.actual,f.Outbox,f.options),1);
 assert.equal(await registrarMejoras(f.actual,f.Outbox,f.options),0);
 assert.equal(await registrarMejoras(g.actual,g.Outbox,g.options),1);
 assert.notEqual([...f.keys][0],[...g.keys][0]);
 await assert.rejects(()=>registrarMejoras(f.actual,f.Outbox),/TRANSACCION_REQUERIDA/);
});
test("operational improvements suppress missing or modified history, foreign intervention and falsified metrics",async()=>{
 for(const corrupt of [
  f=>{f.state.base=null;},f=>{f.state.post=null;},f=>{f.state.intervencion=null;},
  f=>{f.state.base={...f.state.base,payload:f.state.base.payload+" "};},
  f=>{f.state.intervencion.empresaId="b".repeat(24);},
  f=>{f.state.intervencion.baseHash="0".repeat(64);},
  f=>{f.actual.controles[47].evidencia.despues=500;f.actual.controles[47].evidencia.delta=-1000;},
  f=>{f.actual.completo=false;},f=>{f.options.Historico.db={};}
 ]){
  const f=fixture();corrupt(f);assert.equal(await registrarMejoras(f.actual,f.Outbox,f.options),0);assert.equal(f.state.writes,0);
 }
});
test("operational diagnostic explains problem and concrete corrective plan",()=>{
 const m=mensajeOperativo({control:"AO-C034",prioridad:"REVISION",medicion:{registros:120,observados:18}});
 assert.match(m.mensaje,/18 de 120/);assert.match(m.mensaje,/Impacto posible/);assert.match(m.recomendacion,/Plan de solución/);assert.match(m.verificacion,/periodos equivalentes/);
});
