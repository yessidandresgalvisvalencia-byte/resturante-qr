"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),{optimize}=require('../../modules/finanzas-personales/services/portfolioOptimizer.service');
const row=(id,sharpe,retorno=0)=>({activoId:id,activo:id,elegible:true,metricas:{sharpe_estimado:sharpe,retorno_real_estimado_anual_pct:retorno}});
test('capital entero reconcilia fracciones, pesos exponenciales y máximo seguro sin mutar fuentes',()=>{
 for(const capitalMinor of [1,2,3,100,100001,Number.MAX_SAFE_INTEGER])for(const scores of [[1,1,1],[0.1,0.2,0.3],[1e-300,1e300],[Number.MAX_VALUE,Number.MAX_VALUE]]){
  const rows=scores.map((s,i)=>row(String(i),s)),antes=JSON.stringify(rows),r=optimize(rows,{capitalMinor});assert.equal(r.estado,'CALCULADO');assert.equal(r.asignaciones.reduce((s,x)=>s+BigInt(x.capitalMinor),0n),BigInt(capitalMinor));assert.ok(r.asignaciones.every(x=>Number.isSafeInteger(x.capitalMinor)&&x.capitalMinor>=0&&Number.isFinite(x.pesoPct)));assert.equal(JSON.stringify(rows),antes);assert.deepEqual(optimize(rows,{capitalMinor}),r);
 }
 assert.deepEqual(optimize([row('a',1),row('b',1),row('c',1)],{capitalMinor:100}).asignaciones.map(x=>x.capitalMinor),[33,33,34]);
});
test('métricas no finitas y score desbordado nunca publican CALCULADO',()=>{
 for(const n of [NaN,Infinity,-Infinity,'1'])for(const rows of [[row('a',n)],[row('a',1,n)]])assert.equal(optimize(rows,{capitalMinor:100}).estado,'NO_CALCULABLE');
 assert.equal(optimize([row('a',Number.MAX_VALUE,Number.MAX_VALUE)],{capitalMinor:100}).estado,'NO_CALCULABLE');
});
test('selección excluye inhabilitados y score cero, valida límites sin coerción',()=>{
 assert.equal(optimize([row('cero',0)],{capitalMinor:1}).estado,'NO_CALCULABLE');
 const rows=[{...row('no',100),invertible:false},row('si',1),row('cero',0)];assert.deepEqual(optimize(rows,{capitalMinor:10,maxAssets:1}).asignaciones.map(x=>x.activoId),['si']);
 for(const maxAssets of [0,-1,0.5,NaN,Infinity,'4'])assert.throws(()=>optimize(rows,{capitalMinor:1,maxAssets}));
 for(const capitalMinor of [0,-1,0.1,NaN,Infinity,'1',Number.MAX_SAFE_INTEGER+1])assert.throws(()=>optimize(rows,{capitalMinor}));
});
