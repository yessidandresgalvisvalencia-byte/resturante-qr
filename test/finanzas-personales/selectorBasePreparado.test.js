"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),P=path.join(root,'modules/finanzas-personales/evidencias/SELECTOR_BASE_R355.patch'),D=require('../../modules/finanzas-personales/evidencias/SELECTOR_BASE_R355.json'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function preparado(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fp-selector-base-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));fs.mkdirSync(path.join(dir,'public'));
 const original=fs.readFileSync(path.join(root,'public/finanzas-personales.html')),hash=sha(original);assert.ok([D.sha256Fuente,D.sha256Candidato].includes(hash),'HTML fuera de perfil literal');
 const file=path.join(dir,'public/finanzas-personales.html');fs.writeFileSync(file,original);
 if(hash===D.sha256Candidato)cp.execFileSync('git',['apply','--reverse','--no-index',P],{cwd:dir});
 const fuente=fs.readFileSync(file);assert.equal(sha(fuente),D.sha256Fuente,'Fuente histórica no reconstruida');
 cp.execFileSync('git',['apply','--no-index',P],{cwd:dir});const html=fs.readFileSync(file,'utf8');assert.equal(sha(html),D.sha256Candidato);
 assert.deepEqual(fs.readFileSync(path.join(root,'public/finanzas-personales.html')),original,'Origen alterado');return{dir,html,fuente:fuente.toString()};
}
test('parche preparado conserva todo el HTML financiero desde autenticación y contratos de scripts',t=>{const {html,fuente}=preparado(t);const inicio='<section id="auth"';assert.equal(html.slice(html.indexOf(inicio)),fuente.slice(fuente.indexOf(inicio)));for(const id of ['choosePersonal','chooseBusiness','businessLogin','businessSignup','businessOptions'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);assert.equal(D.aplicado,false);});
test('selector preparado conserva accesibilidad y adaptación de base sin duplicar bloque',t=>{const {html}=preparado(t);assert.match(html,/aria-controls="businessOptions"/);assert.match(html,/@media\(max-width:700px\)/);assert.match(html,/@media\(prefers-reduced-motion:reduce\)/);assert.equal((html.match(/id="productChooser"/g)||[]).length,1);assert.ok(html.includes('Organiza tu dinero, patrimonio, compromisos y decisiones financieras.'));});
test('parche no se aplica silenciosamente sobre fuente diferente',t=>{const {dir}=preparado(t);const r=cp.spawnSync('git',['apply','--check','--no-index',P],{cwd:dir,encoding:'utf8'});assert.notEqual(r.status,0);});
test('HTML servido contiene selector aplicado literal, no sólo candidato en fixture',()=>{assert.equal(sha(fs.readFileSync(path.join(root,'public/finanzas-personales.html'))),D.sha256Candidato);});
