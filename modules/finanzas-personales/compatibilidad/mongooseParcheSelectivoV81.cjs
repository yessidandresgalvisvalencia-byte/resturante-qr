"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),P=require("./perfilMongoose9135V81.json");
const hash=b=>crypto.createHash("sha256").update(b).digest("hex"),serializar=x=>Buffer.from(JSON.stringify(x,null,2)+"\n");
assert.equal(hash(serializar(P)),"f288aa6be7d44830cb7705547a33ad823d419415ee495f6d3f8c87d01d9fd932","Perfil Mongoose alterado");
function preparar(raw,manifest){
 assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(manifest),"Bytes literales requeridos");
 assert.equal(hash(raw),P.fuenteSHA256,"Fuente Mongoose fuera de perfil");
 assert.equal(hash(manifest),P.manifestSHA256,"Manifest fuera de perfil");
 const x=JSON.parse(raw);assert.deepEqual(serializar(x),raw,"Formato fuente distinto");
 assert.deepEqual(x.packages["node_modules/mongoose"],P.original);
 const a=structuredClone(P.original),b=structuredClone(P.candidato);
 for(const k of P.camposPermitidos){delete a[k];delete b[k];}assert.deepEqual(a,b,"Delta adicional de Mongoose");
 assert.deepEqual(P.camposPermitidos,["version","resolved","integrity"]);
 assert.equal(P.candidato.version,"9.13.5");assert.equal(P.candidato.resolved,"https://registry.npmjs.org/mongoose/-/mongoose-9.13.5.tgz");
 x.packages["node_modules/mongoose"]=structuredClone(P.candidato);const bytes=serializar(x);
 assert.equal(hash(bytes),P.candidatoSHA256,"Candidato fuera de perfil");return bytes;
}
function verificar(raw,candidato,manifest){assert.ok(Buffer.isBuffer(candidato));assert.deepEqual(require("./wsParcheSelectivoV81.cjs").normalizar(candidato)?.bytes||candidato,preparar(raw,manifest),"Delta no selectivo");const ws=require("./wsParcheSelectivoV81.cjs").normalizar(candidato);return Object.freeze({...(ws?{ws:ws.prueba}:{}),fuenteSHA256:P.fuenteSHA256,candidatoSHA256:hash(candidato),manifestSHA256:P.manifestSHA256,paquetesCambiados:ws?["mongoose","ws"]:["mongoose"],camposCambiados:[...P.camposPermitidos],runtimeVerificado:false,autorizaProduccion:false});}
function reconstruirLock(candidato){
 assert.ok(Buffer.isBuffer(candidato));candidato=require("./wsParcheSelectivoV81.cjs").normalizar(candidato)?.bytes||candidato;assert.equal(hash(candidato),P.candidatoSHA256);
 const x=JSON.parse(candidato);assert.deepEqual(x.packages["node_modules/mongoose"],P.candidato);x.packages["node_modules/mongoose"]=structuredClone(P.original);
 const raw=serializar(x);assert.equal(hash(raw),P.fuenteSHA256);return raw;
}
function reconstruir(candidato,manifest){
 assert.equal(hash(manifest),P.manifestSHA256);const raw=reconstruirLock(candidato);verificar(raw,candidato,manifest);return raw;
}
module.exports={preparar,verificar,reconstruir,reconstruirLock};
