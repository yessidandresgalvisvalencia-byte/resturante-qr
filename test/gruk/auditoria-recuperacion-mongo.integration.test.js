"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose"),{randomUUID}=require("node:crypto"),{performance}=require("node:perf_hooks");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const {registrarRecepcion,recuperarRecepciones}=require("../../core/finanzas/auditoriaRecepciones.service");
const {generarAlertasAuditoria}=require("../../core/finanzas/auditoriaAlertas.service");
const uri=process.env.TEST_MONGO_URI;
test("real Mongo abandoned lease recovery preserves confirmed receipts",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async t=>{
 const dbName="gruk_audit_ci_"+randomUUID().replace(/-/g,"");
 const a=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000}),b=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000});
 try{
 await Promise.all([a.asPromise(),b.asPromise()]);
 const es=require("../../models/Empresa").schema,as=require("../../intelligence/models/CerebroAuditoria").schema;
 const A=a.model("Empresa",es),B=b.model("Empresa",es),HA=a.model("CerebroAuditoria",as),HB=b.model("CerebroAuditoria",as);
 await Promise.all([A.init(),HA.init()]);
 const id=new mongoose.Types.ObjectId();await A.collection.insertOne({_id:id,empresaId:"test",estado:"activa"});
 const scope={empresaId:String(id),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"p"};
 const alerta=generarAlertasAuditoria({scope,controles:[{control:"AF-C019",estado:"HALLAZGO",codigo:"FALTA"}]})[0];
 const s={empresaId:String(id),recurso:"AUDITORIA_FINANCIERA"},p=crearProveedorMongo({Empresa:A,ttlMs:3000}),q=crearProveedorMongo({Empresa:B,ttlMs:60000});
 const viejo=await p.adquirir(s),fecha=new Date();
 assert.ok(viejo);
 await p.ejecutarProtegido(s,viejo,session=>registrarRecepcion(alerta,fecha,{Auditoria:HA,session}));
 assert.equal(await q.adquirir(s),null);
 // Abandon connection without releasing the lease.
 const inicio=performance.now();await a.close();
 await new Promise(r=>setTimeout(r,3200));
 const nuevo=await q.adquirir(s);assert.ok(nuevo);assert.ok(BigInt(nuevo.fence)>BigInt(viejo.fence));
 assert.deepEqual(await recuperarRecepciones([alerta],new Date(),{Auditoria:HB}),[alerta.clave]);
 await assert.rejects(q.ejecutarProtegido(s,viejo,()=>assert.fail("stale effect")),/FENCE_OBSOLETO/);
 assert.equal(await HB.countDocuments(),1);
 const latencias=[];
 for(let i=0;i<20;i++){const t0=performance.now();assert.equal(await q.ejecutarProtegido(s,nuevo,async()=>true),true);latencias.push(performance.now()-t0);}
 latencias.sort((x,y)=>x-y);
 t.diagnostic(JSON.stringify({recuperacionMs:Math.round(performance.now()-inicio),muestras:latencias.length,p50Ms:latencias[9],p95Ms:latencias[18],maxMs:latencias[19]}));
 await q.liberar(s,nuevo);
 }finally{try{if(b.readyState===1)await b.dropDatabase();}finally{await Promise.all([a.close(),b.close()]);}}
});
