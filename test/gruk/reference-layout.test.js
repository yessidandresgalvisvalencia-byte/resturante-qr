const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(p,'utf8');
test('reference finance retains original static controls and five navigation groups',()=>{
 const html=read('public/modulos/finanzas.html');
 assert.equal([...html.matchAll(/<(input|select|textarea|button)\b[^>]*>/g)].filter(m=>!m[0].includes('data-finance-tab')).length,77);
 const groups=[...html.matchAll(/data-finance-group="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(groups.length,16);
 assert.equal(new Set(groups).size,5);
});
test('modified browser scripts parse',()=>{
 for(const p of ['public/admin.js','public/finanzas.js','public/js/junta-directiva.js']) new vm.Script(read(p),{filename:p});
});
test('account composition rejects missing or negative balances and escapes names',()=>{
 const js=read('public/finanzas.js');
 const start=js.indexOf('function composicionTesoreriaVisualGRUK(');
 const end=js.indexOf('function renderizarTesoreriaGRUK(',start);
 assert.ok(start>=0 && end>start);
 const ctx={formatoCOPFinanzas:String,escaparTesoreriaGRUK:s=>String(s).replace(/</g,'&lt;')};
 vm.createContext(ctx);vm.runInContext(js.slice(start,end),ctx);
 const render=ctx.composicionTesoreriaVisualGRUK;
 assert.match(render([{saldo:{saldoDisponible:-1}}]),/no disponible/);
 assert.match(render([{saldo:{}}]),/no disponible/);
 assert.match(render([{saldo:{saldoDisponible:0}}]),/Sin saldo positivo/);
 const result=render([{nombre:'<b>',saldo:{saldoDisponible:25}},{nombre:'Banco',saldo:{saldoDisponible:75}}]);
 assert.match(result,/conic-gradient/);assert.match(result,/25%/);assert.match(result,/75%/);assert.ok(!result.includes('<b>'));
});
