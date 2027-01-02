"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto");
const BASE="07a48e21d456077da4995f6951c5fb970443d58bf455eb3de7733fa9677c091d",VERSION="8.23.4",INTEGRITY="sha512-fCvBW950sCPQdxt9hnxMvBNfEuoVX+yoX47AfFV1lrNkH2UVa51ek9M44MbNYqJ8yL6akB3JNdzSYGjeDv3DMw==",hash=b=>crypto.createHash("sha256").update(b).digest("hex");
function preparar(raw){
 assert.ok(Buffer.isBuffer(raw));assert.equal(hash(raw),BASE,"Base ws no verificada");
 const original=JSON.parse(raw),c=structuredClone(original),p=c.packages["node_modules/ws"];
 assert.deepEqual(Object.keys(c.packages).filter(k=>/(^|\/)node_modules\/ws$/.test(k)),["node_modules/ws"]);
 assert.equal(p.version,"8.23.2");assert.equal(p.resolved,"https://registry.npmjs.org/ws/-/ws-8.23.2.tgz");
 Object.assign(p,{version:VERSION,resolved:"https://registry.npmjs.org/ws/-/ws-8.23.4.tgz",integrity:INTEGRITY});
 const restaurado=structuredClone(c);restaurado.packages["node_modules/ws"]=original.packages["node_modules/ws"];assert.deepEqual(restaurado,original);
 return Buffer.from(JSON.stringify(c,null,2)+"\n");
}
const CANDIDATO="eb2ba5c434269d481e41a34949b9ccf04f75d69ddaeed5dda9e78c61c9dbafa5";
function normalizar(raw){assert.ok(Buffer.isBuffer(raw));const dev=require("./desarrolloNodemonParcheV81.cjs").normalizar(raw);if(dev){const ws=normalizar(dev.bytes);assert.ok(ws);return{bytes:ws.bytes,prueba:{...ws.prueba,candidatoSHA256:hash(raw),desarrollo:dev.prueba}};}const x=JSON.parse(raw);if(x.packages?.["node_modules/ws"]?.version!==VERSION)return null;assert.equal(hash(raw),CANDIDATO,"Candidato ws no verificado");Object.assign(x.packages["node_modules/ws"],{version:"8.23.2",resolved:"https://registry.npmjs.org/ws/-/ws-8.23.2.tgz",integrity:"sha512-k8Zc7HsqpROHbKpQHKLrwhmxCjtQjinQaM0+9KTmMvwl+kKvLKS3DZWvJYcBVcc1bRX0lo9T0zgVwmmclQ9V7g=="});const bytes=Buffer.from(JSON.stringify(x,null,2)+"\n");assert.equal(hash(bytes),BASE);assert.deepEqual(preparar(bytes),raw);return{bytes,prueba:{fuenteSHA256:BASE,candidatoSHA256:CANDIDATO,version:VERSION,certificaRuntime:false,autorizaProduccion:false}};}
module.exports={preparar,normalizar,BASE,CANDIDATO,VERSION,INTEGRITY,hash};
