"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
test("real Mongo operational fencing excludes competitors and stale writers",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:90000},async()=>{
 const db=mongoose.createConnection(URI,{dbName:"gruk_op_fence_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await db.asPromise();
 const Empresa=db.model("FenceEmpresa",new mongoose.Schema({estado:String},{strict:false}));
 const Efecto=db.model("FenceEfecto",new mongoose.Schema({valor:Number}));
 await Promise.all([Empresa.init(),Efecto.init()]);
 const emp=await Empresa.create({estado:"activa"}),id=String(emp._id);
 const c=crearCoordinacionOperativa({Empresa,ttlMs:60000});
 let old,firstFence;
 const first=await c(id,async({protegido,fence})=>{
  old=protegido;firstFence=BigInt(fence);
  assert.equal((await c(id,async()=>{throw Error("competitor executed");})).estado,"OCUPADO");
  await protegido(session=>Efecto.create([{valor:1}],{session}));
  return true;
 });
 assert.equal(first.estado,"COMPLETADO");
 await c(id,async({protegido,fence})=>{
  assert.ok(BigInt(fence)>firstFence);
  await assert.rejects(()=>old(session=>Efecto.create([{valor:99}],{session})),/FENCE_OBSOLETO/);
  await assert.rejects(()=>protegido(async session=>{await Efecto.create([{valor:2}],{session});throw Error("ROLLBACK");}),/ROLLBACK/);
  await protegido(session=>Efecto.create([{valor:3}],{session}));
 });
 assert.deepEqual((await Efecto.find().sort({valor:1}).lean()).map(x=>x.valor),[1,3]);
 await assert.rejects(()=>old(()=>true),/FENCE_OBSOLETO/);
 }finally{try{if(db.readyState===1)await db.dropDatabase();}finally{await db.close();}}
});
