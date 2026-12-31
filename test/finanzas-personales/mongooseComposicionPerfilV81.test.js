"use strict";
const baseWs=b=>require("../../modules/finanzas-personales/compatibilidad/wsParcheSelectivoV81.cjs").normalizar(b)?.bytes||b;
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),M=require("../../modules/finanzas-personales/compatibilidad/mongooseParcheSelectivoV81.cjs"),L=require("../../modules/finanzas-personales/compatibilidad/lockBaseParcheAisladoV81.cjs"),P=require("../../modules/finanzas-personales/compatibilidad/perfilMongoose9135V81.json"),J=require("../../modules/finanzas-personales/compatibilidad/perfilLockBaseV81.json"),{preparar}=require("../../modules/finanzas-personales/compatibilidad/prepararLockBaseV81.cjs");
const root=path.resolve(__dirname,"../.."),manifest=fs.readFileSync(path.join(root,"package.json")),actual=baseWs(fs.readFileSync(path.join(root,"package-lock.json"))),hash=x=>crypto.createHash("sha256").update(x).digest("hex"),fuente=hash(actual)===P.candidatoSHA256?M.reconstruir(actual,manifest):actual,candidato=M.preparar(fuente,manifest);
test("composición conserva hashes07→797→424, versiones y fuente intacta",()=>{
 const antes=Buffer.from(candidato),r=L.normalizar(candidato),base=L.normalizar(fuente);
 assert.deepEqual(r.bytes,base.bytes);assert.equal(hash(r.bytes),J.fuenteSHA256);assert.equal(r.prueba.candidatoSha256,P.candidatoSHA256);
 assert.equal(r.prueba.mongoose.fuenteSHA256,P.fuenteSHA256);assert.equal(r.prueba.baseJoiRedirects.candidatoSha256,J.candidatoSHA256);assert.deepEqual(r.prueba.versiones,J.versiones);assert.equal(r.prueba.mongoose.manifestVerificado,false);assert.equal(r.prueba.autorizaProduccion,false);assert.deepEqual(candidato,antes);
 assert.deepEqual(M.reconstruirLock(candidato),fuente);
});
test("semver/Axios conservan cadena completa y SHA de entrada",()=>{
 const S=require("../../modules/finanzas-personales/compatibilidad/semverParcheAisladoV81.cjs"),C=require("../../modules/finanzas-personales/compatibilidad/catalogoBackendV81.json"),p=S.perfilLockHistorico(candidato,C.dependencias);
 assert.equal(p.sha256,P.candidatoSHA256);assert.equal(p.parcheHttp.conciliacionBase.mongoose.candidatoSHA256,P.candidatoSHA256);assert.equal(p.certificaBinario,false);
});
for(const modo of ["otro-paquete","integridad","version","espacios"])test("rechaza composición no literal: "+modo,()=>{
 const x=JSON.parse(candidato);if(modo==="otro-paquete")x.packages["node_modules/axios"].version="0";if(modo==="integridad")x.packages["node_modules/mongoose"].integrity="otro";if(modo==="version")x.packages["node_modules/mongoose"].version="9.13.6";
 const b=modo==="espacios"?Buffer.concat([candidato,Buffer.from(" ")]):Buffer.from(JSON.stringify(x,null,2)+"\n");assert.throws(()=>L.normalizar(b));assert.throws(()=>M.reconstruirLock(b));
});
function fixture(t){const d=fs.mkdtempSync(path.join(os.tmpdir(),"fp-composicion-r432-"));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));fs.writeFileSync(path.join(d,"package.json"),manifest);fs.writeFileSync(path.join(d,"package-lock.json"),candidato);return d;}
test("preparador reconoce candidato conocido sin reescribir Mongoose ni lock",t=>{
 const d=fixture(t),f=path.join(d,"package-lock.json"),a=preparar(d),b=preparar(d);assert.equal(a.estado,"YA_APLICADO_LITERAL");assert.deepEqual(a.archivosModificados,[]);assert.equal(a.origenSHA256,P.candidatoSHA256);assert.equal(a.finalSHA256,P.candidatoSHA256);assert.deepEqual(a,b);assert.deepEqual(fs.readFileSync(f),candidato);assert.equal(a.certificaRuntime,false);assert.equal(a.autorizaProduccion,false);
});
for(const modo of ["manifest","lock","patch","symlink"])test("preparador candidato falla cerrado: "+modo,t=>{
 const d=fixture(t),f=path.join(d,"package-lock.json");let patch;
 if(modo==="manifest")fs.appendFileSync(path.join(d,"package.json")," ");
 if(modo==="lock")fs.appendFileSync(f," ");
 if(modo==="patch"){patch=path.join(d,"falso.patch");fs.writeFileSync(patch,"falso");}
 if(modo==="symlink"){fs.renameSync(f,f+".original");fs.symlinkSync(f+".original",f);}
 const antes=fs.readFileSync(f);assert.throws(()=>preparar(d,patch));assert.deepEqual(fs.readFileSync(f),antes);
});

test("admisión del lock no elude catálogo histórico de runtime",()=>{const Mx=require("../../modules/finanzas-personales/compatibilidad/matrizBackendV81.cjs"),read=fs.readFileSync;try{fs.readFileSync=function(p,...args){return String(p).endsWith("/package-lock.json")?candidato:read.call(this,p,...args);};assert.throws(()=>Mx.matriz(),/Lock no verificado/);}finally{fs.readFileSync=read;}});
