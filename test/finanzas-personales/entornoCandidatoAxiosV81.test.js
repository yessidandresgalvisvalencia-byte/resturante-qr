"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const E=require('../../modules/finanzas-personales/compatibilidad/entornoCandidatoAxiosV81.cjs'),root=path.resolve(__dirname,'../..');
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fp-witness-')),git=(...a)=>cp.execFileSync('git',['-C',dir,...a],{encoding:'utf8',stdio:['ignore','pipe','pipe']});for(const f of ['package.json','package-lock.json'])fs.copyFileSync(path.join(root,f),path.join(dir,f));{const p=path.join(dir,'package-lock.json'),n=require('../../modules/finanzas-personales/compatibilidad/lockBaseParcheAisladoV81.cjs').normalizar(fs.readFileSync(p));if(n)fs.writeFileSync(p,n.bytes);}if(JSON.parse(fs.readFileSync(path.join(dir,'package.json'))).dependencies.axios==='1.23.0')git('apply','--reverse',path.join(root,'modules/finanzas-personales/evidencias/AXIOS_123_CANDIDATO_R341.patch'));fs.writeFileSync(path.join(dir,'fuente.txt'),'original');git('init','-q');git('add','.');git('-c','user.name=Fixture Personal','-c','user.email=fixture@example.invalid','commit','-qm','fixture sintetica','--no-gpg-sign');const sha=git('rev-parse','HEAD').trim();git('apply',path.join(root,'modules/finanzas-personales/evidencias/AXIOS_123_CANDIDATO_R341.patch'));fs.mkdirSync(path.join(dir,'node_modules/axios'),{recursive:true});fs.writeFileSync(path.join(dir,'node_modules/axios/package.json'),JSON.stringify({version:'1.23.0'}));return{dir,sha};}
test('PRE y POST vinculan mismo delta y fuente, sin certificar binario o prueba',t=>{const x=fixture();t.after(()=>fs.rmSync(x.dir,{recursive:true,force:true}));const antes=fs.readFileSync(path.join(x.dir,'package-lock.json'));for(const fase of ['PRE','POST']){const r=E.observar(x.dir,x.sha,fase);assert.equal(r.shaFuente,x.sha);assert.equal(r.certificaBinario,false);assert.equal(r.certificaPruebas,false);assert.equal(r.autorizaProduccion,false);}assert.deepEqual(fs.readFileSync(path.join(x.dir,'package-lock.json')),antes);});
for(const caso of ['sha','manifest','lock','runtime','fuente','fase'])test('rechaza entorno alterado sin corregirlo: '+caso,t=>{const x=fixture();t.after(()=>fs.rmSync(x.dir,{recursive:true,force:true}));let sha=x.sha,fase='POST';if(caso==='sha')sha='0'.repeat(40);if(caso==='fase')fase='OTRA';if(caso==='manifest')fs.appendFileSync(path.join(x.dir,'package.json'),' ');if(caso==='lock')fs.appendFileSync(path.join(x.dir,'package-lock.json'),' ');if(caso==='runtime')fs.writeFileSync(path.join(x.dir,'node_modules/axios/package.json'),'{"version":"1.20.0"}');if(caso==='fuente')fs.writeFileSync(path.join(x.dir,'fuente.txt'),'alterada');const antes=fs.readFileSync(path.join(x.dir,'package-lock.json'));assert.throws(()=>E.observar(x.dir,sha,fase));assert.deepEqual(fs.readFileSync(path.join(x.dir,'package-lock.json')),antes);});

test('CLI falla con código seguro sin afirmar test aprobado',t=>{const x=fixture();t.after(()=>fs.rmSync(x.dir,{recursive:true,force:true}));const r=cp.spawnSync(process.execPath,[path.join(root,'modules/finanzas-personales/compatibilidad/entornoCandidatoAxiosV81.cjs'),'POST'],{cwd:x.dir,env:{...process.env,FP_CANDIDATO_SOURCE_SHA:'0'.repeat(40)},encoding:'utf8'});assert.equal(r.status,1);assert.equal(r.stdout,'');assert.equal(r.stderr.trim(),'ENTORNO_CANDIDATO_NO_VERIFICADO');});

