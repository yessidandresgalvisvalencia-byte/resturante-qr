"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),{origen,destino,conDestino}=require("./helpers/respaldoPersonalFake"),{u,id}=require("./helpers/tarjetaPersistenciaFake"),{MongoClient,BSON}=require("mongoose").mongo;
const uri="mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef",guard="__gruk_restore_guard",q="__gruk_cuarentena_fin_identidades_personales";
async function copia(version=38){
 const o=origen({deuda:{_id:id,usuarioId:u,saldoMinor:100},control:{_id:u,secuencia:0,hashActual:"0".repeat(64),revisionCompatibilidad:1}});o.datos.set("fin_identidades_personales",[BSON.serialize({_id:"identidad_sintetica",email:"no-divulgar@example.invalid",passwordHash:"SECRETO_SINTETICO",tokenVersion:4})]);o.datos.set("fin_outbox_personal",[BSON.serialize({_id:"evento_sintetico",publicado:false})]);
 const clave=crypto.randomBytes(32),r=await B.crearRespaldo({cliente:o.cliente,base:"ensayo_sintetico",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()});let archivo=r.archivo;
 if(version!==38){const p=B.descifrar(archivo,clave);p.version=version;p.colecciones=p.colecciones.slice(0,version===37?67:53);archivo=B.cifrar(p,clave);}
 const d=destino();await conDestino(d,()=>B.restaurarEnEnsayo({uri,archivo,clave}));return{d,archivo,clave,version};
}
const foto=d=>JSON.stringify({rows:[...d.rows].map(([n,x])=>[n,x.map(b=>b.toString("hex"))]),indices:[...d.indices]});
async function verificar(f,flags={}){
 const {d}=f,calls=[];flags.calls=calls;let active=false,catalogos=0,lecturasIndice=0,snapshot,ends=0,cerrados=0,catalogosCerrados=0;const initial=foto(d);
 const db={async command(query){assert.deepEqual(query,{connectionStatus:1,showPrivileges:true});calls.push("privilegios");if(flags.privilegiosError)throw Error("SECRETO");return flags.privilegios??{ok:1,authInfo:{authenticatedUsers:[{user:"lector",db:"gruk_v81_restore_test_0123456789abcdef"}],authenticatedUserRoles:[{role:"read",db:"gruk_v81_restore_test_0123456789abcdef"}],authenticatedUserPrivileges:[{resource:{db:"gruk_v81_restore_test_0123456789abcdef",collection:""},actions:["find","listIndexes","listCollections"]}]}};},listCollections(query,opts){assert.deepEqual(query,{});assert.deepEqual(opts,{nameOnly:false,authorizedCollections:false,batchSize:1,maxTimeMS:5000});calls.push("catalogo");catalogos++;if(flags.catalogoError)throw Error("mongodb://SECRETO");return{async *[Symbol.asyncIterator](){const rows=[...d.rows.keys()].map(name=>({name,type:"collection",options:{},info:{uuid:d.catalogos.get(name)}}));if(flags.catalogoCambia&&catalogos>1)rows[0].info.uuid=new BSON.UUID();if(flags.vista)rows[1].type="view";for(const row of rows)yield row;},async close(){catalogosCerrados++;}};},collection(n){assert.ok(d.rows.has(n));return{listIndexes(opts){assert.deepEqual(opts,{batchSize:1,maxTimeMS:5000});calls.push("indices");lecturasIndice++;return{async *[Symbol.asyncIterator](){if(flags.indicesError)throw Error("SECRETO");const ix=d.indices.get(n).slice().sort((a,b)=>a.name.localeCompare(b.name));for(const row of flags.indicesCambian&&lecturasIndice>d.rows.size-1?ix.slice(0,1):ix)yield row;},async close(){}};},find(query,opts){assert.deepEqual(query,{});assert.equal(opts.raw,true);assert.equal(opts.maxTimeMS,5000);assert.equal(opts.limit,n===guard?2:5001);if(opts.session){assert.equal(active,true);assert.equal(opts.session,session);}else assert.equal(n,guard);calls.push("find:"+n);const source=opts.session?snapshot:d.rows;return{sort(order){assert.deepEqual(order,{_id:1});return this;},async toArray(){return(source.get(n)??[]).slice(0,opts.limit).map(b=>Buffer.from(b));},async *[Symbol.asyncIterator](){if(flags.lecturaError)throw Error("SECRETO");for(const raw of source.get(n)??[])yield flags.noRaw?{}:Buffer.from(raw);},async close(){cerrados++;if(flags.cursorError)throw Error("SECRETO");}};}};}};
 const session={async withTransaction(fn,opts){assert.deepEqual(opts,{readConcern:{level:"snapshot"},readPreference:"primary"});for(let i=0;i<(flags.retry?2:1);i++){active=true;snapshot=new Map([...d.rows].map(([n,x])=>[n,x.map(b=>Buffer.from(b))]));try{await fn();}finally{active=false;}}if(flags.guardiaCambia){const g=BSON.deserialize(d.rows.get(guard)[0]);g.restauracionMs++;d.rows.set(guard,[BSON.serialize(g)]);}},async endSession(){ends++;if(flags.sessionError)throw Error("SECRETO");}};
 const viejo=MongoClient.prototype.startSession;MongoClient.prototype.startSession=()=>session;
 let resultado;try{await conDestino({...d,db,close:async()=>{await d.close();if(flags.closeError)throw Error("SECRETO");}},async()=>{if(flags.archivado){
 const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),A=require("../../modules/finanzas-personales/services/archivoRespaldoPersonal.service"),dir=await fs.mkdtemp(path.join(os.tmpdir(),"fp-reverificar-sintetico-"));await fs.chmod(dir,0o700);
 try{const a=await A.archivarRespaldo({directorio:dir,archivo:f.archivo,clave:f.clave}),antes=await fs.readFile(path.join(dir,a.sha256+".gruk-backup"));resultado=await A.verificarEnsayoArchivado({directorio:dir,sha256:a.sha256,clave:f.clave,uri});assert.deepEqual(await fs.readFile(path.join(dir,a.sha256+".gruk-backup")),antes);}finally{await fs.rm(dir,{recursive:true,force:true});}
 }else resultado=await B.verificarEnsayoRestaurado({uri,archivo:f.archivo,clave:f.clave});});}finally{MongoClient.prototype.startSession=viejo;if(!flags.guardiaCambia)assert.equal(foto(d),initial);}
 return{resultado,calls,ends,cerrados,catalogosCerrados};
}
const rechazo=e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&e.message==="Ensayo restaurado no verificable; conservar archivo y destino en cuarentena";
test("restaurador real y reverificación snapshot V38 preservan BSON, índices y cuarentena",async()=>{
 const f=await copia(),antes=foto(f.d),r=await verificar(f);assert.equal(r.resultado.estado,"COINCIDE_CON_ARCHIVO_EN_CUARENTENA");assert.equal(r.resultado.privilegiosLecturaVerificados,true);assert.equal(r.resultado.versionRespaldo,38);assert.equal(r.resultado.revisionOutbox.version,"FP_REVISION_OUTBOX_RESTAURADA_V1");assert.equal(r.resultado.revisionOutbox.eventos,1);assert.equal(r.resultado.revisionOutbox.eventosInvalidos,1);assert.equal(r.resultado.revisionOutbox.autorizaRepublicar,false);assert.equal(r.resultado.colecciones,68);assert.equal(r.resultado.archivoHash,crypto.createHash("sha256").update(f.archivo).digest("hex"));assert.equal(r.ends,1);assert.equal(r.cerrados,70);assert.equal(r.catalogosCerrados,2);for(const k of ["habilitaProduccion","certificaIntegridadFinanciera","certificaEstadoOperativo","certificaRpoProduccion","certificaCustodiaIndependiente"])assert.equal(r.resultado[k],false);assert.doesNotMatch(JSON.stringify(r.resultado),/SECRETO|example|tokenVersion/);assert.equal(foto(f.d),antes);
});
test("formatos V36 y V37 conservan manifiesto exacto sin inventar colecciones",async()=>{
 for(const version of [36,37]){const f=await copia(version),r=await verificar(f);assert.equal(r.resultado.versionRespaldo,version);assert.equal(r.resultado.colecciones,version===36?53:67);assert.equal(r.resultado.habilitaProduccion,false);}
});
test("documento cambiado, faltante, extra o orden distinto falla sin reparación",async()=>{
 for(const tipo of ["cambiado","faltante","extra","orden"]){const f=await copia(),n="fin_movimientos",rows=f.d.rows.get(n);if(tipo==="cambiado"){const x=BSON.deserialize(rows[0]);x.monto=101;rows[0]=BSON.serialize(x);}if(tipo==="faltante")f.d.rows.set(n,[]);if(tipo==="extra")rows.push(BSON.serialize({_id:"extra"}));if(tipo==="orden"){const a=BSON.serialize({_id:"a"}),b=BSON.serialize({_id:"b"});f.d.rows.set(n,[b,a]);}await assert.rejects(verificar(f),rechazo);}
});
test("guard incompleto, otro archivo, duplicado o falsa aprobación no habilitan ensayo",async()=>{
 for(const tipo of ["incompleto","hash","extra","aprobado","mapa","habilita"]){const f=await copia(),g=BSON.deserialize(f.d.rows.get(guard)[0]);if(tipo==="incompleto")g.estado="INCOMPLETO";if(tipo==="hash")g.archivoHash="f".repeat(64);if(tipo==="aprobado")g.estado="APROBADO";if(tipo==="mapa")g.cuarentena=[];if(tipo==="habilita")g.habilitaProduccion=true;f.d.rows.set(guard,[BSON.serialize(g)]);if(tipo==="extra")f.d.rows.get(guard).push(BSON.serialize({...g,_id:"otra"}));await assert.rejects(verificar(f),rechazo);}
});
test("namespace faltante, activo o extra, vista e índices alterados rechazan",async()=>{
 for(const tipo of ["falta","activo","extra","vista","indice","ttl"]){const f=await copia();if(tipo==="falta"){f.d.rows.delete(q);f.d.indices.delete(q);}if(tipo==="activo")f.d.rows.set("fin_identidades_personales",[]);if(tipo==="extra")f.d.rows.set("fuera_del_manifiesto",[]);if(tipo==="indice")f.d.indices.set(q,[{name:"_id_",key:{_id:1}}]);if(tipo==="ttl")f.d.indices.get(q).push({name:"ttl",key:{fecha:1},expireAfterSeconds:0});await assert.rejects(verificar(f,{vista:tipo==="vista"}),rechazo);}
});
test("cambio posterior de UUID, índices o guardia impide emitir resultado",async()=>{
 for(const flags of [{catalogoCambia:true},{indicesCambian:true},{guardiaCambia:true}])await assert.rejects(verificar(await copia(),flags),rechazo);
});
test("permisos, lectura, cursores y cierres fallidos son genéricos y no reparan",async()=>{
 for(const flags of [{catalogoError:true},{indicesError:true},{lecturaError:true},{noRaw:true},{cursorError:true},{sessionError:true},{closeError:true}])await assert.rejects(verificar(await copia(),flags),rechazo);
});
test("reintento transaccional no acumula contadores ni abandona recursos",async()=>{
 const f=await copia(),r=await verificar(f,{retry:true});assert.equal(r.resultado.documentos,B.descifrar(f.archivo,f.clave).colecciones.reduce((n,c)=>n+c.documentos.length,0));assert.equal(r.ends,1);assert.equal(r.cerrados,139);assert.equal(r.catalogosCerrados,2);
});
test("destinos no aislados o archivo no autenticado se rechazan antes de conectar",async()=>{
 const f=await copia(),n=f.d.conexiones();await conDestino(f.d,async()=>{
 for(const u of ["mongodb://127.0.0.1:27017/base","mongodb://servidor:27018/gruk_v81_restore_test_0123456789abcdef",uri+"?tls=false"])await assert.rejects(B.verificarEnsayoRestaurado({uri:u,archivo:f.archivo,clave:f.clave}));
 await assert.rejects(B.verificarEnsayoRestaurado({uri,archivo:f.archivo,clave:crypto.randomBytes(32)}));});assert.equal(f.d.conexiones(),n);
});
test("exceso de documentos en destino no recorta ni borra para aparentar coincidencia",async()=>{
 const f=await copia();f.d.rows.set("fin_movimientos",Array.from({length:5001},(_,i)=>BSON.serialize({_id:String(i)})));await assert.rejects(verificar(f),rechazo);assert.equal(f.d.rows.get("fin_movimientos").length,5001);
});

