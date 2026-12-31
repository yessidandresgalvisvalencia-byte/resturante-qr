"use strict";
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),crypto=require('node:crypto'),P=require('./perfilLockBaseV81.json'),L=require('./lockBaseParcheAisladoV81.cjs');
const PATCH=path.resolve(__dirname,'../evidencias/LOCK_BASE_CANDIDATO_R356.patch'),PATCH_SHA='832bc74235d1448bc2d2d077aa68740b5dd5fae47a2248843faba8520de5d1bf',MANIFEST_SHA='2b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function leerRegular(f){const s=fs.lstatSync(f);assert.ok(s.isFile()&&!s.isSymbolicLink(),'Archivo regular requerido');return fs.readFileSync(f);}
function preparar(root,patch=PATCH){
 const dir=fs.realpathSync(root),file=path.join(dir,'package-lock.json'),manifest=leerRegular(path.join(dir,'package.json')),raw=leerRegular(file),origenSHA256=hash(raw);
 assert.equal(hash(manifest),MANIFEST_SHA,'Manifest fuera de perfil');const ws=require('./wsParcheSelectivoV81.cjs').normalizar(raw),base=ws?.bytes||raw;const mongoose=hash(base)===require('./perfilMongoose9135V81.json').candidatoSHA256;if(mongoose)require('./mongooseParcheSelectivoV81.cjs').reconstruir(raw,manifest);assert.ok((mongoose||[P.fuenteSHA256,P.candidatoSHA256].includes(origenSHA256)),'Lock fuera de perfil');
 // Verificar incluso en no-op: no aceptar un parche cambiado por su nombre.
 const patchBytes=leerRegular(patch);assert.equal(hash(patchBytes),PATCH_SHA,'Parche no verificado');
 const yaAplicado=mongoose||origenSHA256===P.candidatoSHA256;
 if(!yaAplicado)cp.execFileSync('git',['apply','--no-index','-'],{cwd:dir,input:patchBytes,stdio:['pipe','pipe','pipe']});
 const final=leerRegular(file),perfil=L.normalizar(final);assert.ok(perfil,'Perfil candidato requerido');assert.equal(hash(final),mongoose?origenSHA256:P.candidatoSHA256);
 assert.deepEqual(leerRegular(path.join(dir,'package.json')),manifest,'Manifest modificado');
 return{version:1,estado:yaAplicado?'YA_APLICADO_LITERAL':'PARCHE_TEMPORAL_LITERAL',origenSHA256,finalSHA256:hash(final),archivosModificados:yaAplicado?[]:['package-lock.json'],parcheSHA256:PATCH_SHA,perfil:perfil.prueba,certificaRuntime:false,autorizaProduccion:false};
}
module.exports={preparar};
if(require.main===module){try{console.log(JSON.stringify(preparar(process.argv[2])));}catch{console.error('LOCK_BASE_NO_VERIFICADO');process.exitCode=1;}}
