"use strict";
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),D=require('../evidencias/BASE_RESOLUCION_R363.json'),ROOT=path.resolve(__dirname,'../../..'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function verificar(root=ROOT){
 assert.equal(D.version,1);for(const sha of [D.base,D.comun,D.resolucionSobre])assert.match(sha,/^[a-f0-9]{40}$/);for(const f of D.archivosBase)assert.match(f.gitBlob,/^[a-f0-9]{40}$/);assert.deepEqual(D.archivosBase.map(x=>x.path).sort(),['package-lock.json','public/finanzas-personales.html','test/gruk/frontend-version-aislamiento-personal.test.js']);assert.equal(D.entradas.length,19);assert.equal(new Set(D.entradas.map(x=>x.path)).size,19);
 const leer=n=>{const p=path.join(root,n),s=fs.lstatSync(p);assert.ok(s.isFile()&&!s.isSymbolicLink(),'Fuente no regular');return fs.readFileSync(p);},raw=leer('package-lock.json'),lock=JSON.parse(raw);let literales=0,remediaciones=0;
 for(const e of D.entradas){assert.ok(['BASE_LITERAL','REMEDIACION_CONSERVADA'].includes(e.modo));if(e.modo==='BASE_LITERAL'){literales++;assert.deepEqual(lock.packages[e.path],e.base,'Entrada de base no preservada: '+e.path);}else{remediaciones++;assert.ok(e.motivo);assert.deepEqual(lock.packages[e.path],e.actualAprobada,'Remediación aprobada no preservada: '+e.path);}}
 assert.equal(literales,15);assert.equal(remediaciones,4);assert.equal(hash(raw),D.html.lockActualSHA256,'Lock fuera de resolución aprobada');
 const htmlRaw=leer('public/finanzas-personales.html'),h=htmlRaw.toString(),a=h.indexOf('<section id="productChooser"'),b=h.indexOf('<section id="auth"'),s=h.indexOf('<style>'),f=h.indexOf('</style>');assert.ok(a>=0&&b>a&&s>=0&&f>s);
 assert.equal(hash(Buffer.from(h.slice(a,b))),D.html.selectorSHA256,'Selector base no literal');assert.equal(hash(Buffer.from(h.slice(s,f+8))),D.html.estiloSHA256,'Estilo base no literal');const cola=Buffer.from(h.slice(b));assert.equal(cola.length,D.html.colaBytes);assert.equal(hash(cola),D.html.colaSHA256,'Cola financiera modificada');assert.equal(hash(htmlRaw),D.html.htmlActualSHA256);
 assert.equal(hash(leer('test/gruk/frontend-version-aislamiento-personal.test.js')),D.html.testActualSHA256,'Contrato frontend fuera de resolución');
 return{version:1,base:D.base,comun:D.comun,entradasBaseRevisadas:19,preservadasLiterales:literales,remediacionesConservadas:remediaciones,selectorLiteral:true,financieroIntacto:true,lockActualSHA256:hash(raw),certificaAscendenciaGit:false,certificaCustodiaIndependiente:false,autorizaProduccion:false};
}
module.exports={verificar};
if(require.main===module){try{console.log(JSON.stringify(verificar()));}catch{console.error('BASE_RECONCILIADA_NO_VERIFICADA');process.exitCode=1;}}
