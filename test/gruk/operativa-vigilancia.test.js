"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{EventEmitter}=require("node:events");
const {FUENTES,crearObservadorOperativo}=require("../../core/operaciones/auditoriaOperativaObservador.service");
const {mensajeOperativo}=require("../../core/operaciones/auditoriaOperativaMensaje.service");
const {RULES}=require("../../core/operaciones/auditoriaOperativaDiagnostico.service");
const {construirAlertas}=require("../../core/operaciones/auditoriaOperativaOutbox.service");
const {crearVigilanciaOperativa}=require("../../core/operaciones/auditoriaOperativaVigilancia.service");
const empresaId="a".repeat(24),sedeId="b".repeat(24);
test("operational observer subscribes once per collection and discards unscoped changes",async()=>{
 const streams=[],hints=[];let errors=0;
 const modelos=Object.fromEntries(FUENTES.map(n=>[n,{watch(p,o){assert.equal(o.fullDocument,"updateLookup");const s=new EventEmitter();s.close=async()=>{};streams.push(s);return s;}}]));
 const o=crearObservadorOperativo({modelos,avisar:e=>hints.push(e),onError:()=>errors++});
 o.iniciar();o.iniciar();assert.equal(o.activas(),6);assert.equal(streams.length,6);
 for(const s of streams){s.emit("change",{fullDocument:{empresaId,sedeId,nombre:"private"}});s.emit("change",{fullDocument:{empresaId,sedeId:null}});}
 assert.equal(hints.length,6);assert.deepEqual(hints[0].payload,{empresaId,sedeId});
 streams[0].emit("error",Error("disconnect"));assert.equal(errors,1);o.iniciar();assert.equal(streams.length,7);
 await o.cerrar();assert.equal(o.activas(),0);o.iniciar();assert.equal(streams.length,7);
});
test("operational proactive messages use closed diagnostic rules and make no causal claim",()=>{
 for(const r of RULES){const m=mensajeOperativo({control:r.id,prioridad:"REVISION_PRIORITARIA"});assert.ok(m.recomendacion.startsWith(r.accion+" Plan de solución: "));assert.ok(m.recomendacion.length>r.accion.length+20);assert.match(m.mensaje,/Impacto posible:/);assert.ok(m.verificacion.length>10);assert.deepEqual(m.referencias,[r.principal]);assert.match(m.alcance,/NO_CAUSA/);}
 assert.throws(()=>mensajeOperativo({control:"AO-C999",prioridad:"REVISION"}),/ALERTA_INVALIDA/);
});
function report(hasta){
 const controles=Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0"),estado:"NO_EVALUABLE"}));
 Object.assign(controles[32],{estado:"OBSERVACION",codigo:"HIPOTESIS_REQUIERE_VERIFICACION",evidencia:{prioridad:"REVISION"}});
 Object.assign(controles[57],{estado:"OBSERVACION",evidencia:{hallazgos:[{control:"AO-C033",prioridad:"REVISION"}]}});
 return {scope:{empresaId,sedeId,hasta},controles};
}
test("operational event and daily closure share stable deduplication bucket",()=>{
 const bucket=new Date("2026-12-07T05:00:00.000Z");
 const a=construirAlertas(report("2026-12-06T15:00:00.000Z"),{bucket});
 const b=construirAlertas(report(bucket.toISOString()));
 assert.equal(a[0].clave,b[0].clave);
 assert.throws(()=>construirAlertas(report(bucket.toISOString()),{bucket:new Date("2026-12-06T05:00:00.000Z")}),/BUCKET_INVALIDO/);
});
test("operational vigilance coalesces hints and retries unavailable company leases",async()=>{
 let attempts=0,reads=0,writes=0;
 const v=crearVigilanciaOperativa({Outbox:{updateOne:async()=>{writes++;}},indicesValidos:async()=>true,clock:()=>new Date("2026-12-06T15:00:00Z"),coordinar:async(id,fn)=>{assert.equal(id,empresaId);if(++attempts===1)return {estado:"OCUPADO"};return {estado:"COMPLETADO",resultado:await fn({protegido:fn=>fn({inTransaction:()=>true})})};},auditar:async({auth,hasta})=>{reads++;assert.equal(auth.sedeId,sedeId);return report(hasta.toISOString());}});
 const e={eventName:"OPERATIVA_PEDIDO_CONFIRMADO",payload:{empresaId,sedeId}};
 assert.equal(v.avisar(e),true);assert.equal(v.avisar(e),true);assert.equal(v.avisar({eventName:e.eventName,payload:{empresaId}}),false);
 await v.revisar();assert.equal(reads,0);await v.revisar();assert.equal(reads,1);assert.equal(writes,1);await v.revisar();assert.equal(reads,1);
});
