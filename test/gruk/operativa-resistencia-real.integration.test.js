"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
const {registrarSeguimiento}=require("../../core/operaciones/auditoriaOperativaSeguimiento.service");
const {registrarMejoras}=require("../../core/operaciones/auditoriaOperativaMejoras.service");
const {leerPendientes,confirmarRecepcion}=require("../../core/operaciones/auditoriaOperativaOutbox.service");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
function informe(empresaId,sedeId,corte,observado=true){
 const controles=Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0"),estado:"NO_EVALUABLE",evidencia:{}}));
 Object.assign(controles[3],{estado:observado?"OBSERVACION":"MEDIDO",codigo:observado?"CONDICION_REGISTRADA":"SIN_CONDICION_REGISTRADA",evidencia:{registros:120,observados:observado?18:0}});
 Object.assign(controles[33],{estado:observado?"OBSERVACION":"MEDIDO",codigo:observado?"HIPOTESIS_REQUIERE_VERIFICACION":"SIN_DISPARADOR_REGISTRADO",evidencia:{prioridad:"REVISION"}});
 return {scope:{empresaId,sedeId,corte},completo:true,controles};
}
test("real Mongo operational lifecycle survives reconnect, concurrent replay and transaction rollback",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:90000},async()=>{
 const dbName="gruk_op_resistencia_"+randomUUID().replace(/-/g,"");
 let db;
 const conectar=async()=>{
  db=mongoose.createConnection(URI,{dbName,serverSelectionTimeoutMS:5000});await db.asPromise();
  const Empresa=db.model("ResistenciaEmpresa",new mongoose.Schema({estado:String},{strict:false}));
  const om=require("../../models/AuditoriaOperativaOutbox"),sm=require("../../models/AuditoriaOperativaSeguimiento");
  const Outbox=db.model(om.modelName,om.schema,om.collection.name),Seguimiento=db.model(sm.modelName,sm.schema,sm.collection.name);
  await Promise.all([Empresa.init(),Outbox.init(),Seguimiento.init()]);
  return {Empresa,Outbox,Seguimiento,coordinar:crearCoordinacionOperativa({Empresa,ttlMs:60000})};
 };
 try{
  let d=await conectar();
  const empresaId=String((await d.Empresa.create({estado:"activa"}))._id),sedeId=String(new mongoose.Types.ObjectId());
  const f=informe(empresaId,sedeId,"2026-11-02T06:00:00.000Z");
  const ejecutar=(report,fail=false)=>d.coordinar(empresaId,({protegido})=>protegido(async session=>{
   await registrarSeguimiento(report,{Seguimiento:d.Seguimiento,Outbox:d.Outbox,session});
   await registrarMejoras(report,d.Outbox,{session});
   if(fail)throw Error("ROLLBACK_CONTROLADO");
  }));
  await assert.rejects(()=>ejecutar(f,true),/ROLLBACK_CONTROLADO/);
  assert.equal(await d.Outbox.countDocuments(),0);assert.equal(await d.Seguimiento.countDocuments(),0);
  const concurrent=await Promise.all(Array.from({length:20},()=>ejecutar(f)));
  assert.ok(concurrent.some(x=>x.estado==="COMPLETADO"));
  assert.equal(await d.Outbox.countDocuments(),1);assert.equal(await d.Seguimiento.countDocuments(),1);
  await db.close();d=await conectar();
  const pendientes=await leerPendientes(empresaId,d.Outbox);assert.equal(pendientes.length,1);
  assert.equal(pendientes[0].medicion.observados,18);
  await ejecutar(f);assert.equal(await d.Outbox.countDocuments(),1);
  await d.coordinar(empresaId,({protegido})=>protegido(session=>confirmarRecepcion(pendientes[0],d.Outbox,{session})));
  const f2=informe(empresaId,sedeId,"2026-11-03T06:00:00.000Z");
  await ejecutar(f2);assert.equal(await d.Outbox.countDocuments({tipo:"PERSISTENTE"}),1);
  await ejecutar({...informe(empresaId,sedeId,"2026-11-04T05:00:00.000Z",false),completo:false});
  assert.equal(await d.Outbox.countDocuments({tipo:"RESUELTO_OBSERVADO"}),0);
  assert.equal((await d.Seguimiento.findOne().lean()).estado,"ABIERTO");
  await ejecutar(informe(empresaId,sedeId,"2026-11-04T06:00:00.000Z",false));
  assert.equal(await d.Outbox.countDocuments({tipo:"RESUELTO_OBSERVADO"}),1);
  await ejecutar(informe(empresaId,sedeId,"2026-11-05T06:00:00.000Z"));
  assert.equal(await d.Outbox.countDocuments({tipo:"REINCIDENTE"}),1);
  assert.equal((await d.Seguimiento.findOne().lean()).episodio,2);
  await db.close();d=await conectar();
  assert.equal((await leerPendientes(empresaId,d.Outbox)).length,3);
  assert.equal((await leerPendientes("f".repeat(24),d.Outbox)).length,0);
 }finally{if(db){try{if(db.readyState===1)await db.dropDatabase();}finally{await db.close();}}}
});
