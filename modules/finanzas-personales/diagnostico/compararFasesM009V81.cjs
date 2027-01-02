"use strict";
const assert=require('node:assert/strict');
const FASES=['INICIO','IDENTIDADES','LEGADO','SERVIDOR','VALIDACIONES','CARRERA','REPLAY','ROTACION','COMPENSACIONES','ROLLBACK','INTEGRIDAD','TAMPER','FIN','CIERRE'];
function comparar(d){
 assert.match(d?.fuente||'',/^[a-f0-9]{40}$/);
 const leer=lado=>{
  const x=d[lado];assert.ok(Number.isSafeInteger(x?.job)&&x.job>0);assert.ok(Array.isArray(x.fases)&&x.fases.length===FASES.length);
  let previo=0;return x.fases.map((r,i)=>{assert.equal(r.version,1);assert.equal(r.caso,'M009');assert.equal(r.fase,FASES[i]);assert.equal(r.secuencia,i+1);assert.equal(r.certificaPruebas,false);assert.equal(r.autorizaProduccion,false);assert.ok(Number.isFinite(r.ms)&&Number.isFinite(r.tramoMs)&&r.ms>=previo&&r.tramoMs>=0);assert.ok(Math.abs(r.ms-previo-r.tramoMs)<=0.000001);previo=r.ms;return{fase:r.fase,ms:r.ms,tramoMs:r.tramoMs};});
 };
 const a=leer('original'),b=leer('candidato');assert.notEqual(d.original.job,d.candidato.job);
 return{version:1,fuente:d.fuente,jobs:{original:d.original.job,candidato:d.candidato.job},totalOriginalMs:a.at(-1).ms,totalCandidatoMs:b.at(-1).ms,tramos:a.map((r,i)=>({fase:r.fase,originalMs:r.tramoMs,candidatoMs:b[i].tramoMs,diferenciaMs:b[i].tramoMs-r.tramoMs})),alcance:'Dos observaciones completas del mismo SHA declarado; no certifica identidad de los logs ni causalidad.',causa:'NO_DETERMINADA',estabilidadResuelta:false,certificaPruebas:false,autorizaProduccion:false};
}
module.exports={comparar};
if(require.main===module){try{const fs=require('node:fs'),b=fs.readFileSync(0);assert.ok(b.length<=65536);console.log(JSON.stringify(comparar(JSON.parse(b))));}catch{console.error('COMPARACION_M009_INVALIDA');process.exitCode=1;}}
