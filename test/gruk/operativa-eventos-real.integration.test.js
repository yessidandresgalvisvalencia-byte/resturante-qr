"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {crearTraza,prepararTransicion}=require("../../core/operaciones/auditoriaOperativaEventos.service");
const {ejecutarAuditoriaOperativa}=require("../../core/operaciones/auditoriaOperativaLectura.service");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
test("real Mongo operational events atomic contention, replay, rollback and scoped process mining",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:120000},async()=>{
 const conn=mongoose.createConnection(URI,{dbName:"gruk_operativa_events_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await conn.asPromise();
 const d={connection:conn};
 for(const [k,path] of Object.entries({Sede:"../../models/sede",Inventario:"../../models/Inventario",MovimientoInventario:"../../models/MovimientoInventario",Venta:"../../models/Venta",Compra:"../../models/Compra",AsistenciaLaboral:"../../models/AsistenciaLaboral",Pedido:"../../models/pedido"})){
  const m=require(path);d[k]=conn.model(m.modelName,m.schema,m.collection.name);
 }
 await Promise.all(Object.keys(d).filter(k=>k!=="connection").map(k=>d[k].init()));
 const oid=()=>new mongoose.Types.ObjectId(),empresa=oid(),sede=oid(),otra=oid(),otro=oid();
 const empresaId=String(empresa),sedeId=String(sede),ahora=new Date("2026-11-15T12:00:00Z");
 await d.Sede.collection.insertMany([{_id:sede,empresaId:empresa,codigoSede:"A"},{_id:otra,empresaId:otro,codigoSede:"B"}]);
 const create=async(e,s)=>d.Pedido.create({empresaId:e,sedeId:String(s),restaurantId:"r",mesa:1,producto:"prueba",precio:10,precioUnitario:10,estado:"pendiente",trazaOperativa:crearTraza({empresaId:String(e),sedeId:String(s),plazoMinutos:7,ahora})});
 const p=await create(empresa,sede),foreign=await create(otro,otra);
 const read=()=>d.Pedido.findById(p._id).select("+trazaOperativa").lean();
 const trans=(pedido,estado,min)=>prepararTransicion({pedido,empresaId,sedeId,estado,ahora:new Date(+ahora+min*60000)});
 const apply=(r,estado,session=null)=>d.Pedido.updateOne({_id:p._id,empresaId,sedeId,...r.filtro},{$set:{estado,...r.update?.$set},...(r.update?.$push?{$push:r.update.$push}:{})},{session});
 const inicial=await read();
 const attempts=Array.from({length:20},()=>trans(inicial,"preparando",1));
 const results=await Promise.all(attempts.map(r=>apply(r,"preparando")));
 assert.equal(results.reduce((n,r)=>n+r.modifiedCount,0),1);
 let current=await read();assert.equal(current.trazaOperativa.eventos.length,2);assert.equal(trans(current,"preparando",2).modo,"REPETIDO");
 assert.equal((await apply(attempts[0],"preparando")).modifiedCount,0);
 const session=await conn.startSession();
 try{session.startTransaction();assert.equal((await apply(trans(current,"listo",6),"listo",session)).modifiedCount,1);await session.abortTransaction();}finally{await session.endSession();}
 current=await read();assert.equal(current.estado,"preparando");assert.equal(current.trazaOperativa.eventos.length,2);
 assert.equal((await apply(trans(current,"listo",6),"listo")).modifiedCount,1);
 current=await read();assert.equal((await apply(trans(current,"entregado",8),"entregado")).modifiedCount,1);
 current=await read();assert.equal(current.trazaOperativa.eventos.length,4);assert.equal(new Set(current.trazaOperativa.eventos.map(e=>e.id)).size,4);
 assert.equal((await d.Pedido.findById(p._id).lean()).trazaOperativa,undefined);
 assert.equal((await d.Pedido.findById(foreign._id).select("+trazaOperativa").lean()).trazaOperativa.eventos.length,1);
 const auth={empresaId,sedeId,rol:"DUEÑO",identityType:"ADMIN"},desde=new Date("2026-11-01"),hasta=new Date("2026-12-01"),clock=()=>new Date("2026-12-02");
 const report=()=>ejecutarAuditoriaOperativa({auth,desde,hasta},d,clock);
 const r=await report(),control=(r,id)=>r.controles.find(c=>c.control===id);
 assert.equal(r.fuentes.EventosProceso.completo,true);
 assert.equal(control(r,"AO-C021").evidencia.promedioMs,"480000");
 assert.equal(control(r,"AO-C022").evidencia.incumplidos,1);
 assert.equal(control(r,"AO-C017").evidencia.casos,1);
 const invalid=trans(current,"pendiente",9);assert.equal(invalid.modo,"INVALIDAR");assert.equal((await apply(invalid,"pendiente")).modifiedCount,1);
 const bad=await report();assert.equal(bad.fuentes.EventosProceso.completo,false);assert.equal(control(bad,"AO-C021").estado,"NO_EVALUABLE");
 }finally{try{if(conn.readyState===1)await conn.dropDatabase();}finally{await conn.close();}}
});
