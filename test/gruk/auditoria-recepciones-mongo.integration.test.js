"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose");
const {randomUUID}=require("node:crypto");
const {generarAlertasAuditoria}=require("../../core/finanzas/auditoriaAlertas.service");
const {registrarRecepcion,recuperarRecepciones}=require("../../core/finanzas/auditoriaRecepciones.service");
const uri=process.env.TEST_MONGO_URI;
const habilitado=process.env.NODE_ENV==="test"&&typeof uri==="string"&&/^mongodb:\/\/127\.0\.0\.1:27017\/\?replicaSet=rs0$/.test(uri);
test("real Mongo concurrent receipt retries, tenant isolation and reconnect recovery",{skip:!habilitado,timeout:60000},async()=>{
 const dbName="gruk_audit_ci_"+randomUUID().replace(/-/g,"");
 const base=require("../../intelligence/models/CerebroAuditoria");
 const abrir=async()=>{const conn=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000});await conn.asPromise();return conn;};
 let conn=await abrir();
 try{
 let Auditoria=conn.model("CerebroAuditoria",base.schema);
 await Auditoria.init();
 const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"p"};
 const alerta=s=>generarAlertasAuditoria({scope:s,controles:[{control:"AF-C019",estado:"HALLAZGO",codigo:"FALTA"}]})[0];
 const a=alerta(scope),b=alerta({...scope,empresaId:"d".repeat(24)}),fecha=new Date("2026-12-04T12:00:00Z");
 const resultados=await Promise.all(Array.from({length:8},()=>registrarRecepcion(a,fecha,{Auditoria})));
 assert.equal(resultados.filter(r=>r.estado==="REGISTRADO").length,1);
 assert.equal(await Auditoria.countDocuments(),1);
 await conn.close();conn=await abrir();Auditoria=conn.model("CerebroAuditoria",base.schema);
 assert.deepEqual(await recuperarRecepciones([a,b],fecha,{Auditoria}),[a.clave]);
 assert.deepEqual(await recuperarRecepciones([a],new Date(+fecha+86400000),{Auditoria}),[]);
 assert.equal(await Auditoria.countDocuments(),1);
 assert.deepEqual((await conn.db.listCollections().toArray()).map(x=>x.name),["cerebro_auditoria"]);
 }finally{try{await conn.dropDatabase();}finally{await conn.close();}}
});
