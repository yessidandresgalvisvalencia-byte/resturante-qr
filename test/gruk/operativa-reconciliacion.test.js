"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {crearReconciliacionOperativa}=require("../../core/operaciones/auditoriaOperativaReconciliacion.service");
const empresaId="a".repeat(24),sedeId="b".repeat(24),scope={empresaId,sedeId};
const query=value=>({select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},session(){return this;},lean:async()=>value,then(resolve,reject){return Promise.resolve(value).then(resolve,reject);}});
function fixture(){
 let now=new Date("2026-12-06T14:00:00.000Z"),checkpoint=null,reads=0,writes=0,alerts=0,valid=true,active=true,complete=true,lease=true,fail=false;
 const deps={
 Sede:{find:()=>query([{_id:sedeId,empresaId}]),exists:f=>{assert.deepEqual(f,{_id:sedeId,empresaId});return query(true);}},
 Empresa:{exists:()=>query(active)},
 Checkpoint:{findOne:f=>{assert.deepEqual(f,scope);return query(checkpoint);},updateOne:async(f,u,o)=>{assert.deepEqual(f,scope);assert.ok(o.session.inTransaction());checkpoint=u.$set;writes++;}},
 indicesValidos:async()=>valid,clock:()=>now,
 coordinar:async(id,fn)=>{assert.equal(id,empresaId);if(!lease)return {estado:"OCUPADO"};return {estado:"COMPLETADO",resultado:await fn({protegido:async fn=>{if(fail)throw Error("FENCE_OBSOLETO");return fn({inTransaction:()=>true});}})};},
 seguir:async(report,o)=>{assert.ok(o.session.inTransaction());assert.equal(report.scope.empresaId,empresaId);alerts++;},
 auditar:async({auth,desde,hasta})=>{reads++;assert.equal(auth.sedeId,sedeId);assert.equal(+hasta-+desde,86400000);return {completo:complete,scope:{...scope,desde:desde.toISOString(),hasta:hasta.toISOString()},controles:Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0"),estado:"MEDIDO"}))};}
 };
 return {deps,stats:()=>({reads,writes,alerts,checkpoint}),advance:ms=>{now=new Date(+now+ms);},set:(key,v)=>{if(key==="valid")valid=v;if(key==="active")active=v;if(key==="complete")complete=v;if(key==="lease")lease=v;if(key==="fail")fail=v;}};
}
test("operational reconciliation detects missed events independently and preserves checkpoint across scheduler restart",async()=>{
 const f=fixture();let run=crearReconciliacionOperativa(f.deps);assert.equal((await run()).revisadas,1);
 run=crearReconciliacionOperativa(f.deps);assert.equal((await run()).omitidas,1);assert.equal(f.stats().reads,1);
 f.advance(300000);assert.equal((await run()).revisadas,1);assert.equal(f.stats().writes,2);assert.equal(f.stats().alerts,2);
});
test("operational reconciliation does not advance checkpoint when lease, report or fencing is unavailable",async()=>{
 const f=fixture(),run=crearReconciliacionOperativa(f.deps);
 f.set("lease",false);assert.equal((await run()).pendientes,1);
 f.set("lease",true);f.set("complete",false);assert.equal((await run()).pendientes,1);
 f.set("complete",true);f.set("fail",true);assert.equal((await run()).errores,1);assert.equal(f.stats().writes,0);assert.equal(f.stats().alerts,0);
 f.set("fail",false);assert.equal((await run()).revisadas,1);
});
test("operational reconciliation fails closed on missing indexes and inactive companies",async()=>{
 const f=fixture(),run=crearReconciliacionOperativa(f.deps);f.set("valid",false);assert.equal((await run()).estado,"INDICES_NO_DISPONIBLES");
 f.set("valid",true);f.set("active",false);assert.equal((await run()).omitidas,1);assert.equal(f.stats().reads,0);
});
