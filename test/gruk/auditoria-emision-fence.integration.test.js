"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose"),{randomUUID}=require("node:crypto"),{performance}=require("node:perf_hooks");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const {entregarAlertasAuditoria}=require("../../core/finanzas/auditoriaSocket.service");
const uri=process.env.TEST_MONGO_URI;
test("real Mongo emission guard stops after lease loss",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async t=>{
 const conn=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 const secret=process.env.JWT_SECRET;process.env.JWT_SECRET="test-only-audit-secret";
 try{
 await conn.asPromise();
 const Empresa=conn.model("Empresa",require("../../models/Empresa").schema);await Empresa.init();
 const id=new mongoose.Types.ObjectId();await Empresa.collection.insertOne({_id:id,empresaId:"test",estado:"activa"});
 const empresaId=String(id),sedeId="b".repeat(24),p=crearProveedorMongo({Empresa}),scope={empresaId,recurso:"AUDITORIA_FINANCIERA"},lease=await p.adquirir(scope);
 const claims={sub:"u1",empresaId,sedeId,rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:1};
 const alertas=Array.from({length:10},(_,i)=>({empresaId,sedeId,clave:"a"+i,control:"AF-C003"}));
 const tiempos=[],emitidas=[];
 const socket={auth:{usuarioId:"u1",...claims},handshake:{auth:{token:"test"}},connected:true,timeout(){return {emit(event,a,cb){emitidas.push(a.clave);cb(null,{recibida:true,clave:a.clave});}};}};
 const r=await entregarAlertasAuditoria({of:()=>({sockets:new Map([["u1",socket]])})},alertas,{verify:()=>claims,validate:async()=>true,autorizarEmision:async()=>{
 if(emitidas.length===3)await p.liberar(scope,lease);
 const inicio=performance.now();
 try{return await p.ejecutarProtegido(scope,lease,async()=>true);}catch{return false;}finally{tiempos.push(performance.now()-inicio);}
 }});
 assert.equal(r.interrumpida,true);assert.deepEqual(emitidas,["a0","a1","a2"]);assert.equal(r.clavesConfirmadas.length,3);
 t.diagnostic(JSON.stringify({validaciones:tiempos.length,latenciasMs:tiempos.map(x=>Math.round(x*100)/100)}));
 }finally{if(secret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=secret;try{if(conn.readyState===1)await conn.dropDatabase();}finally{await conn.close();}}
});
