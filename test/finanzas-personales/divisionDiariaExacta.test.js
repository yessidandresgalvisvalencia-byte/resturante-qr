"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../../modules/finanzas-personales/services/homePersonal.service'),G=require('../../modules/finanzas-personales/services/gastosHormigaResumen.service');
const ahora=new Date('2026-12-26T15:00:00Z');
const gasto=(id,montoMinor,medioPago)=>({_id:id,fecha:ahora,tipo:'GASTO',concepto:'Rappi',estado:'ACTIVA',montoMinor,medioPago,impactoCaja:medioPago!=='CREDITO'});
test('colchón y disponible conservan identidad exacta en límites y residuos',()=>{
 const valores=[0,1,9,10,11,99999,...Array.from({length:100},(_,i)=>Number.MAX_SAFE_INTEGER-i)];
 for(const saldoMinor of valores)for(const fijos of [0,1,100,Number.MAX_SAFE_INTEGER]){
  const r=H.calcularDisponibleHoy({saldoMinor,gastosFijosAntesProximoIngresoMinor:fijos}),colchon=BigInt(saldoMinor)/10n,base=BigInt(saldoMinor)-BigInt(fijos)-colchon;
  assert.equal(BigInt(r.colchonMinor),colchon);assert.equal(BigInt(r.baseMinor),base);assert.equal(r.disponibleHoyMinor,Number(base>0n?base:0n));assert.equal(r.estaEnRojo,base<0n);
 }
});
test('prorrateo caja y crédito reconcilia todos los residuos y límites seguros',()=>{
 for(const total of [1,7,49,100,...Array.from({length:30},(_,i)=>Number.MAX_SAFE_INTEGER-i)])for(const caja of [0,1,2,3,4,5,6,7].filter(x=>x<=total)){
  const credito=total-caja,rows=[];if(caja)rows.push(gasto('caja',caja,'DEBITO'));if(credito)rows.push(gasto('credito',credito,'CREDITO'));
  const antes=JSON.stringify(rows),r=G.resumir(rows,ahora),q=BigInt(total)/7n,bc=BigInt(caja)/7n,bt=BigInt(credito)/7n;
  const esperado=bc+(q-bc-bt>0n&&BigInt(caja)%7n>=BigInt(credito)%7n?1n:0n);
  assert.equal(BigInt(r.promedioDiarioCajaMinor),esperado);assert.equal(BigInt(r.promedioDiarioConsumoMinor),q);assert.equal(r.promedioDiarioCajaMinor+r.promedioDiarioCreditoMinor,Number(q));assert.equal(JSON.stringify(rows),antes);
 }
});
test('sumas fuera de rango y entradas ambiguas siguen rechazadas',()=>{
 assert.throws(()=>G.resumir([gasto('a',Number.MAX_SAFE_INTEGER,'DEBITO'),gasto('b',1,'CREDITO')],ahora),RangeError);
 for(const saldoMinor of [-1,0.1,NaN,Infinity,'1',Number.MAX_SAFE_INTEGER+1])assert.throws(()=>H.calcularDisponibleHoy({saldoMinor}),TypeError);
});
