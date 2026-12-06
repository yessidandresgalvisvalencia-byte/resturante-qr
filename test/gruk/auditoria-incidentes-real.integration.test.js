"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const Base=require("../../models/Empresa");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const {persistirIncidenteCadena,confirmarAlertaIncidente}=require("../../core/finanzas/auditoriaCadena.service");
const habilitado=process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI==="mongodb://127.0.0.1:27017/?replicaSet=rs0";
test("real Mongo incident pending alert survives connection restart, rollback and fenced takeover",{skip:!habilitado},async()=>{
 const dbName="gruk_audit_ci_"+randomUUID().replace(/-/g,""),cs=[];
 const abrir=async()=>{const c=mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName});cs.push(c);await c.asPromise();const Empresa=c.model(Base.modelName,Base.schema,Base.collection.name);await Empresa.init();return Empresa;};
 try{
 const A=await abrir(),B=await abrir();
 const empresaId=new mongoose.Types.ObjectId().toString(),otro=new mongoose.Types.ObjectId().toString(),scope={empresaId,recurso:"AUDITORIA_FINANCIERA"};
 await A.collection.insertMany([empresaId,otro].map(id=>({_id:new mongoose.Types.ObjectId(id),empresaId:id,estado:"activa"})));
 const p=crearProveedorMongo({Empresa:A,ttlMs:60000}),q=crearProveedorMongo({Empresa:B,ttlMs:60000});
 const l=await p.adquirir(scope);assert.ok(l);assert.equal(await q.adquirir(scope),null);
 const fallo={estado:"HALLAZGO",codigo:"CADENA_HASH_INVALIDO"};
 const guardar=(Empresa,session,n,resultado=fallo)=>persistirIncidenteCadena({empresaId,resultado,fecha:new Date(Date.UTC(2026,0,1,0,n)).toISOString()},{Empresa,session});
 const a=await p.ejecutarProtegido(scope,l,s=>guardar(A,s,0));
 await assert.rejects(p.ejecutarProtegido(scope,l,async s=>{await confirmarAlertaIncidente({empresaId,clave:a.alertaPendiente.clave},{Empresa:A,session:s});throw Error("ROLLBACK_PRUEBA");}),/ROLLBACK_PRUEBA/);
 await p.liberar(scope,l);
 const next=await q.adquirir(scope);assert.ok(next);
 await assert.rejects(p.ejecutarProtegido(scope,l,s=>guardar(A,s,1)),/FENCE_OBSOLETO/);
 await A.db.close();
 const b=await q.ejecutarProtegido(scope,next,s=>guardar(B,s,1));
 assert.equal(b.alertaPendiente.clave,a.alertaPendiente.clave);
 assert.equal(await q.ejecutarProtegido(scope,next,s=>confirmarAlertaIncidente({empresaId,clave:"0".repeat(64)},{Empresa:B,session:s})),false);
 assert.equal(await q.ejecutarProtegido(scope,next,s=>confirmarAlertaIncidente({empresaId,clave:b.alertaPendiente.clave},{Empresa:B,session:s})),true);
 assert.equal((await q.ejecutarProtegido(scope,next,s=>guardar(B,s,2))).alertaPendiente,null);
 assert.equal((await B.collection.findOne({_id:new mongoose.Types.ObjectId(otro)})).auditoriaIncidenteCadena,undefined);
 await q.liberar(scope,next);
 }finally{try{const c=cs.find(x=>x.readyState===1);if(c)await c.dropDatabase();}finally{await Promise.all(cs.map(c=>c.close()));}}
});