test('parche aplicado exige fuente exacta y checkout limpio, también en POST',t=>{const x=fixture();t.after(()=>fs.rmSync(x.dir,{recursive:true,force:true}));const git=(...a)=>cp.execFileSync('git',['-C',x.dir,...a],{encoding:'utf8'});git('add','package.json','package-lock.json');git('-c','user.name=Fixture Personal','-c','user.email=fixture@example.invalid','commit','-qm','aplicacion sintetica','--no-gpg-sign');const sha=git('rev-parse','HEAD').trim();for(const fase of ['PRE','POST']){const r=E.observar(x.dir,sha,fase);assert.equal(r.perfilFuente,'PARCHE_APLICADO_CHECKOUT_LIMPIO');assert.deepEqual(r.rutasModificadas,[]);assert.equal(r.hashesFuente.lock,r.hashes.lockCandidato);assert.equal(r.autorizaProduccion,false);}fs.writeFileSync(path.join(x.dir,'fuente.txt'),'alterada');assert.throws(()=>E.observar(x.dir,sha,'POST'));});
function fixtureBase(t){
 const x=fixture();t.after(()=>fs.rmSync(x.dir,{recursive:true,force:true}));
 const git=(...a)=>cp.execFileSync('git',['-C',x.dir,...a],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
 git('add','package.json','package-lock.json');git('-c','user.name=Fixture Personal','-c','user.email=fixture@example.invalid','commit','-qm','baseline aplicada sintetica','--no-gpg-sign');
 x.sha=git('rev-parse','HEAD').trim();
 git('apply',path.join(root,'modules/finanzas-personales/evidencias/LOCK_BASE_CANDIDATO_R356.patch'));
 for(const [n,version]of Object.entries(require('../../modules/finanzas-personales/compatibilidad/perfilLockBaseV81.json').versiones)){
  fs.mkdirSync(path.join(x.dir,'node_modules',n),{recursive:true});
  fs.writeFileSync(path.join(x.dir,'node_modules',n,'package.json'),JSON.stringify({version}));
 }
 return x;
}
test('lock base PRE/POST demuestra fuente aplicada, delta único y ambos runtimes sin mutar bytes',t=>{
 const x=fixtureBase(t),antes=fs.readFileSync(path.join(x.dir,'package-lock.json'));
 for(const fase of ['PRE','POST']){
  const r=E.observar(x.dir,x.sha,fase,'LOCK_BASE_R356');
  assert.equal(r.perfilFuente,'LOCK_BASE_TEMPORAL_CHECKOUT_APLICADO');
  assert.deepEqual(r.rutasModificadas,['package-lock.json']);
  assert.deepEqual(r.runtimesBase,{joi:'18.3.2','follow-redirects':'1.16.3'});
  assert.equal(r.conciliacionBase.baselineSha256,r.hashesFuente.lock);
  assert.equal(r.conciliacionBase.candidatoSha256,require('node:crypto').createHash('sha256').update(antes).digest('hex'));
  assert.equal(r.certificaPruebas,false);assert.equal(r.autorizaProduccion,false);
 }
 assert.deepEqual(fs.readFileSync(path.join(x.dir,'package-lock.json')),antes);
 assert.throws(()=>E.observar(x.dir,x.sha,'PRE'),'Perfil Axios no admite lock base sin opt-in explícito');
});
for(const caso of ['joi','follow-redirects','faltante','symlink','lock','fuente','perfil','sha','fase'])test('lock base rechaza alteración antes o después sin reparar: '+caso,t=>{
 const x=fixtureBase(t),file=path.join(x.dir,'node_modules/joi/package.json');let perfil='LOCK_BASE_R356',sha=x.sha,fase='POST';
 if(['joi','follow-redirects'].includes(caso))fs.writeFileSync(path.join(x.dir,'node_modules',caso,'package.json'),'{"version":"0.0.0"}');
 if(caso==='faltante')fs.unlinkSync(file);
 if(caso==='symlink'){fs.renameSync(file,file+'.real');fs.symlinkSync(file+'.real',file);}
 if(caso==='lock')fs.appendFileSync(path.join(x.dir,'package-lock.json'),' ');
 if(caso==='fuente')fs.appendFileSync(path.join(x.dir,'fuente.txt'),'alterada');
 if(caso==='perfil')perfil='OTRO';if(caso==='sha')sha='0'.repeat(40);if(caso==='fase')fase='OTRA';
 const antes=fs.readFileSync(path.join(x.dir,'package-lock.json'));
 assert.throws(()=>E.observar(x.dir,sha,fase,perfil));
 assert.deepEqual(fs.readFileSync(path.join(x.dir,'package-lock.json')),antes);
});
test('CLI lock base exige perfil explícito y conserva flags de no certificación',t=>{
 const x=fixtureBase(t),cli=path.join(root,'modules/finanzas-personales/compatibilidad/entornoCandidatoAxiosV81.cjs');
 const run=perfil=>cp.spawnSync(process.execPath,[cli,'PRE'],{cwd:x.dir,env:{...process.env,FP_CANDIDATO_SOURCE_SHA:x.sha,FP_CANDIDATO_PERFIL:perfil},encoding:'utf8'});
 const ok=run('LOCK_BASE_R356');assert.equal(ok.status,0);assert.equal(ok.stderr,'');
 const r=JSON.parse(ok.stdout.slice(ok.stdout.indexOf('{')));assert.equal(r.autorizaProduccion,false);assert.equal(r.conciliacionBase.versiones.joi,'18.3.2');
 const bad=run('OTRO');assert.equal(bad.status,1);assert.equal(bad.stdout,'');assert.equal(bad.stderr.trim(),'ENTORNO_CANDIDATO_NO_VERIFICADO');
});
function fuenteBaseAplicada(t){const x=fixtureBase(t),git=(...a)=>cp.execFileSync('git',['-C',x.dir,...a],{encoding:'utf8',stdio:['ignore','pipe','pipe']});git('add','package-lock.json');git('-c','user.name=Fixture Personal','-c','user.email=fixture@example.invalid','commit','-qm','lock base aplicado sintetico','--no-gpg-sign');x.sha=git('rev-parse','HEAD').trim();x.git=git;return x;}
test('lock base aplicado exige checkout limpio, fuente literal y runtimes PRE/POST',t=>{const x=fuenteBaseAplicada(t);for(const fase of ['PRE','POST']){const r=E.observar(x.dir,x.sha,fase,'LOCK_BASE_R356');assert.equal(r.perfilFuente,'LOCK_BASE_APLICADO_CHECKOUT_LIMPIO');assert.deepEqual(r.rutasModificadas,[]);assert.equal(r.hashesFuente.lock,r.conciliacionBase.candidatoSha256);assert.equal(r.autorizaProduccion,false);assert.deepEqual(r.runtimesBase,{joi:'18.3.2','follow-redirects':'1.16.3'});}});
for(const caso of ['joi','follow-redirects','fuente','lock','perfil'])test('POST aplicado bloquea drift tras PRE aprobado: '+caso,t=>{const x=fuenteBaseAplicada(t);E.observar(x.dir,x.sha,'PRE','LOCK_BASE_R356');let perfil='LOCK_BASE_R356';if(['joi','follow-redirects'].includes(caso))fs.writeFileSync(path.join(x.dir,'node_modules',caso,'package.json'),'{"version":"0.0.0"}');if(caso==='fuente')fs.appendFileSync(path.join(x.dir,'fuente.txt'),'CAMBIO');if(caso==='lock')fs.appendFileSync(path.join(x.dir,'package-lock.json'),' ');if(caso==='perfil')perfil='AXIOS';const antes=fs.readFileSync(path.join(x.dir,'package-lock.json'));assert.throws(()=>E.observar(x.dir,x.sha,'POST',perfil));assert.deepEqual(fs.readFileSync(path.join(x.dir,'package-lock.json')),antes);});
test('SHA de commit consistente no autoriza fuente lock no literal',t=>{const x=fuenteBaseAplicada(t);fs.appendFileSync(path.join(x.dir,'package-lock.json'),' ');x.git('add','package-lock.json');x.git('-c','user.name=Fixture Personal','-c','user.email=fixture@example.invalid','commit','-qm','fuente no literal','--no-gpg-sign');const sha=x.git('rev-parse','HEAD').trim();assert.throws(()=>E.observar(x.dir,sha,'POST','LOCK_BASE_R356'));});
