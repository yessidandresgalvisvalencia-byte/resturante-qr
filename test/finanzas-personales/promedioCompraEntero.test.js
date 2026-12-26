"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const {consecuenciaDiaria}=require('../../modules/finanzas-personales/services/gastoInteligentePersonal.service');
const ahora=new Date('2026-12-26T05:00:00.000Z');
test('promedio de compra conserva cociente entero y residuo sin gastar fracciones',()=>{
 for(const dias of [1,2,3,7,15,30,31,365,366,10000])for(const disponibleMinor of [0,1,2,100,100001,Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER])for(const montoMinor of [1,2,99]){
  const fechaIngreso=new Date(+ahora+dias*86400000),r=consecuenciaDiaria({disponibleMinor,montoMinor,fechaIngreso,ahora});
  const rem=BigInt(Math.max(0,disponibleMinor-montoMinor)),q=BigInt(r.promedioDiarioMinor),d=BigInt(dias);
  assert.equal(r.diasHastaIngreso,dias);assert.equal(q,rem/d);assert.ok(q*d<=rem);assert.ok(rem-q*d<d);assert.ok(Number.isSafeInteger(r.promedioDiarioMinor));
 }
});
test('promedio usa día colombiano y no convierte mismo día en presupuesto futuro',()=>{
 const corte=new Date('2026-12-27T04:59:59.999Z');
 const base={disponibleMinor:100,montoMinor:1,ahora:corte};
 assert.equal(consecuenciaDiaria({...base,fechaIngreso:'2026-12-27'}).promedioDiarioMinor,99);
 for(const fechaIngreso of ['2026-12-26',null,'2026-02-30']){
  const r=consecuenciaDiaria({...base,fechaIngreso});assert.equal(r.diasHastaIngreso,null);assert.equal(r.promedioDiarioMinor,null);
 }
});
test('consecuencia exacta conserva rechazo de importes no enteros o fuera de rango',()=>{
 for(const n of [0,-1,0.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'100'])assert.throws(()=>consecuenciaDiaria({disponibleMinor:100,montoMinor:n,ahora,fechaIngreso:'2026-12-28'}));
});
