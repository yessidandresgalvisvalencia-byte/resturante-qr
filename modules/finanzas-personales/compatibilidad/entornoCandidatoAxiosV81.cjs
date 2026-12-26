"use strict";
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const H={manifestOriginal:'976ae5f33128f3dc44d13582fa03f3c8f53b3dfe289fcb40c67675c80b3ddb7b',lockOriginal:'ccbe528a19dffbac85a4dcded2c56f2dde2bab33bb8f62c14f00c83b1e46d5c5',manifestCandidato:'2b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743',lockCandidato:'42466123eeb61988357b2fcd8dae0034aff412a0a0db4e723004b4278d0b1fff'};
const hash=b=>{assert.ok(Buffer.isBuffer(b),'Bytes obligatorios');return crypto.createHash('sha256').update(b).digest('hex');};
function verificar(x){
 assert.ok(x&&['PRE','POST'].includes(x.fase),'Fase requerida');assert.match(x.shaEsperado||'',/^[a-f0-9]{40}$/);assert.equal(x.shaGit,x.shaEsperado,'SHA de checkout distinto');
 const aplicada=hash(x.manifestOriginal)===H.manifestCandidato&&hash(x.lockOriginal)===H.lockCandidato;
 if(!aplicada){assert.equal(hash(x.manifestOriginal),H.manifestOriginal,'Manifiesto fuente distinto');assert.equal(hash(x.lockOriginal),H.lockOriginal,'Lock fuente distinto');}
 assert.equal(hash(x.manifestCandidato),H.manifestCandidato,'Manifiesto candidato distinto');assert.equal(hash(x.lockCandidato),H.lockCandidato,'Lock candidato distinto');
 assert.deepEqual(x.rutasModificadas,aplicada?[]:['package-lock.json','package.json'],'Cambios rastreados fuera del delta candidato');assert.equal(x.axiosInstalado,'1.23.0','Runtime Axios distinto');
 return{version:1,fase:x.fase,shaFuente:x.shaGit,perfilFuente:aplicada?'PARCHE_APLICADO_CHECKOUT_LIMPIO':'PARCHE_TEMPORAL',hashesFuente:{manifest:hash(x.manifestOriginal),lock:hash(x.lockOriginal)},hashes:{...H},rutasModificadas:[...x.rutasModificadas],axiosInstalado:x.axiosInstalado,certificaBinario:false,certificaPruebas:false,certificaCustodiaIndependiente:false,autorizaProduccion:false,aplicaParche:false};
}
function observar(root,shaEsperado,fase){
 const dir=fs.realpathSync(root),git=(...args)=>cp.execFileSync('git',['-C',dir,...args],{encoding:null,maxBuffer:1024*1024});
 assert.equal(fs.realpathSync(git('rev-parse','--show-toplevel').toString().trim()),dir,'Directorio no es raíz del checkout');
 for(const f of ['package.json','package-lock.json','node_modules/axios/package.json'])assert.ok(fs.lstatSync(path.join(dir,f)).isFile()&&!fs.lstatSync(path.join(dir,f)).isSymbolicLink(),'Archivo regular obligatorio');
 return verificar({fase,shaEsperado,shaGit:git('rev-parse','HEAD').toString().trim(),manifestOriginal:git('show','HEAD:package.json'),lockOriginal:git('show','HEAD:package-lock.json'),manifestCandidato:fs.readFileSync(path.join(dir,'package.json')),lockCandidato:fs.readFileSync(path.join(dir,'package-lock.json')),rutasModificadas:git('diff','--name-only','HEAD','--').toString().trim().split('\n').filter(Boolean).sort(),axiosInstalado:JSON.parse(fs.readFileSync(path.join(dir,'node_modules/axios/package.json'))).version});
}
module.exports={verificar,observar};
if(require.main===module){try{console.log('FP_ENTORNO_CANDIDATO_AXIOS_V1',JSON.stringify(observar(process.cwd(),process.env.FP_CANDIDATO_SOURCE_SHA,process.argv[2])));}catch{console.error('ENTORNO_CANDIDATO_NO_VERIFICADO');process.exitCode=1;}}
