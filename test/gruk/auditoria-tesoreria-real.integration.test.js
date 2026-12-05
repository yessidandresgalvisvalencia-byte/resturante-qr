"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {calcularSaldoCuenta}=require("../../core/finanzas/tesoreria.service");
const uri=process.env.TEST_MONGO_URI;
test("real Mongo treasury cutoff excludes future confirmations and reversals",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async()=>{
 const connection=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await connection.asPromise();
 const m=require("../../core/finanzas/models/MovimientoCaja"),modelo=connection.model(m.modelName,m.schema,m.collection.name);
 await modelo.init();
 const oid=()=>new mongoose.Types.ObjectId(),empresaId=oid(),sedeId=oid(),cuentaId=oid(),otra=oid();
 const cuenta={_id:cuentaId,empresaId,sedeId,saldoInicial:1000.01,saldoInicialAt:new Date("2026-11-01")};
 const base={empresaId,sedeId,cuentaTesoreriaId:cuentaId,moneda:"COP",deletedAt:null,tipoAsiento:"CONFIRMACION",direccion:"ENTRADA"};
 const entrada=oid(),revertida=oid();
 const row=(v)=>({...base,claveIdempotencia:randomUUID(),...v});
 await modelo.collection.insertMany([
 row({_id:entrada,monto:500.02,confirmadoAt:new Date("2026-11-02")}),
 row({monto:100.03,direccion:"SALIDA",confirmadoAt:new Date("2026-11-03")}),
 row({_id:revertida,monto:20.01,confirmadoAt:new Date("2026-11-02")}),
 row({monto:20.01,tipoAsiento:"REVERSION",movimientoOriginalId:revertida,confirmadoAt:new Date("2026-11-04")}),
 row({monto:500.02,tipoAsiento:"REVERSION",movimientoOriginalId:entrada,confirmadoAt:new Date("2026-11-07")}),
 row({monto:900,direccion:"SALIDA",confirmadoAt:new Date("2026-11-07")}),
 row({empresaId:otra,monto:99999,confirmadoAt:new Date("2026-11-02")})
 ]);
 const session=await connection.startSession();
 try{await session.withTransaction(async()=>{
 const saldo=await calcularSaldoCuenta(cuenta,session,{hasta:new Date("2026-11-05"),modelo});
 assert.deepEqual(saldo,{saldoInicial:1000.01,entradas:500.02,salidas:100.03,saldoDisponible:1400});
 const posterior=await calcularSaldoCuenta(cuenta,session,{hasta:new Date("2026-11-08"),modelo});
 assert.equal(posterior.saldoDisponible,-0.02);
 },{readConcern:{level:"snapshot"},readPreference:"primary"});}finally{await session.endSession();}
 assert.equal(await modelo.countDocuments(),7);
 await assert.rejects(calcularSaldoCuenta(cuenta,null,{hasta:new Date("2026-10-31"),modelo}),/CORTE_TESORERIA_INVALIDO/);
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});
