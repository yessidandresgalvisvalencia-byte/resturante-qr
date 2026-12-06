"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {decidirSeguimiento,registrarSeguimiento}=require("../../core/operaciones/auditoriaOperativaSeguimiento.service");
const {mensajeOperativo}=require("../../core/operaciones/auditoriaOperativaMensaje.service");
const day=86400000,t=new Date("2026-12-01T12:00:00Z"),at=n=>new Date(+t+n);
const obs=(prioridad="REVISION")=>({control:"AO-C033",estado:"OBSERVACION",codigo:"HIPOTESIS_REQUIERE_VERIFICACION",evidencia:{prioridad}});
const clear={control:"AO-C033",estado:"MEDIDO",codigo:"SIN_DISPARADOR_REGISTRADO"};
const evidence={estado:"MEDIDO",codigo:"SIN_CONDICION_REGISTRADA",evidencia:{registros:5,observados:0}};
test("operational lifecycle opens once and reminds after a day",()=>{
 const a=decidirSeguimiento(null,obs(),t);
 assert.equal(a.tipo,"NUEVO");assert.equal(a.episodio,1);
 const b=decidirSeguimiento(a,obs(),at(60000));assert.equal(b.tipo,null);
 assert.equal(decidirSeguimiento(b,obs(),at(day)).tipo,"PERSISTENTE");
 assert.equal(decidirSeguimiento(b,obs(),t),null);
});
test("operational lifecycle escalates only on stronger observed priority",()=>{
 const a=decidirSeguimiento(null,obs(),t);
 const b=decidirSeguimiento(a,obs("REVISION_PRIORITARIA"),at(1000));assert.equal(b.tipo,"ESCALADO");assert.equal(b.episodio,1);
});
test("operational lifecycle refuses missing evidence as resolution",()=>{
 const a=decidirSeguimiento(null,obs(),t);
 assert.equal(decidirSeguimiento(a,{...clear,estado:"NO_EVALUABLE"},at(day),evidence),null);
 assert.equal(decidirSeguimiento(a,clear,at(day)),null);
 assert.equal(decidirSeguimiento(a,clear,at(day),{...evidence,evidencia:{registros:0,observados:0}},{completo:true}),null);
 assert.equal(decidirSeguimiento(a,clear,at(day),evidence),null);
 assert.equal(decidirSeguimiento(a,clear,at(day),evidence,{completo:false}),null);
 const b=decidirSeguimiento(a,clear,at(day),evidence,{completo:true});assert.equal(b.tipo,"RESUELTO_OBSERVADO");
 assert.equal(decidirSeguimiento(b,obs(),at(day+1000)).tipo,"REINCIDENTE");
 assert.equal(decidirSeguimiento(b,obs(),at(day+1000)).episodio,2);
});
test("operational lifecycle messages distinguish observed resolution from verified correction",()=>{
 const m=mensajeOperativo({control:"AO-C033",prioridad:"REVISION",tipo:"RESUELTO_OBSERVADO"});
 assert.match(m.alcance,/NO_CERTIFICACION/);assert.match(m.mensaje,/no certifica/);
 assert.match(mensajeOperativo({control:"AO-C033",prioridad:"REVISION",tipo:"PERSISTENTE"}).mensaje,/sigue observando/);
});
test("operational lifecycle refuses unprotected persistence",async()=>{
 await assert.rejects(()=>registrarSeguimiento({},{}),/TRANSACCION_REQUERIDA/);
});
