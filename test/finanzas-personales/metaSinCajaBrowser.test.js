"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{afirmarMetaSinCaja:verificar}=require("./helpers/metaSinCajaBrowser");
const u="a".repeat(24),control=(r=0)=>({_id:u,revisionCompatibilidad:r,secuencia:0,hashActual:"0".repeat(64)}),foto=cursor=>({c:[{saldoMinor:100}],p:[],t:[],e:[],f:[],o:[],cursor});
test("metas exigen revisión exacta con cursor nuevo o existente y todas las fuentes intactas",()=>{
 assert.doesNotThrow(()=>verificar(foto(control(1)),foto(null),u,1));assert.doesNotThrow(()=>verificar(foto(control(4)),foto(control(1)),u,3));
});
test("comparación de metas detecta duplicación de revisión, cambio de dueño, cadena o campo inesperado",()=>{
 for(const cambio of [{revisionCompatibilidad:5},{_id:"b".repeat(24)},{secuencia:1},{hashActual:"f".repeat(64)},{noPermitido:true}])assert.throws(()=>verificar(foto({...control(4),...cambio}),foto(control(1)),u,3));
 assert.throws(()=>verificar(foto(null),foto(null),u,1));
});
test("comparación de metas no oculta cambios de caja, fuentes, compensaciones ni Outbox",()=>{
 for(const k of ["c","p","t","e","f","o"]){const actual=foto(control(1));actual[k]=[{efecto:"NO_PERMITIDO"}];assert.throws(()=>verificar(actual,foto(null),u,1));}
 for(const n of [0,-1,1.5,NaN])assert.throws(()=>verificar(foto(control(1)),foto(null),u,n));
});
