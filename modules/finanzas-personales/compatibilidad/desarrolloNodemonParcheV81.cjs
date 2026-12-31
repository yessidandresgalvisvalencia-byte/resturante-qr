"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),P=require("./perfilDesarrolloNodemonV81.json");
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
function reemplazar(raw,entradas){
 const lock=JSON.parse(raw);
 for(const [ruta,valor]of Object.entries(entradas)){
  if(valor===null)delete lock.packages[ruta];else lock.packages[ruta]=structuredClone(valor);
 }
 lock.packages=Object.fromEntries(Object.entries(lock.packages).sort(([a],[b])=>a<b?-1:a>b?1:0));
 return Buffer.from(JSON.stringify(lock,null,2)+"\n");
}
function preparar(raw){
 assert.ok(Buffer.isBuffer(raw),"Bytes requeridos");assert.equal(hash(raw),P.fuenteSHA256,"Fuente desarrollo no verificada");
 const origen=JSON.parse(raw),final=reemplazar(raw,P.candidatos),candidato=JSON.parse(final);
 assert.equal(hash(final),P.candidatoSHA256,"Candidato desarrollo no verificado");
 for(const ruta of P.rutas)assert.equal(candidato.packages[ruta].dev,true,"Sólo desarrollo");
 assert.deepEqual(Object.fromEntries(Object.entries(candidato.packages).filter(([,v])=>!v.dev)),Object.fromEntries(Object.entries(origen.packages).filter(([,v])=>!v.dev)),"Árbol de producción modificado");
 assert.deepEqual(reemplazar(final,P.originales),raw,"Inverso no literal");return final;
}
function normalizar(raw){
 assert.ok(Buffer.isBuffer(raw),"Bytes requeridos");const lock=JSON.parse(raw);
 if(!P.rutas.some(r=>lock.packages?.[r]?.version===P.candidatos[r].version))return null;
 assert.equal(hash(raw),P.candidatoSHA256,"Candidato desarrollo no verificado");
 const bytes=reemplazar(raw,P.originales);assert.equal(hash(bytes),P.fuenteSHA256,"Fuente desarrollo no reconstruida");assert.deepEqual(preparar(bytes),raw);
 return{bytes,prueba:{fuenteSHA256:P.fuenteSHA256,candidatoSHA256:P.candidatoSHA256,rutas:[...P.rutas],soloDesarrollo:true,certificaRuntime:false,autorizaProduccion:false}};
}
module.exports={preparar,normalizar,hash};
