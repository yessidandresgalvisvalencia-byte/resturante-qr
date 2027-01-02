"use strict";
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const H={manifestOriginal:'976ae5f33128f3dc44d13582fa03f3c8f53b3dfe289fcb40c67675c80b3ddb7b',lockOriginal:'ccbe528a19dffbac85a4dcded2c56f2dde2bab33bb8f62c14f00c83b1e46d5c5',manifestCandidato:'2b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743',lockCandidato:'42466123eeb61988357b2fcd8dae0034aff412a0a0db4e723004b4278d0b1fff'};
const L=require('./lockBaseParcheAisladoV81.cjs'),P=require('./perfilLockBaseV81.json');
const hash=b=>{assert.ok(Buffer.isBuffer(b),'Bytes obligatorios');return crypto.createHash('sha256').update(b).digest('hex');};
function verificar(x){
 assert.ok(x&&['PRE','POST'].includes(x.fase),'Fase requerida');assert.match(x.shaEsperado||'',/^[a-f0-9]{40}$/);assert.equal(x.shaGit,x.shaEsperado,'SHA de checkout distinto');
 const perfil=x.perfilCandidato===undefined?'AXIOS':x.perfilCandidato;
 assert.ok(['AXIOS','LOCK_BASE_R356'].includes(perfil),'Perfil candidato distinto');
 const base=perfil==='LOCK_BASE_R356';
 const baseAplicada=base&&hash(x.manifestOriginal)===H.manifestCandidato&&hash(x.lockOriginal)===P.candidatoSHA256;
 const aplicada=hash(x.manifestOriginal)===H.manifestCandidato&&hash(x.lockOriginal)===H.lockCandidato;
 if(!aplicada&&!baseAplicada){assert.equal(hash(x.manifestOriginal),H.manifestOriginal,'Manifiesto fuente distinto');assert.equal(hash(x.lockOriginal),H.lockOriginal,'Lock fuente distinto');}
 if(base)assert.ok(aplicada||baseAplicada,'Fuente lock base debe ser baseline aplicada exacta');
 assert.equal(hash(x.manifestCandidato),H.manifestCandidato,'Manifiesto candidato distinto');assert.equal(hash(x.lockCandidato),base?P.candidatoSHA256:H.lockCandidato,'Lock candidato distinto');
 const conciliacionBase=base?L.normalizar(x.lockCandidato).prueba:null;
 if(base)for(const [n,v]of Object.entries(P.versiones))assert.equal(x.runtimesBase?.[n],v,'Runtime lock base distinto: '+n);
 assert.deepEqual(x.rutasModificadas,base?(baseAplicada?[]:['package-lock.json']):aplicada?[]:['package-lock.json','package.json'],'Cambios rastreados fuera del delta candidato');assert.equal(x.axiosInstalado,'1.23.0','Runtime Axios distinto');
 return{version:1,fase:x.fase,shaFuente:x.shaGit,perfilFuente:base?(baseAplicada?'LOCK_BASE_APLICADO_CHECKOUT_LIMPIO':'LOCK_BASE_TEMPORAL_CHECKOUT_APLICADO'):aplicada?'PARCHE_APLICADO_CHECKOUT_LIMPIO':'PARCHE_TEMPORAL',...(base?{conciliacionBase,runtimesBase:{...x.runtimesBase}}:{}),hashesFuente:{manifest:hash(x.manifestOriginal),lock:hash(x.lockOriginal)},hashes:{...H},rutasModificadas:[...x.rutasModificadas],axiosInstalado:x.axiosInstalado,certificaBinario:false,certificaPruebas:false,certificaCustodiaIndependiente:false,autorizaProduccion:false,aplicaParche:false};
}
function observar(root,shaEsperado,fase,perfilCandidato='AXIOS'){
 const dir=fs.realpathSync(root),git=(...args)=>cp.execFileSync('git',['-C',dir,...args],{encoding:null,maxBuffer:1024*1024});
 assert.equal(fs.realpathSync(git('rev-parse','--show-toplevel').toString().trim()),dir,'Directorio no es raíz del checkout');
 const runtimePaths=perfilCandidato==='LOCK_BASE_R356'?Object.keys(P.versiones).map(n=>'node_modules/'+n+'/package.json'):[];
 for(const f of [...runtimePaths,'package.json','package-lock.json','node_modules/axios/package.json'])assert.ok(fs.lstatSync(path.join(dir,f)).isFile()&&!fs.lstatSync(path.join(dir,f)).isSymbolicLink(),'Archivo regular obligatorio');
 const runtimesBase=Object.fromEntries(runtimePaths.map(f=>[f.split('/')[1],JSON.parse(fs.readFileSync(path.join(dir,f))).version]));
 return verificar({perfilCandidato,runtimesBase,fase,shaEsperado,shaGit:git('rev-parse','HEAD').toString().trim(),manifestOriginal:git('show','HEAD:package.json'),lockOriginal:git('show','HEAD:package-lock.json'),manifestCandidato:fs.readFileSync(path.join(dir,'package.json')),lockCandidato:fs.readFileSync(path.join(dir,'package-lock.json')),rutasModificadas:git('diff','--name-only','HEAD','--').toString().trim().split('\n').filter(Boolean).sort(),axiosInstalado:JSON.parse(fs.readFileSync(path.join(dir,'node_modules/axios/package.json'))).version});
}
module.exports={verificar,observar};
if(require.main===module){try{console.log('FP_ENTORNO_CANDIDATO_AXIOS_V1',JSON.stringify(observar(process.cwd(),process.env.FP_CANDIDATO_SOURCE_SHA,process.argv[2],process.env.FP_CANDIDATO_PERFIL)));}catch{console.error('ENTORNO_CANDIDATO_NO_VERIFICADO');process.exitCode=1;}}
