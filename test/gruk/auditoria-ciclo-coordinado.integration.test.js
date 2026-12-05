"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose");
const {randomUUID}=require("node:crypto");
const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
const {crearCoordinacionAuditoria}=require("../../core/finanzas/auditoriaCoordinacion.service");
const {crearCicloAuditoria}=require("../../core/finanzas/auditoriaAutomatica.service");
const {registrarHallazgo}=require("../../core/finanzas/auditoriaHistorial.service");
const uri=process.env.TEST_MONGO_URI;
test("real Mongo coordinated cycle contention, expiry and finding retry",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async()=>{
 const dbName="gruk_audit_ci_"+randomUUID().replace(/-/g,"");
 const a=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000}),b=mongoose.createConnection(uri,{dbName,serverSelectionTimeoutMS:5000});
 try{
 await Promise.all([a.asPromise(),b.asPromise()]);
 const es=require("../../models/Empresa").schema,as=require("../../intelligence/models/CerebroAuditoria").schema;
 const A=a.model("Empresa",es),B=b.model("Empresa",es),HA=a.model("CerebroAuditoria",as),HB=b.model("CerebroAuditoria",as);
 await Promise.all([A.init(),HA.init()]);
 const id=new mongoose.Types.ObjectId(),sedeId=new mongoose.Types.ObjectId(),cuentaId=new mongoose.Types.ObjectId();
 await A.collection.insertOne({_id:id,empresaId:"test",estado:"activa"});
 const fila={_id:cuentaId,empresaId:id,sedeId,moneda:"COP"};
 const query={select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},lean(){return this;},async exec(){return [fila];}};
 const CuentaTesoreria={find:()=>query};
 const informe=({scope})=>({scope:{...scope,periodo:"p"},capturadoAt:"2026-12-04T00:00:00.000Z",controles:[{control:"AF-C003",version:"1",estado:"HALLAZGO",codigo:"DUPLICADO"}]});
 const crear=(Empresa,Auditoria,ejecutar,ttlMs=10000)=>crearCicloAuditoria({CuentaTesoreria,ejecutar,coordinar:crearCoordinacionAuditoria({proveedor:crearProveedorMongo({Empresa,ttlMs})}),registrar:(datos,{session})=>registrarHallazgo(datos,{Auditoria,session})});
 const segundo=crear(B,HB,async args=>informe(args));
 const primero=crear(A,HA,async args=>{const r=await segundo();assert.equal(r.informes[0].estado,"OCUPADO");return informe(args);});
 assert.equal((await primero()).historial.registrados,1);
 assert.equal((await segundo()).historial.existentes,1);
 assert.equal(await HA.countDocuments(),1);
 const vencido=crear(A,HA,async args=>{await new Promise(r=>setTimeout(r,1200));return {...informe(args),capturadoAt:"2026-12-04T01:00:00.000Z"};},1000);
 assert.equal((await vencido()).historial.errores,1);
 assert.equal(await HA.countDocuments(),1);
 }finally{try{if(a.readyState===1)await a.dropDatabase();}finally{await Promise.all([a.close(),b.close()]);}}
});
