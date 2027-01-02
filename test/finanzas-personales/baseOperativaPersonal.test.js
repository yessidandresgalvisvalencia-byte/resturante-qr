"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("../../modules/finanzas-personales/security/baseOperativaPersonal.service");
const dbPara=rows=>({listCollections(q,o){assert.deepEqual(q,{name:{$in:P.RESERVADAS}});assert.deepEqual(o,{nameOnly:true,authorizedCollections:false,maxTimeMS:5000});return{async toArray(){return rows;}};}});
test("catálogo completo sin marcas permite continuar sin certificar recuperación",async()=>{
 assert.deepEqual(await P.exigirBaseOperativa(dbPara([])),{version:1,estado:"SIN_MARCAS_DE_RESTAURACION",certificaRecuperacion:false});
});
test("cualquier namespace reservado bloquea sin leer ni alterar documentos",async()=>{
 for(const name of P.RESERVADAS)for(const type of ["collection","view"]){
  await assert.rejects(P.exigirBaseOperativa(dbPara([{name,type}])),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");
 }
 assert.equal(P.RESERVADAS.length,6);
});
test("permiso insuficiente, timeout, cursor fallido y catálogo inválido fallan sin revelar detalles",async()=>{
 for(const db of [null,{},dbPara(null),dbPara({}),dbPara([{name:"desconocida"}]),dbPara([null]),
  {listCollections(){throw Error("mongodb://secreto");}},
  {listCollections(){return{async toArray(){throw Object.assign(Error("credencial_privada"),{code:13});}};}},
  {listCollections(){return{async toArray(){throw Object.assign(Error("timeout_privado"),{code:50});}};}}]){
  await assert.rejects(P.exigirBaseOperativa(db),e=>e.code==="ESTADO_RECUPERACION_NO_VERIFICABLE"&&e.message==="ESTADO_RECUPERACION_NO_VERIFICABLE");
 }
});
function cargar(db,trabajos={}){
 const llamadas=[],rutas=new Map(),timers=[],errores=[],logs=[];let conectado=false;
 const app={disable(){},set(){},use(){},post(){},get(r,h){rutas.set(r,h);}};
 const express=()=>app;express.json=express.urlencoded=express.static=()=>()=>{};
 const mongoose={connection:{db,get readyState(){return conectado?1:0;}},async connect(){llamadas.push("connect");conectado=true;},async disconnect(){llamadas.push("disconnect");conectado=false;}};
 const server={once(){},listen(_port,_host,cb){llamadas.push("listen");cb();}};
 const env={PERSONAL_DATA_KEY:Buffer.alloc(32,1).toString("base64"),PERSONAL_MONGO_URI:"mongodb://localhost/base_sintetica"};
 for(const k of ["PERSONAL_MARKET_INGEST_SECRET","PERSONAL_JWT_SECRET","PERSONAL_RESET_SECRET","PERSONAL_IDEMPOTENCY_SECRET","PERSONAL_ENTITLEMENT_SYNC_SECRET"])env[k]="prueba";
 const req=n=>{
  if(n==="dotenv")return{config(){}};
  if(n==="http")return{createServer(){return server;}};
  if(n==="express")return express;
  if(n==="mongoose")return mongoose;
  if(n==="socket.io")return{Server:class{close(cb){llamadas.push("close");cb();}}};
  if(n==="./realtime/personalRealtime")return{registerPersonalRealtime(){}};
  if(n==="./security/baseOperativaPersonal.service")return{async exigirBaseOperativa(x){llamadas.push("catalogo");return P.exigirBaseOperativa(x);}};
  if(n==="./security/ledgerPersonalDbPrivileges.service")return{async auditarPrivilegiosLedgerPersonal(){llamadas.push("privilegios");return{compatible:true};}};
  if(n==="./security/auditoriaIndicesMongoV81.service")return{async auditarIndicesMongoV81(){llamadas.push("indices");return{integridadIndices:"VERIFICADA"};}};
  if(n==="./services/macroCollector.service")return{async persistColombia(){llamadas.push("macro");}};
  if(n==="./services/recordatoriosCobro.service")return{async exigirIndices(){llamadas.push("indiceRecordatorios");if(trabajos.indicesFallan)throw Error("INDICE_PRIVADO");},async ejecutar(){llamadas.push("cobros");return trabajos.cobros?.();}};
  if(n==="./services/flujoCajaPersonal.service")return{async republicarPendientesConInforme(limite){assert.equal(limite,100);llamadas.push("outbox");await trabajos.outbox?.();return trabajos.informe||{version:"FP_LOTE_OUTBOX_V1",limite:100,seleccionados:0,hayMasAlSeleccionar:false,publicados:0,sinConfirmacion:0,fallidos:0,resultado:"SIN_CANDIDATOS"};}};
  if(n==="./services/trabajoAuxiliarPersonal.service")return require("../../modules/finanzas-personales/services/trabajoAuxiliarPersonal.service");
  if(n.startsWith("./"))return{async exigirIndices(){llamadas.push("indiceServicio");}};
  return require(n);
 };
 const contexto={require:req,module:{exports:{}},__dirname:path.resolve(__dirname,"../../modules/finanzas-personales"),Buffer,process:{env},console:{log(...x){logs.push(x);},error(...x){errores.push(x);}},setInterval(fn,ms){llamadas.push("timer");timers.push({fn,ms,unreferenced:false});return{unref(){timers.at(-1).unreferenced=true;}};}};
 vm.runInNewContext(fs.readFileSync(path.join(contexto.__dirname,"server.js"),"utf8"),contexto);
 const salud=()=>{let status,body;const res={set(){return this;},status(n){status=n;return this;},json(x){body=x;}};rutas.get("/healthz")({},res);return{status,ok:body.ok};};
 return{...contexto.module.exports,llamadas,salud,timers,errores,logs};
}
test("servidor rechaza marcas de ensayo antiguas/nuevas antes de HTTP y trabajos, desconecta y deja salud 503",async()=>{
 for(const estado of ["INCOMPLETO","VERIFICADO","VERIFICADO_EN_CUARENTENA","APROBADO",null]){
  const s=cargar(dbPara([{name:"__gruk_restore_guard",estado}]));
  await assert.rejects(s.start(),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");
  assert.deepEqual(s.llamadas,["connect","catalogo","close","disconnect"]);assert.deepEqual(s.salud(),{status:503,ok:false});
 }
 for(const name of P.RESERVADAS.slice(1)){
  const s=cargar(dbPara([{name}]));await assert.rejects(s.start(),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");assert.deepEqual(s.llamadas,["connect","catalogo","close","disconnect"]);
 }
});
test("servidor falla cerrado por error de catálogo y permite reintentar sin reparaciones",async()=>{
 let disponible=false;const db={listCollections(){if(!disponible)throw Error("PRIVADO");return{async toArray(){return[];}};}};
 const s=cargar(db);await assert.rejects(s.start(),e=>e.code==="ESTADO_RECUPERACION_NO_VERIFICABLE");assert.deepEqual(s.salud(),{status:503,ok:false});
 disponible=true;await s.start();await Promise.resolve();assert.deepEqual(s.salud(),{status:200,ok:true});assert.equal(s.llamadas.filter(n=>n==="listen").length,1);
});
test("arranque normal verifica catálogo, privilegios e índices antes de HTTP y tareas",async()=>{
 const s=cargar(dbPara([]));await s.start();await Promise.resolve();assert.deepEqual(s.salud(),{status:200,ok:true});
 for(const paso of ["catalogo","privilegios","indices","indiceServicio","indiceRecordatorios"])assert.ok(s.llamadas.indexOf(paso)<s.llamadas.indexOf("listen"));
 for(const paso of ["macro","cobros","outbox","timer"])assert.ok(s.llamadas.indexOf(paso)>s.llamadas.indexOf("listen"));
});
test("índices de recordatorios no verificables bloquean antes de HTTP y trabajos",async()=>{
 const s=cargar(dbPara([]),{indicesFallan:true});await assert.rejects(s.start());assert.deepEqual(s.salud(),{status:503,ok:false});
 for(const paso of ["listen","outbox","cobros","timer"])assert.equal(s.llamadas.includes(paso),false);assert.ok(s.llamadas.includes("disconnect"));
});
test("ticks reales del servidor comparten lote activo y mantienen cobros independientes",async()=>{
 let liberar;const s=cargar(dbPara([]),{outbox:()=>new Promise(r=>liberar=r)});await s.start();await new Promise(r=>setImmediate(r));
 assert.deepEqual(s.salud(),{status:200,ok:true});assert.equal(s.llamadas.filter(x=>x==="outbox").length,1);
 const outbox=s.timers.find(x=>x.ms===60000),cobros=s.timers.find(x=>x.ms===3600000);assert.ok(outbox.unreferenced&&cobros.unreferenced);
 const p=outbox.fn();for(let i=0;i<100;i++)assert.equal(outbox.fn(),p);await cobros.fn();assert.equal(s.llamadas.filter(x=>x==="cobros").length,2);
 assert.equal(s.llamadas.filter(x=>x==="outbox").length,1);liberar();await p;await new Promise(r=>setImmediate(r));
 assert.equal(s.llamadas.filter(x=>x==="outbox").length,1);const siguiente=outbox.fn();await new Promise(r=>setImmediate(r));liberar();await siguiente;
 assert.equal(s.llamadas.filter(x=>x==="outbox").length,2);assert.deepEqual(s.errores,[]);
});
test("servidor contiene fallos de ambos trabajos con log fijo y reintento posterior",async()=>{
 let fallar=true;const fallo=()=>{if(fallar)throw Error("mongodb://CREDENCIAL_PRIVADA");};const s=cargar(dbPara([]),{outbox:fallo,cobros:fallo});await s.start();await new Promise(r=>setImmediate(r));
 assert.equal(s.errores.length,2);for(const x of s.errores){assert.ok(["[FIN_PERSONAL_OUTBOX]","[RECORDATORIOS_COBRO]"].includes(x[0]));assert.equal(x[1],"TRABAJO_NO_CONFIRMADO");assert.equal(x.length,2);}
 fallar=false;for(const timer of s.timers)assert.deepEqual(await timer.fn(),{estado:"COMPLETADO"});
 assert.equal(s.llamadas.filter(x=>x==="outbox").length,2);assert.equal(s.llamadas.filter(x=>x==="cobros").length,2);assert.deepEqual(s.salud(),{status:200,ok:true});assert.equal(s.errores.length,2);
});
test("servidor registra informe parcial agregado y advertencia sin convertirlo en recibo de entrega",async()=>{
 const informe={version:"FP_LOTE_OUTBOX_V1",limite:100,seleccionados:3,hayMasAlSeleccionar:true,publicados:1,sinConfirmacion:1,fallidos:1,resultado:"CON_FALLOS"},s=cargar(dbPara([]),{informe});await s.start();await new Promise(r=>setImmediate(r));
 const registros=s.logs.filter(x=>x[0]==="[FIN_PERSONAL_OUTBOX_LOTE]");assert.equal(registros.length,1);assert.deepEqual(JSON.parse(registros[0][1]),informe);
 assert.deepEqual(s.errores,[["[FIN_PERSONAL_OUTBOX]","LOTE_SIN_CONFIRMACION_COMPLETA"]]);assert.deepEqual(s.salud(),{status:200,ok:true});
 assert.deepEqual(await s.timers.find(x=>x.ms===60000).fn(),{estado:"COMPLETADO"});assert.equal(s.logs.filter(x=>x[0]==="[FIN_PERSONAL_OUTBOX_LOTE]").length,2);assert.equal(s.errores.length,2);
});
test("servidor no imprime informe vacío ante fallo de consulta ni alerta por lote vacío válido",async()=>{
 const s=cargar(dbPara([]));await s.start();await new Promise(r=>setImmediate(r));assert.equal(s.errores.length,0);assert.equal(JSON.parse(s.logs.find(x=>x[0]==="[FIN_PERSONAL_OUTBOX_LOTE]")[1]).resultado,"SIN_CANDIDATOS");
 const f=cargar(dbPara([]),{outbox:()=>{throw Error("mongodb://PRIVADO");}});await f.start();await new Promise(r=>setImmediate(r));assert.equal(f.logs.some(x=>x[0]==="[FIN_PERSONAL_OUTBOX_LOTE]"),false);assert.deepEqual(f.errores,[["[FIN_PERSONAL_OUTBOX]","TRABAJO_NO_CONFIRMADO"]]);assert.doesNotMatch(JSON.stringify([...f.logs,...f.errores]),/PRIVADO/);
});
test("paquete cifrado restaurado o parcial bloquea el arranque sin alterar BSON",async()=>{
 const B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),crypto=require("node:crypto"),{origen,destino,conDestino}=require("./helpers/respaldoPersonalFake"),{u,id}=require("./helpers/tarjetaPersistenciaFake");
 const o=origen({deuda:{_id:id,usuarioId:u,saldoMinor:100},control:{_id:u,secuencia:0,hashActual:"0".repeat(64),revisionCompatibilidad:1}}),clave=crypto.randomBytes(32);
 const r=await B.crearRespaldo({cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()});
 for(const fallo of [false,true]){
  const d=destino(fallo?{indices:true}:{});
  await conDestino(d,async()=>{
   const restaurar=()=>B.restaurarEnEnsayo({uri:"mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef",archivo:r.archivo,clave});
   if(fallo)await assert.rejects(restaurar());else await restaurar();
   const foto=()=>[...d.rows].map(([n,x])=>[n,x.map(b=>b.toString("hex"))]);const antes=foto();
   const db={listCollections(q){return{async toArray(){return[...d.rows.keys()].filter(n=>q.name.$in.includes(n)).map(name=>({name}));}};}};
   const s=cargar(db);await assert.rejects(s.start(),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");assert.deepEqual(s.llamadas,["connect","catalogo","close","disconnect"]);assert.deepEqual(foto(),antes);
  });
 }
});
test("arranque rechaza marca aislada de sesiones V39 antes de escuchar o ejecutar trabajos",async()=>{
 const name=require("../../modules/finanzas-personales/services/politicaRecuperacionPersonal.service").nombreDestino(39,"fin_sesiones_conversacionales_personales");
 const db={listCollections(q){return{async toArray(){return q.name.$in.includes(name)?[{name,type:"collection"}]:[];}};}};
 const s=cargar(db);await assert.rejects(s.start(),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");assert.deepEqual(s.llamadas,["connect","catalogo","close","disconnect"]);assert.equal(s.timers.length,0);
});
