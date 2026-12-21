"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs/promises"),sync=require("node:fs"),os=require("node:os"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto"),{spawnSync}=require("node:child_process");
const T=require("../../modules/finanzas-personales/tools/respaldoPersonal"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),A=require("../../modules/finanzas-personales/services/archivoRespaldoPersonal.service"),{origen}=require("./helpers/respaldoPersonalFake"),{u,id}=require("./helpers/tarjetaPersistenciaFake");
const ruta=path.resolve(__dirname,"../../modules/finanzas-personales/tools/respaldoPersonal.js"),base="gruk_v81_test_backup_cli",env=()=>({PERSONAL_BACKUP_DIR:"/destino_privado",PERSONAL_BACKUP_DB:base,PERSONAL_BACKUP_MONGO_URI:"mongodb://lector:secreto@127.0.0.1:27018/"+base,PERSONAL_BACKUP_RETENER_HASTA:new Date(Date.now()+86400000).toISOString()});
const estado=()=>({ok:1,authInfo:{authenticatedUsers:[{user:"lector",db:base}],authenticatedUserRoles:[{role:"read",db:base}],authenticatedUserPrivileges:[{resource:{db:base,collection:""},actions:["find","listIndexes","listCollections"]}]}}),codigo=e=>e.code==="RESPALDO_OPERATIVO_RECHAZADO"&&!e.message.includes("privado_secreto");
async function caso(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),"fp-cli-sintetico-"));await fs.chmod(dir,0o700);t.after(()=>fs.rm(dir,{recursive:true,force:true}));const clave=crypto.randomBytes(32),o=origen({deuda:{_id:id,usuarioId:u,saldoMinor:100},control:{_id:u,secuencia:0,hashActual:"0".repeat(64),revisionCompatibilidad:1}});return{dir,clave,o};}
test("contrato cerrado de comandos y configuración no reutiliza conexión de aplicación",()=>{
 const e=env();assert.equal(T.configuracion(["verificar","a".repeat(64)],{PERSONAL_BACKUP_DIR:e.PERSONAL_BACKUP_DIR}).modo,"verificar");assert.equal(T.configuracion(["capturar","--confirmar-captura"],e).base,base);
 for(const args of [[],["capturar"],["restaurar"],["borrar"],["verificar","../x"],["verificar","A".repeat(64)],["verificar","a".repeat(64),"extra"]])assert.throws(()=>T.configuracion(args,e),codigo);
 for(const cambio of [{PERSONAL_BACKUP_DIR:"relativo"},{PERSONAL_BACKUP_DB:"admin"},{PERSONAL_BACKUP_DB:""},{PERSONAL_MONGO_URI:e.PERSONAL_BACKUP_MONGO_URI},{PERSONAL_MONGO_PROVISION_URI:e.PERSONAL_BACKUP_MONGO_URI},{PERSONAL_BACKUP_RETENER_HASTA:"ayer"},{PERSONAL_BACKUP_RETENER_HASTA:new Date(Date.now()-1000).toISOString()}])assert.throws(()=>T.configuracion(["capturar","--confirmar-captura"],{...e,...cambio}),codigo);
});
test("URI rechaza destinos ambiguos y TLS degradado; acepta SRV y ensayo local explícitos",()=>{
 const e=env();for(const uri of ["mongodb://externo:27018/"+base,"mongodb://127.0.0.1:27017/"+base,"mongodb+srv://host/otra",e.PERSONAL_BACKUP_MONGO_URI+"?tls=false",e.PERSONAL_BACKUP_MONGO_URI+"?tlsInsecure=false",e.PERSONAL_BACKUP_MONGO_URI+"#x"]){assert.throws(()=>T.configuracion(["capturar","--confirmar-captura"],{...e,PERSONAL_BACKUP_MONGO_URI:uri}));}
 assert.equal(T.configuracion(["capturar","--confirmar-captura"],{...e,PERSONAL_BACKUP_MONGO_URI:"mongodb+srv://lector:secreto@ensayo.invalid/"+base+"?tls=true"}).modo,"capturar");
});
test("credencial de captura exige privilegios efectivos de lectura y cobertura completa",()=>{
 assert.equal(T.validarLectura(estado(),base,B.COLECCIONES).soloLectura,true);const lectura=estado();lectura.authInfo.authenticatedUserPrivileges[0].actions.push("listSearchIndexes");assert.equal(T.validarLectura(lectura,base,B.COLECCIONES).soloLectura,true);
 const malos=[null,{ok:0},estado(),estado(),estado(),estado(),estado(),estado()];
 malos[2].authInfo.authenticatedUserPrivileges[0].actions.push("insert");malos[3].authInfo.authenticatedUserPrivileges[0].resource.db="";malos[4].authInfo.authenticatedUserPrivileges[0].resource={anyResource:true};malos[5].authInfo.authenticatedUserPrivileges[0].actions=["find"];malos[6].authInfo.authenticatedUserPrivileges[0].resource.collection=B.COLECCIONES[0];malos[7].authInfo.authenticatedUsers=[{}];
 for(const x of malos)assert.throws(()=>T.validarLectura(x,base,B.COLECCIONES),codigo);
 for(const action of ["update","remove","dropCollection","createIndex","grantRole","anyAction","accionNueva"]){const s=estado();s.authInfo.authenticatedUserPrivileges.push({resource:{db:base,collection:"otra"},actions:[action]});assert.throws(()=>T.validarLectura(s,base,B.COLECCIONES),codigo);}
});
function cargar(c,{status=estado(),fallo,meta={}}={}){
 let buffers=[],cerradas=0,conexiones=0,cierres=0;
 const f={...sync,fstatSync(fd){assert.equal(fd,3);return{isFile:()=>true,uid:process.getuid(),size:32,nlink:1,mode:0o100600,dev:1,ino:2,mtimeMs:1,ctimeMs:1,...meta};},readSync(fd,b,off,n,pos){assert.equal(fd,3);buffers.push(b);return c.clave.copy(b,off,pos,pos+n);},closeSync(fd){assert.equal(fd,3);cerradas++;}};
 class Client{async connect(){conexiones++;if(fallo==="connect")throw Error("privado_secreto");}db(n){assert.equal(n,base);const d=c.o.cliente.db(n);return{...d,async command(q){assert.equal(JSON.stringify(q),JSON.stringify({connectionStatus:1,showPrivileges:true}));if(fallo==="privilegios")throw Error("privado_secreto");return status;}};}startSession(){return c.o.cliente.startSession();}async close(){cierres++;if(fallo==="close")throw Error("privado_secreto");}}
 const modulo={exports:{}};vm.runInNewContext(sync.readFileSync(ruta,"utf8"),{module:modulo,require:n=>n==="node:fs"?f:n==="mongoose"?{mongo:{MongoClient:Client}}:n==="../security/lectorRespaldoPersonal.service"?require("../../modules/finanzas-personales/security/lectorRespaldoPersonal.service"):n==="../services/archivoRespaldoPersonal.service"?A:n==="../services/respaldoFinancieroPersonal.service"?B:require("node:module").createRequire(ruta)(n),Buffer,process,URL});
 return{...modulo.exports,inspeccion:()=>({buffers,cerradas,conexiones,cierres})};
}
test("captura operativa verifica rol, archiva realmente, cierra una vez fd3 y borra búfer de llave",async t=>{
 const c=await caso(t),tool=cargar(c),r=await tool.main(["capturar","--confirmar-captura"],{...env(),PERSONAL_BACKUP_DIR:c.dir});assert.equal(r.verificado,true);assert.equal(r.colecciones,68);assert.equal((await fs.readdir(c.dir)).length,1);const x=tool.inspeccion();assert.equal(x.cerradas,1);assert.equal(x.conexiones,1);assert.equal(x.cierres,1);assert.ok(x.buffers.every(b=>b.every(v=>v===0)));assert.equal(c.o.sesiones(),1);
});
test("privilegios inseguros o consulta fallida impiden incluso captura; cierre fallido no confirma",async t=>{
 for(const fallo of ["connect","privilegios","unsafe","close"]){const c=await caso(t),s=estado();if(fallo==="unsafe")s.authInfo.authenticatedUserPrivileges[0].actions.push("remove");const tool=cargar(c,{status:s,fallo});await assert.rejects(tool.main(["capturar","--confirmar-captura"],{...env(),PERSONAL_BACKUP_DIR:c.dir}),codigo);assert.equal(tool.inspeccion().cierres,1);assert.equal(tool.inspeccion().cerradas,1);assert.ok(tool.inspeccion().buffers.every(b=>b.every(v=>v===0)));if(fallo!=="close"){assert.equal(c.o.sesiones(),0);assert.deepEqual(await fs.readdir(c.dir),[]);}else assert.equal((await fs.readdir(c.dir)).length,1);}
});
test("descriptor de llave inseguro falla antes de conectar y no se interpreta como variable de entorno",async t=>{
 for(const meta of [{size:31},{size:33},{mode:0o100644},{nlink:2},{isFile:()=>false},{uid:process.getuid()+1}]){const c=await caso(t),tool=cargar(c,{meta});await assert.rejects(tool.main(["capturar","--confirmar-captura"],{...env(),PERSONAL_BACKUP_DIR:c.dir}),codigo);assert.equal(tool.inspeccion().conexiones,0);assert.equal(tool.inspeccion().cerradas,1);}
});
test("CLI offline real verifica con fd heredado, emite solo recibo y rechaza llave/argumentos sin secretos",async t=>{
 const c=await caso(t),captura=await B.crearRespaldo({cliente:c.o.cliente,base,clave:c.clave,retenerHasta:env().PERSONAL_BACKUP_RETENER_HASTA}),r=await A.archivarRespaldo({directorio:c.dir,archivo:captura.archivo,clave:c.clave}),llaves=await caso(t),keyFile=path.join(llaves.dir,"llave-sintetica");await fs.writeFile(keyFile,c.clave,{mode:0o600});
 const ejecutar=args=>{const fd=sync.openSync(keyFile,"r");try{return spawnSync(process.execPath,[ruta,...args],{env:{PERSONAL_BACKUP_DIR:c.dir},stdio:["ignore","pipe","pipe",fd],encoding:"utf8",timeout:15000});}finally{sync.closeSync(fd);}};
 const ok=ejecutar(["verificar",r.sha256]);assert.equal(ok.status,0,ok.stderr);assert.equal(JSON.parse(ok.stdout).verificado,true);assert.equal(ok.stderr,"");
 await fs.writeFile(keyFile,crypto.randomBytes(32));for(const args of [["verificar",r.sha256],["verificar","privado_secreto"],["restaurar"]]){const mal=ejecutar(args);assert.equal(mal.status,1);assert.equal(mal.stdout,"");assert.doesNotMatch(mal.stderr,/privado_secreto|mongodb:|\/tmp\//);}
 assert.deepEqual(await fs.readFile(path.join(c.dir,r.sha256+".gruk-backup")),captura.archivo);
});
