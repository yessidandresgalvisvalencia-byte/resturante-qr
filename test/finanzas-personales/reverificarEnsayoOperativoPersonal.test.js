"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),fsp=require("node:fs/promises"),vm=require("node:vm"),crypto=require("node:crypto"),os=require("node:os"),path=require("node:path"),{spawnSync}=require("node:child_process"),T=require("../../modules/finanzas-personales/tools/respaldoPersonal"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),A=require("../../modules/finanzas-personales/services/archivoRespaldoPersonal.service"),L=require("../../modules/finanzas-personales/security/lectorRespaldoPersonal.service"),{origen}=require("./helpers/respaldoPersonalFake"),{u,id}=require("./helpers/tarjetaPersistenciaFake");
const uri="mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef",hash="a".repeat(64),ruta=require.resolve("../../modules/finanzas-personales/tools/respaldoPersonal"),env={PERSONAL_BACKUP_DIR:"/privado",PERSONAL_BACKUP_ENSAYO_URI:uri},codigo=e=>e.code==="RESPALDO_OPERATIVO_RECHAZADO"&&!e.message.includes("PRIVADO");
function cargar({contenido=JSON.stringify({username:"lector",password:"PRIVADO_SINTETICO_1234"}),meta={},cambia=false,extra=false,fallo=false,claveError=false}={}){
 const raws={3:crypto.randomBytes(32),4:Buffer.from(contenido)},buffers=[],cerrados=[],calls=[];let estadisticas=0,authObservada;
 const f={...fs,fstatSync(fd){if(fd===3&&claveError)throw Error("PRIVADO");if(fd===4)estadisticas++;return{isFile:()=>true,uid:process.getuid(),mode:0o100600,nlink:1,size:raws[fd].length,dev:1,ino:fd,mtimeMs:1,ctimeMs:cambia&&estadisticas>1?2:1,...(fd===4?meta:{})};},readSync(fd,b,off,n,pos){buffers.push(b);if(extra&&fd===4&&pos===raws[fd].length)return 1;return raws[fd].copy(b,off,pos,pos+n);},closeSync(fd){cerrados.push(fd);}};
 const modulo={exports:{}},archivo={...A,async verificarEnsayoArchivado(op){calls.push({uri:op.uri,sha256:op.sha256,directorio:op.directorio,presupuestoMs:op.presupuestoMs,limiteMonotonicoMs:op.limiteMonotonicoMs,auth:{...op.auth},clave:Buffer.from(op.clave)});authObservada=op.auth;if(fallo)throw Error("PRIVADO");return{version:"FP_VERIFICACION_ENSAYO_RESTAURADO_V1",habilitaProduccion:false};}};
 vm.runInNewContext(fs.readFileSync(ruta,"utf8"),{module:modulo,Buffer,URL,process,require:n=>n==="node:fs"?f:n==="../services/archivoRespaldoPersonal.service"?archivo:n==="../services/respaldoFinancieroPersonal.service"?B:n==="../security/lectorRespaldoPersonal.service"?L:require("node:module").createRequire(ruta)(n)});
 return{...modulo.exports,calls,buffers,cerrados,auth:()=>authObservada};
}
test("comando cerrado exige SHA exacto y destino aislado, nunca habilita restaurar/promover",()=>{
 assert.deepEqual(T.configuracion(["reverificar-ensayo",hash],env),{modo:"reverificar-ensayo",sha256:hash,directorio:"/privado",uri,presupuestoMs:60000});
 for(const args of [["reverificar-ensayo"],["reverificar-ensayo","../x"],["reverificar-ensayo",hash,"extra"],["promover",hash],["restaurar",hash]])assert.throws(()=>T.configuracion(args,env));
 for(const cambio of [{NODE_ENV:"production"},{PERSONAL_BACKUP_ENSAYO_URI:uri+"?tls=false"},{PERSONAL_BACKUP_ENSAYO_URI:"mongodb://127.0.0.1:27017/base"},{PERSONAL_BACKUP_DIR:"relativo"}])assert.throws(()=>T.configuracion(["reverificar-ensayo",hash],{...env,...cambio}));
});
test("fd3/fd4 separados entregan llave y credencial al archivo sin poner secretos en argumentos",async()=>{
 const t=cargar(),r=await t.main(["reverificar-ensayo",hash],env);assert.equal(r.habilitaProduccion,false);assert.deepEqual(t.cerrados,[3,4]);assert.equal(t.calls.length,1);assert.equal(t.calls[0].presupuestoMs,60000);assert.equal(typeof t.calls[0].limiteMonotonicoMs,"number");assert.equal(t.calls[0].auth.username,"lector");assert.equal(t.calls[0].auth.password,"PRIVADO_SINTETICO_1234");assert.ok(t.buffers.every(b=>b.every(v=>v===0)));assert.equal(t.auth().username,"");assert.equal(t.auth().password,"");
});
test("credencial insegura, modificada o con formato abierto no consulta archivo ni Mongo",async()=>{
 for(const opciones of [{meta:{mode:0o100644}},{meta:{nlink:2}},{meta:{uid:process.getuid()+1}},{meta:{isFile:()=>false}},{meta:{size:4097}},{cambia:true},{extra:true},{contenido:"{"},{contenido:JSON.stringify({username:"lector",password:"corta"})},{contenido:JSON.stringify({username:"lector",password:"PRIVADO_SINTETICO_1234",db:"otra"})}]){
 const t=cargar(opciones);await assert.rejects(t.main(["reverificar-ensayo",hash],env),codigo);assert.equal(t.calls.length,0);assert.deepEqual(t.cerrados,[3,4]);assert.ok(t.buffers.every(b=>b.every(v=>v===0)));
 }
});
test("fallo de archivo o de llave cierra descriptores y no imprime la credencial",async()=>{
 for(const opciones of [{fallo:true},{claveError:true}]){const t=cargar(opciones);await assert.rejects(t.main(["reverificar-ensayo",hash],env),codigo);assert.ok(t.cerrados.includes(3));assert.ok(t.cerrados.includes(4));assert.ok(t.buffers.every(b=>b.every(v=>v===0)));if(t.auth())assert.equal(t.auth().password,"");}
});
test("alcance vacío o duplicado y privilegios en otro recurso fallan sin certificación",()=>{
 const base="ensayo",s={ok:1,authInfo:{authenticatedUsers:[{user:"lector",db:base}],authenticatedUserRoles:[{role:"read",db:base}],authenticatedUserPrivileges:[{resource:{db:base,collection:""},actions:["find","listIndexes","listCollections"]}]}};
 for(const cols of [[],["a","a"],[""]])assert.throws(()=>L.validarLectura(s,base,cols));assert.equal(L.validarLectura(s,base,["a"]).certificaSegregacionIndependiente,false);
});
test("archivo inseguro o no autenticado falla antes de construir cliente Mongo",async t=>{
 const dir=await fsp.mkdtemp(path.join(os.tmpdir(),"fp-verificar-cli-"));await fsp.chmod(dir,0o700);t.after(()=>fsp.rm(dir,{recursive:true,force:true}));const file=path.join(dir,hash+".gruk-backup");await fsp.writeFile(file,Buffer.from("PRIVADO"),{mode:0o600});
 await assert.rejects(A.verificarEnsayoArchivado({directorio:dir,sha256:hash,clave:crypto.randomBytes(32),uri}),e=>e.code==="ARCHIVO_RESPALDO_NO_VERIFICADO");assert.equal((await fsp.readFile(file)).toString(),"PRIVADO");
 await fsp.chmod(file,0o644);await assert.rejects(A.verificarEnsayoArchivado({directorio:dir,sha256:hash,clave:crypto.randomBytes(32),uri}));
});
test("CLI real con descriptores heredados rechaza archivo inválido sin exponer secretos",async t=>{
 const dir=await fsp.mkdtemp(path.join(os.tmpdir(),"fp-verificar-proceso-"));await fsp.chmod(dir,0o700);t.after(()=>fsp.rm(dir,{recursive:true,force:true}));
 const llave=path.join(dir,"llave"),cred=path.join(dir,"credencial");await fsp.writeFile(llave,crypto.randomBytes(32),{mode:0o600});await fsp.writeFile(cred,JSON.stringify({username:"lector",password:"PRIVADO_SINTETICO_1234"}),{mode:0o600});await fsp.writeFile(path.join(dir,hash+".gruk-backup"),"PRIVADO",{mode:0o600});
 const a=fs.openSync(llave,"r"),b=fs.openSync(cred,"r");try{const r=spawnSync(process.execPath,[ruta,"reverificar-ensayo",hash],{env:{PERSONAL_BACKUP_DIR:dir,PERSONAL_BACKUP_ENSAYO_URI:uri},stdio:["ignore","pipe","pipe",a,b],encoding:"utf8",timeout:15000});assert.equal(r.status,1);assert.equal(r.stdout,"");assert.doesNotMatch(r.stderr,/PRIVADO|mongodb:|password|\/tmp\//);}finally{fs.closeSync(a);fs.closeSync(b);}
});
