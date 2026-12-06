"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const {registrarRecepcion}=require("../../core/finanzas/auditoriaRecepciones.service");
const {generarAlertasAuditoria}=require("../../core/finanzas/auditoriaAlertas.service");
const uri=process.env.TEST_MONGO_URI;
test("real Mongo fenced receipt rollback and idempotent retry",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async()=>{
 const conn=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await conn.asPromise();
 const Empresa=conn.model("Empresa",require("../../models/Empresa").schema);
 const Auditoria=conn.model("CerebroAuditoria",require("../../intelligence/models/CerebroAuditoria").schema);
 await Promise.all([Empresa.init(),Auditoria.init()]);
 const id=new mongoose.Types.ObjectId();
 await Empresa.collection.insertOne({_id:id,empresaId:"test",estado:"activa"});
 const scope={empresaId:String(id),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"p"};
 const alerta=generarAlertasAuditoria({scope,controles:[{control:"AF-C019",estado:"HALLAZGO",codigo:"FALTA"}]})[0];
 const fecha=new Date(),p=crearProveedorMongo({Empresa}),s={empresaId:String(id),recurso:"AUDITORIA_FINANCIERA"},l=await p.adquirir(s);
 const guardar=session=>registrarRecepcion(alerta,fecha,{Auditoria,session});
 await assert.rejects(p.ejecutarProtegido(s,l,async session=>{await guardar(session);throw Error("ROLLBACK");}),/ROLLBACK/);
 assert.equal(await Auditoria.countDocuments(),0);
 assert.equal((await p.ejecutarProtegido(s,l,guardar)).estado,"REGISTRADO");
 assert.equal((await p.ejecutarProtegido(s,l,guardar)).estado,"YA_REGISTRADO");
 await p.liberar(s,l);
 await assert.rejects(p.ejecutarProtegido(s,l,guardar),/FENCE_OBSOLETO/);
 assert.equal(await Auditoria.countDocuments(),1);
 }finally{try{if(conn.readyState===1)await conn.dropDatabase();}finally{await conn.close();}}
});
