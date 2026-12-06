"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose");
const {randomUUID}=require("node:crypto");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const uri=process.env.TEST_MONGO_URI;
const habilitado=process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0";
test("real Mongo audit fencing across independent connections",{skip:!habilitado,timeout:60000},async()=>{
 const dbName="gruk_audit_ci_"+randomUUID().replace(/-/g,"");
 const schema=require("../../models/Empresa").schema;
 const a=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000});
 const b=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000});
 try{
 await Promise.all([a.asPromise(),b.asPromise()]);
 const A=a.model("Empresa",schema),B=b.model("Empresa",schema);
 await A.init();
 const id=new mongoose.Types.ObjectId(),otro=new mongoose.Types.ObjectId();
 await A.collection.insertMany([{_id:id,empresaId:"test-a",estado:"activa"},{_id:otro,empresaId:"test-b",estado:"activa"}]);
 const scope={empresaId:String(id),recurso:"AUDITORIA_FINANCIERA"};
 const p=crearProveedorMongo({Empresa:A,ttlMs:1000}),q=crearProveedorMongo({Empresa:B,ttlMs:1000});
 const resultados=await Promise.all([p.adquirir(scope),q.adquirir(scope)]);
 assert.equal(resultados.filter(Boolean).length,1);
 const viejo=resultados.find(Boolean);
 const independiente=await q.adquirir({...scope,empresaId:String(otro)});
 assert.ok(independiente);
 await new Promise(r=>setTimeout(r,1200));
 const nuevo=await q.adquirir(scope);
 assert.ok(nuevo);assert.ok(BigInt(nuevo.fence)>BigInt(viejo.fence));
 await assert.rejects(p.ejecutarProtegido(scope,viejo,()=>assert.fail("stale effect")),/FENCE_OBSOLETO/);
 await p.liberar(scope,viejo);
 await assert.rejects(q.ejecutarProtegido(scope,nuevo,async session=>{
 await B.collection.updateOne({_id:id},{$set:{pruebaEfecto:true}},{session});
 throw Error("ROLLBACK_PRUEBA");
 }),/ROLLBACK_PRUEBA/);
 assert.equal((await A.collection.findOne({_id:id})).pruebaEfecto,undefined);
 await q.ejecutarProtegido(scope,nuevo,session=>B.collection.updateOne({_id:id},{$set:{pruebaEfecto:true}},{session}));
 assert.equal((await A.collection.findOne({_id:id})).pruebaEfecto,true);
 assert.equal((await A.collection.findOne({_id:otro})).pruebaEfecto,undefined);
 await q.liberar(scope,nuevo);
 assert.ok(await p.adquirir(scope));
 assert.deepEqual((await a.db.listCollections().toArray()).map(x=>x.name),[A.collection.name]);
 }finally{try{if(a.readyState===1)await a.dropDatabase();}finally{await Promise.all([a.close(),b.close()]);}}
});
