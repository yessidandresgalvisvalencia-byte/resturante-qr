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
module.exports={preparar,BASE,VERSION,INTEGRITY,hash};
