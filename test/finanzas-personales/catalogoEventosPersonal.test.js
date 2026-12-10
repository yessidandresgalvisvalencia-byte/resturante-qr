"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{EventEmitter}=require("node:events"),mongoose=require("mongoose"),{BSON}=mongoose.mongo,O=require("../../modules/finanzas-personales/models/outboxPersonal.model"),E=require("../../modules/finanzas-personales/models/eventoProcesadoPersonal.model"),P=require("../../modules/finanzas-personales/services/publicadorOutboxPersonal.service"),{personalEventBus:bus,PERSONAL_EVENTS}=require("../../modules/finanzas-personales/events/eventBusPersonal"),tipos=require("../../modules/finanzas-personales/events/tiposEventoPersonal");
const u="a".repeat(24),otro="b".repeat(24),id="c".repeat(24),copy=x=>BSON.deserialize(BSON.serialize(x)),nuevos=["SALDO_CUENTA_RECONCILIADO","DECISION_PROOF_REGISTRADA"],sustancia=r=>Object.fromEntries(["_id","usuarioId","eventId","eventName","aggregateId","aggregateType","payload","createdAt"].map(k=>[k,r[k]]));
test("los19 tipos persistentes forman un catálogo inmutable usado por bus y modelo",()=>{
 assert.equal(PERSONAL_EVENTS,tipos);assert.equal(Object.isFrozen(tipos),true);assert.equal(Object.keys(tipos).length,19);assert.equal(new Set(Object.values(tipos)).size,19);assert.deepEqual(O.schema.path("eventName").enumValues,Object.values(tipos));for(const n of nuevos)assert.equal(tipos[n],n);assert.throws(()=>{tipos.INVENTADO="INVENTADO";});assert.throws(()=>{tipos.GASTO_REGISTRADO="OTRO";});
});
async function entorno(nombre,fn,{perderAcuse=false,sinReceptor=false}={}){
 const row={_id:new mongoose.Types.ObjectId(id),usuarioId:new mongoose.Types.ObjectId(u),aggregateId:new mongoose.Types.ObjectId(id),aggregateType:nombre==="SALDO_CUENTA_RECONCILIADO"?"CUENTA_FINANCIERA_PERSONAL":"DECISION_PROOF",eventId:"evento_catalogo_"+nombre,eventName:nombre,payload:nombre==="SALDO_CUENTA_RECONCILIADO"?{cuentaId:id,saldoMinor:12345,saldoAnclaEn:new Date().toISOString(),origenSaldo:"USUARIO"}:{decisionProofId:id,hash:"d".repeat(64),accion:"REVISAR",autorizada:false},createdAt:new Date(),estado:"PENDIENTE",intentos:0},marcas=[],enviados=[],conexiones=new Map(),errs=[];let middleware,conectar,revocado=false,stop=()=>{},perder=perderAcuse;const antes=copy(sustancia(row));
 const viejo={claim:O.findOneAndUpdate,update:O.updateOne,indices:E.collection.indexes,create:E.create,find:E.findOne,eupdate:E.updateOne};
 O.findOneAndUpdate=async(q,up)=>{if(String(q._id)!==String(row._id)||row.estado!=="PENDIENTE"&&!(row.estado==="ERROR"&&row.reintentarEn<=new Date()))return null;Object.assign(row,up.$set);row.intentos++;return copy(row);};
 O.updateOne=async(q,up)=>{if(q.leaseId!==row.leaseId||q.estado!==row.estado)return{modifiedCount:0};if(perder&&up.$set.estado==="PUBLICADO"){perder=false;throw Error("Acuse de publicación perdido");}Object.assign(row,up.$set);return{modifiedCount:1};};
 E.collection.indexes=async()=>[{key:{consumidor:1,eventId:1},unique:true}];
 E.create=async x=>{if(marcas.some(r=>r.consumidor===x.consumidor&&r.eventId===x.eventId))throw Object.assign(Error("Duplicado"),{code:11000});const r={...copy(x),_id:"e".repeat(24)};marcas.push(r);return copy(r);};
 E.findOne=q=>({maxTimeMS(){return this;},async lean(){const x=marcas.find(r=>r.consumidor===q.consumidor&&r.eventId===q.eventId&&String(r.usuarioId)===q.usuarioId);return x?copy(x):null;}});
 E.updateOne=async(q,up)=>{const r=marcas.find(r=>r._id===q._id&&r.leaseId===q.leaseId&&r.estadoConsumo===q.estadoConsumo);if(!r)return{modifiedCount:0};Object.assign(r,up.$set);return{modifiedCount:1};};
 const nsp={sockets:conexiones,use(f){middleware=f;},on(n,f){if(n==="connection")conectar=f;}},modulo={exports:{}},mocks={"../security/personalToken.service":{verifyPersonalToken:async raw=>{if(revocado&&raw==="propio")throw Error("Revocado");return{sub:raw==="propio"?u:otro,tokenVersion:1,exp:Math.floor(Date.now()/1000)+3600};}},"../models/suscripcion.model":{findOne:()=>({select(){return this;},maxTimeMS(){return this;},async lean(){return{_id:id};}})},"../events/eventBusPersonal":{personalEventBus:bus,PERSONAL_EVENTS},"../events/idempotentConsumer":require("../../modules/finanzas-personales/events/idempotentConsumer")};
 async function socket(raw){const s={id:raw,connected:true,handshake:{auth:{token:raw}},join(){},on(n,f){if(n==="disconnect")this.desconectar=f;},emit(n,p){enviados.push({socket:raw,n,p});},disconnect(){this.connected=false;conexiones.delete(raw);this.desconectar?.();}};await new Promise((r,j)=>middleware(s,e=>e?j(e):r()));conexiones.set(raw,s);conectar(s);return s;}
 try{
  await new O(row).validate();
  if(!sinReceptor){vm.runInNewContext(fs.readFileSync(require.resolve("../../modules/finanzas-personales/realtime/personalRealtime"),"utf8"),{module:modulo,require:n=>mocks[n],setTimeout,clearTimeout,Date,console:{error:(...x)=>errs.push(x)}});stop=modulo.exports.registerPersonalRealtime({of:()=>nsp,httpServer:new EventEmitter()});await socket("propio");await socket("ajeno");}
  await fn({row,marcas,enviados,revocar:()=>revocado=true,antes});assert.deepEqual(sustancia(row),antes);
 }finally{stop();O.findOneAndUpdate=viejo.claim;O.updateOne=viejo.update;E.collection.indexes=viejo.indices;E.create=viejo.create;E.findOne=viejo.find;E.updateOne=viejo.eupdate;}
}
for(const n of nuevos){
 test(n+": publicador/bus/realtime/consumidor reales confirman dueño y conservan fuente",async()=>entorno(n,async f=>{
  assert.equal(await P.publicar({_id:id}),true);assert.equal(f.row.estado,"PUBLICADO");assert.equal(f.row.acuseVersion,"FP_ACUSE_BUS_V1");assert.equal(f.row.consumidoresConfirmados,1);assert.equal(f.marcas.length,1);assert.equal(f.marcas[0].estadoConsumo,"COMPLETADO");assert.equal(f.marcas[0].eventName,n);assert.equal(f.marcas[0].usuarioId,u);assert.equal(f.enviados.length,1);assert.equal(f.enviados[0].socket,"propio");assert.equal(f.enviados[0].p.eventName,n);assert.equal(f.enviados[0].p.eventId,f.row.eventId);assert.deepEqual(f.enviados[0].p.payload,f.row.payload);assert.equal(await P.publicar({_id:id}),false);assert.equal(f.enviados.length,1);
 }));
 test(n+": acuse perdido conserva ERROR y replay deduplica sin repetir aviso",async()=>entorno(n,async f=>{
  await assert.rejects(P.publicar({_id:id}),e=>e.code==="OUTBOX_PERSONAL_NO_CONFIRMADO");assert.equal(f.row.estado,"ERROR");assert.equal(f.enviados.length,1);assert.equal(f.marcas[0].estadoConsumo,"COMPLETADO");const hash=f.marcas[0].contenidoHash;f.row.reintentarEn=new Date(0);assert.equal(await P.publicar({_id:id}),true);assert.equal(f.row.estado,"PUBLICADO");assert.equal(f.enviados.length,1);assert.equal(f.marcas.length,1);assert.equal(f.marcas[0].contenidoHash,hash);
 },{perderAcuse:true}));
 test(n+": sin receptor no inventa acuse ni borra evento",async()=>entorno(n,async f=>{
  await assert.rejects(P.publicar({_id:id}),e=>e.code==="OUTBOX_PERSONAL_NO_CONFIRMADO");assert.equal(f.row.estado,"ERROR");assert.equal(f.enviados.length,0);assert.equal(f.marcas.length,0);assert.equal(f.row.eventName,n);
 },{sinReceptor:true}));
 test(n+": revocación previa impide entregar payload a socket abierto",async()=>entorno(n,async f=>{
  f.revocar();assert.equal(await P.publicar({_id:id}),true);assert.equal(f.enviados.length,0);assert.equal(f.marcas[0].estadoConsumo,"COMPLETADO");assert.equal(f.row.estado,"PUBLICADO"); // acuse de handler, no de recepción de dispositivo
 }));
}
test("tipo desconocido y variantes de nombre no adquieren autorización por tener oyente",async()=>{
 for(const n of ["INVENTADO","saldo_cuenta_reconciliado","DECISION_PROOF_REGISTRADA "]){const b=new bus.constructor();let llamadas=0;b.on(n,()=>llamadas++);await assert.rejects(b.emitFinancialConAcuse(n,{eventId:"evento",usuarioId:u,payload:{}}),e=>e.code==="ACUSE_BUS_PERSONAL_NO_CONFIRMADO");assert.equal(llamadas,0);const d=new O({usuarioId:u,eventId:"evento",eventName:n,aggregateId:id,payload:{}});await assert.rejects(d.validate());}
});