test("permisos efectivos inseguros o incompletos bloquean antes de catálogo/documentos/snapshot",async()=>{
 const base="gruk_v81_restore_test_0123456789abcdef",estado=()=>({ok:1,authInfo:{authenticatedUsers:[{user:"lector",db:base}],authenticatedUserRoles:[{role:"read",db:base}],authenticatedUserPrivileges:[{resource:{db:base,collection:""},actions:["find","listIndexes","listCollections"]}]}});
 for(const cambio of [s=>s.authInfo.authenticatedUserPrivileges[0].actions.push("insert"),s=>s.authInfo.authenticatedUserPrivileges[0].actions.push("update"),s=>s.authInfo.authenticatedUserPrivileges[0].actions.push("remove"),s=>s.authInfo.authenticatedUserPrivileges[0].actions.push("grantRole"),s=>s.authInfo.authenticatedUserPrivileges.push({resource:{db:"otra_base",collection:""},actions:["find"]}),s=>s.authInfo.authenticatedUserPrivileges[0].actions=["find"],s=>s.authInfo.authenticatedUserPrivileges[0].resource={anyResource:true},s=>s.authInfo.authenticatedUsers=[]]){
 const f=await copia(),privilegios=estado();cambio(privilegios);const flags={privilegios},antes=f.d.cierres();await assert.rejects(verificar(f,flags),rechazo);assert.deepEqual(flags.calls,["privilegios"]);assert.equal(f.d.cierres(),antes+1);
 }
 const f=await copia(),flags={privilegiosError:true};await assert.rejects(verificar(f,flags),rechazo);assert.deepEqual(flags.calls,["privilegios"]);
});

test("archivo privado autenticado alimenta reverificación real sin exponer payload ni modificar copia",async()=>{
 const r=await verificar(await copia(),{archivado:true});assert.equal(r.resultado.estado,"COINCIDE_CON_ARCHIVO_EN_CUARENTENA");assert.equal(r.resultado.privilegiosLecturaVerificados,true);assert.equal(r.calls[0],"privilegios");assert.equal(r.resultado.habilitaProduccion,false);assert.equal(r.resultado.revisionOutbox.autorizaRepublicar,false);
});
