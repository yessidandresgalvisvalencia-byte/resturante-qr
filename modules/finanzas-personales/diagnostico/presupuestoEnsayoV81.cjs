"use strict";
const assert=require('node:assert/strict');
function resumir(c){
 assert.ok(c&&c.tipo==='CORTE'&&c.limiteEnsayoMs===180000);assert.match(c.shaFuente||'',/^[a-f0-9]{40}$/);assert.ok(Number.isFinite(c.ms)&&c.ms>=0);
 assert.ok(Array.isArray(c.casos)&&c.casos.length<=105);const ids=new Set();
 const casos=c.casos.map(x=>{
  assert.match(x.caso||'',/^M\d{3}$/);assert.ok(!ids.has(x.caso));ids.add(x.caso);
  assert.ok(['EN_COLA','EN_CURSO','TERMINADO','ERROR','CANCELADO'].includes(x.estado));
  for(const k of ['registradoMs','iniciadoMs','finalizadoMs'])assert.ok((k!=='registradoMs'&&x[k]===null)||(Number.isFinite(x[k])&&x[k]>=0&&x[k]<=c.ms));
  assert.ok(x.iniciadoMs===null?x.finalizadoMs===null:x.iniciadoMs>=x.registradoMs&&(x.finalizadoMs===null||x.finalizadoMs>=x.iniciadoMs));
  return{caso:x.caso,estado:x.estado,inicioMs:x.iniciadoMs,restanteAlIniciarMs:x.iniciadoMs===null?null:Math.max(0,180000-x.iniciadoMs),duracionObservadaMs:x.iniciadoMs===null?0:(x.finalizadoMs??c.ms)-x.iniciadoMs};
 });
 return{version:1,shaFuente:c.shaFuente,limiteMs:180000,observadoMs:c.ms,presupuestoAgotado:c.ms>=180000,casos:casos.sort((a,b)=>b.duracionObservadaMs-a.duracionObservadaMs||a.caso.localeCompare(b.caso)),causa:'NO_DETERMINADA',certificaPruebas:false,autorizaProduccion:false};
}
module.exports={resumir};
if(require.main===module){try{const fs=require('node:fs'),b=fs.readFileSync(0);assert.ok(b.length<=262144);console.log(JSON.stringify(resumir(JSON.parse(b))));}catch{console.error('DIAGNOSTICO_ENSAYO_INVALIDO');process.exitCode=1;}}
