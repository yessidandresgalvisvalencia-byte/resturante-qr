"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {leerEvidenciaFinanciera}=require("../../core/finanzas/auditoriaLectura.service");
const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP"};
const args={scope,desde:new Date("2026-12-01T00:00:00Z"),hasta:new Date("2026-12-02T00:00:00Z"),limite:2};
function fixture(rows=[[],[],[]],failure=false){
 const calls=[],state={ended:0,options:null};
 const session={async withTransaction(fn,options){state.options=options;await fn();},async endSession(){state.ended++;}};
 const connection={async startSession(){return session;}};
 function model(i){return {db:connection,find(filter){const c={filter};calls.push(c);const q={select(v){c.select=v;return q;},sort(){return q;},limit(v){c.limit=v;return q;},maxTimeMS(v){c.timeout=v;return q;},session(v){assert.equal(v,session);return q;},lean(){return q;},async exec(){if(failure)throw Error("private");return rows[i];}};return q;}};}
 const CuentaTesoreria={db:connection,findOne(filter){state.accountFilter=filter;const q={select(){return q;},maxTimeMS(){return q;},session(){return q;},lean(){return q;},async exec(){return state.noAccount?null:{_id:scope.cuentaId};}};return q;}};
 return {deps:{connection,CuentaTesoreria,Venta:model(0),Gasto:model(1),MovimientoCaja:model(2)},calls,state};
}
test("reader scopes every query and shares snapshot session",async()=>{const f=fixture();const r=await leerEvidenciaFinanciera(args,f.deps);assert.equal(r.completo,true);assert.equal(f.calls.length,3);for(const c of f.calls){assert.equal(c.filter.empresaId,scope.empresaId);assert.equal(c.filter.sedeId,scope.sedeId);assert.equal(c.limit,3);assert.equal(c.timeout,5000);}assert.equal(f.calls[2].filter.cuentaTesoreriaId,scope.cuentaId);assert.equal(f.state.options.readConcern.level,"snapshot");assert.equal(f.state.ended,1);});
test("reader refuses truncated evidence",async()=>{const f=fixture([[{},{},{}],[],[]]);assert.equal((await leerEvidenciaFinanciera(args,f.deps)).codigo,"LIMITE_EXCEDIDO");});
test("reader fails closed and releases session on error",async()=>{const f=fixture([],true);assert.deepEqual(await leerEvidenciaFinanciera(args,f.deps),{completo:false,codigo:"LECTURA_CONSISTENTE_NO_DISPONIBLE"});assert.equal(f.state.ended,1);});
test("reader rejects invalid scope before querying",async()=>{const f=fixture();assert.equal((await leerEvidenciaFinanciera({...args,scope:{...scope,sedeId:null}},f.deps)).codigo,"SCOPE_INVALIDO");assert.equal(f.calls.length,0);});
test("reader rejects oversized period",async()=>{const f=fixture();assert.equal((await leerEvidenciaFinanciera({...args,hasta:new Date("2027-03-01")},f.deps)).codigo,"PERIODO_O_LIMITE_INVALIDO");});
test("reader refuses inconsistent model connections",async()=>{const f=fixture();f.deps.Gasto.db={};assert.equal((await leerEvidenciaFinanciera(args,f.deps)).codigo,"CONEXION_INCONSISTENTE");});

test("reader rejects unavailable account before financial queries",async()=>{const f=fixture();f.state.noAccount=true;assert.equal((await leerEvidenciaFinanciera(args,f.deps)).codigo,"CUENTA_NO_DISPONIBLE");assert.equal(f.calls.length,0);assert.equal(f.state.accountFilter.empresaId,scope.empresaId);assert.equal(f.state.accountFilter.sedeId,scope.sedeId);assert.equal(f.state.accountFilter._id,scope.cuentaId);});
