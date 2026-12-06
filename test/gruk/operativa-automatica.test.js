"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {periodoCerrado,crearCicloOperativo}=require("../../core/operaciones/auditoriaOperativaAutomatica.service");
const clock=()=>new Date("2026-12-06T13:00:00Z");
const empresaId="a".repeat(24),sedeId="b".repeat(24);
function query(value){return {select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},lean:async()=>value};}
function deps(overrides={}){
 const rows=[{_id:sedeId,empresaId}];
 const Sede={find:()=>query(rows)},Empresa={exists:()=>({maxTimeMS:async()=>true})},Historico={exists:()=>({maxTimeMS:async()=>false})};
 return {Sede,Empresa,Historico,clock,auditar:async({auth,desde,hasta})=>({completo:true,scope:{empresaId:auth.empresaId,sedeId:auth.sedeId,desde:desde.toISOString(),hasta:hasta.toISOString()},controles:[]}),persistir:async()=>({estado:"GUARDADO"}),...overrides};
}
test("automatic operational periods use Colombia midnight",()=>{const p=periodoCerrado(clock());assert.equal(p.hasta.toISOString(),"2026-12-06T05:00:00.000Z");assert.equal(p.desde.toISOString(),"2026-12-05T05:00:00.000Z");assert.equal(periodoCerrado(new Date("2026-12-06T04:59:59Z")).hasta.toISOString(),"2026-12-05T05:00:00.000Z");});
test("automatic operational cycle persists only matching complete reports",async()=>{const c=crearCicloOperativo(deps());assert.equal((await c()).guardadas,1);const bad=crearCicloOperativo(deps({auditar:async()=>({completo:true,scope:{empresaId:"c".repeat(24)},controles:[]}),persistir:async()=>{throw Error("must not persist");}}));assert.equal((await bad()).incompletas,1);});
test("automatic operational cycle skips closed periods and inactive companies",async()=>{const c=crearCicloOperativo(deps({Historico:{exists:()=>({maxTimeMS:async()=>true})},auditar:async()=>{throw Error("must not audit");}}));assert.equal((await c()).repetidas,1);const d=crearCicloOperativo(deps({Empresa:{exists:()=>({maxTimeMS:async()=>false})}}));assert.equal((await d()).omitidas,1);});
test("automatic operational cycle prevents overlapping local runs",async()=>{let release;const gate=new Promise(r=>{release=r;});const d=deps();const c=crearCicloOperativo({...d,auditar:async args=>{await gate;return d.auditar(args);}});const first=c();assert.equal((await c()).estado,"OCUPADO");release();assert.equal((await first).guardadas,1);});
test("automatic operational cycle treats duplicate persistence as replay",async()=>{const c=crearCicloOperativo(deps({persistir:async()=>({estado:"PERIODO_YA_CERRADO"})}));assert.equal((await c()).repetidas,1);});
test("automatic operational cycle rejects error controls and continues after failure",async()=>{const d=deps();const c=crearCicloOperativo({...d,auditar:async args=>({...await d.auditar(args),controles:[{estado:"ERROR"}]})});assert.equal((await c()).incompletas,1);let attempts=0;const r=crearCicloOperativo({...d,persistir:async()=>{if(++attempts===1)throw Error("db");return {estado:"GUARDADO"};}});assert.equal((await r()).errores,1);assert.equal((await r()).guardadas,1);});
