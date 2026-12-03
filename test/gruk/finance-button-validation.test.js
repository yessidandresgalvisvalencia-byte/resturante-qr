const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname,'../../public/js/configuracion.js'),'utf8');
function setup() {
 const elements = Object.fromEntries(['riesgoInsumos','riesgoDescuentos','riesgoDesperdicio','margenSeguridadGeneral','estadoConfiguracionFinanciera'].map(k=>[k,{value:'bajo',innerHTML:''}]));
 const storage = new Map(), alerts=[];
 const ctx = vm.createContext({document:{getElementById:k=>elements[k]},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)},getRestaurantId:()=> 'test-restaurant',alert:v=>alerts.push(v),window:{}});
 vm.runInContext(source,ctx);
 return {ctx,elements,storage,alerts};
}
test('recommendation: low and high risk',()=>{
 const {ctx,elements}=setup();
 ctx.recomendarMargenSeguridad();
 assert.equal(elements.margenSeguridadGeneral.value,'0.02');
 for(const k of ['riesgoInsumos','riesgoDescuentos','riesgoDesperdicio']) elements[k].value='alto';
 ctx.recomendarMargenSeguridad();
 assert.equal(elements.margenSeguridadGeneral.value,'0.28');
});
test('configuration: reject invalid margins and persist valid margin',()=>{
 const {ctx,elements,storage}=setup();
 for(const v of ['-1','0','1','Infinity','abc']) {
  elements.margenSeguridadGeneral.value=v;
  ctx.guardarConfiguracionFinanciera();
  assert.equal(storage.size,0);
 }
 elements.margenSeguridadGeneral.value='0.15';
 ctx.guardarConfiguracionFinanciera();
 assert.equal(JSON.parse(storage.get('configFinanciera_test-restaurant')).margenSeguridad,0.15);
});
