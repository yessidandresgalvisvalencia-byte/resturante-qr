"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {crearCicloAuditoria}=require("../../core/finanzas/auditoriaAutomatica.service");
test("blocked coordinated batch retries without advancing cursor",async()=>{
 const filas=[{_id:"a".repeat(24),empresaId:"b".repeat(24),sedeId:"c".repeat(24),moneda:"COP"},{_id:"d".repeat(24),empresaId:"e".repeat(24),sedeId:"f".repeat(24),moneda:"COP"}];
 const filtros=[],procesadas=[];
 let bloqueado=true;
 const CuentaTesoreria={find(f){filtros.push(f);return {select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},lean(){return this;},async exec(){return filas;}};}};
 const ciclo=crearCicloAuditoria({CuentaTesoreria,maxCuentas:2,coordinar:async({empresaId,ejecutar})=>{
 if(bloqueado&&empresaId===filas[1].empresaId)return {estado:"OCUPADO"};
 await ejecutar({protegido:async fn=>fn(null)});return {estado:"COMPLETADO"};
 },ejecutar:async({scope})=>{procesadas.push(scope.cuentaId);return {scope,controles:[]};}});
 const primero=await ciclo();
 assert.equal(primero.estado,"REINTENTO_PENDIENTE");assert.equal(primero.continuacion,true);
 assert.deepEqual(procesadas,[filas[0]._id]);
 bloqueado=false;
 const segundo=await ciclo();
 assert.equal(segundo.estado,"COMPLETADO");
 assert.equal(filtros[1]._id,undefined);
 assert.deepEqual(procesadas,[filas[0]._id,filas[0]._id,filas[1]._id]);
});
