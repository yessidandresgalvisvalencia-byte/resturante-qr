"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {construirAlertas,registrarAlertas,leerPendientes,confirmarRecepcion}=require("../../core/operaciones/auditoriaOperativaOutbox.service");
const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
const {guardarHistorico}=require("../../core/operaciones/auditoriaOperativaHistorico.service");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
function fixture(empresaId="a".repeat(24),sedeId="b".repeat(24)){
 const controles=Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0"),version:"1.0.0",estado:"NO_EVALUABLE",evidencia:{}}));
 Object.assign(controles[32],{estado:"OBSERVACION",codigo:"HIPOTESIS_REQUIERE_VERIFICACION",evidencia:{prioridad:"REVISION"}});
 Object.assign(controles[57],{estado:"OBSERVACION",evidencia:{hallazgos:[{control:"AO-C033",prioridad:"REVISION"}]}});
 return {scope:{empresaId,sedeId,desde:"2026-11-01T05:00:00.000Z",hasta:"2026-11-02T05:00:00.000Z",corte:"2026-11-02T06:00:00.000Z"},completo:true,controles};
}
test("operational alert identity is deterministic and tenant scoped",()=>{const f=fixture();assert.equal(construirAlertas(f).length,1);assert.equal(construirAlertas(f)[0].clave,construirAlertas(f)[0].clave);assert.notEqual(construirAlertas(f)[0].clave,construirAlertas(fixture("c".repeat(24)))[0].clave);});
test("operational alerts reject inconsistent and duplicate findings",()=>{const f=fixture();f.controles[57].evidencia.hallazgos.push(f.controles[57].evidencia.hallazgos[0]);assert.throws(()=>construirAlertas(f),/HALLAZGO_INVALIDO/);const g=fixture();g.controles[32].estado="MEDIDO";assert.throws(()=>construirAlertas(g),/HALLAZGO_NO_ACREDITADO/);});
test("operational outbox requires transaction for mutations",async()=>{await assert.rejects(()=>registrarAlertas(fixture(),{}),/TRANSACCION_REQUERIDA/);await assert.rejects(()=>confirmarRecepcion({},{}),/TRANSACCION_REQUERIDA/);});
test("real Mongo operational outbox atomic close, rollback, replay and scoped receipts",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:90000},async()=>{
 const db=mongoose.createConnection(URI,{dbName:"gruk_op_outbox_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await db.asPromise();
 const Empresa=db.model("OutboxEmpresa",new mongoose.Schema({estado:String},{strict:false}));
 const om=require("../../models/AuditoriaOperativaOutbox"),hm=require("../../models/AuditoriaOperativaHistorico");
 const O=db.model(om.modelName,om.schema,om.collection.name),H=db.model(hm.modelName,hm.schema,hm.collection.name);
 await Promise.all([Empresa.init(),O.init(),H.init()]);
 const emp=await Empresa.create({estado:"activa"}),other=await Empresa.create({estado:"activa"}),empresaId=String(emp._id),sedeId=String(new mongoose.Types.ObjectId());
 const f=fixture(empresaId,sedeId),c=crearCoordinacionOperativa({Empresa,ttlMs:60000});
 await c(empresaId,async({protegido})=>{
  await assert.rejects(()=>protegido(async session=>{await guardarHistorico(f,H,{session});await registrarAlertas(f,O,{session});throw Error("ROLLBACK");}),/ROLLBACK/);
  assert.equal(await H.countDocuments(),0);assert.equal(await O.countDocuments(),0);
  await protegido(async session=>{await guardarHistorico(f,H,{session});await registrarAlertas(f,O,{session});});
  await protegido(async session=>{await registrarAlertas(f,O,{session});});
 });
 assert.equal(await H.countDocuments(),1);assert.equal(await O.countDocuments(),1);
 assert.equal((await leerPendientes(String(other._id),O)).length,0);
 const pending=await leerPendientes(empresaId,O);assert.equal(pending.length,1);
 await c(empresaId,async({protegido})=>{
  assert.equal(await protegido(session=>confirmarRecepcion({...pending[0],sedeId:new mongoose.Types.ObjectId()},O,{session})),false);
  assert.equal(await protegido(session=>confirmarRecepcion(pending[0],O,{session})),true);
  assert.equal(await protegido(session=>confirmarRecepcion(pending[0],O,{session})),false);
  await protegido(session=>registrarAlertas(f,O,{session}));
 });
 assert.equal((await leerPendientes(empresaId,O)).length,0);assert.equal((await O.findOne().lean()).estado,"RECIBIDA");
 }finally{try{if(db.readyState===1)await db.dropDatabase();}finally{await db.close();}}
});
