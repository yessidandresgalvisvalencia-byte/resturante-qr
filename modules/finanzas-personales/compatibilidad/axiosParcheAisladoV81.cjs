"use strict";
const assert=require('node:assert/strict'),crypto=require('node:crypto'),P=require('./perfilAxios123V81.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function normalizar(raw){
 assert.ok(Buffer.isBuffer(raw));const conciliacion=require("./lockBaseParcheAisladoV81.cjs").normalizar(raw);
 if(conciliacion){const r=normalizar(conciliacion.bytes);return{bytes:r.bytes,prueba:{...r.prueba,candidatoSha256:hash(raw),conciliacionBase:conciliacion.prueba}};}
 const actual=JSON.parse(raw);
 if(actual.packages?.['node_modules/axios']?.version!=='1.23.0')return null;
 assert.ok(P.candidatosSha256.includes(hash(raw)),'Lock Axios candidato no verificado');
 const base=structuredClone(actual);assert.equal(base.packages[''].dependencies.axios,'1.23.0');
 assert.equal(base.packages['node_modules/proxy-from-env'],undefined);
 base.packages[''].dependencies.axios='1.20.0';base.packages['node_modules/axios']=structuredClone(P.axiosOriginal);
 const entries=[];for(const [k,v]of Object.entries(base.packages)){if(k==='node_modules/pstree.remy')entries.push(['node_modules/proxy-from-env',structuredClone(P.proxyOriginal)]);entries.push([k,v]);}
 base.packages=Object.fromEntries(entries);const bytes=Buffer.from(JSON.stringify(base,null,2)+'\n');
 assert.ok([P.baseActualSha256,P.baseHistoricaSha256].includes(hash(bytes)),'Base Axios no reconstruida');
 return{bytes,prueba:{perfil:'AXIOS_123_DELTA_LITERAL_V1',candidatoSha256:hash(raw),baseSha256:hash(bytes),certificaBinario:false,autorizaProduccion:false}};
}
module.exports={normalizar};
