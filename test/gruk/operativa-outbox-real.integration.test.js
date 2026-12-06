"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {construirAlertas,registrarAlertas,leerPendientes,registrarIntento,confirmarRecepcion}=require("../../core/operaciones/auditoriaOperativaOutbox.service");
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

test("real Mongo operational outbox rotates disconnected recipients across bounded pages and process restart",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:90000},async()=>{
 const name="gruk_op_rotation_"+randomUUID().replace(/-/g,"");let db;
 const om=require("../../models/AuditoriaOperativaOutbox");
 async function conectar(){db=mongoose.createConnection(URI,{dbName:name,serverSelectionTimeoutMS:5000});await db.asPromise();const Empresa=db.model("RotacionEmpresa",new mongoose.Schema({estado:String},{strict:false}));const O=db.model(om.modelName,om.schema,om.collection.name);await Promise.all([Empresa.init(),O.init()]);return {Empresa,O,coordinar:crearCoordinacionOperativa({Empresa,ttlMs:60000})};}
 try{
  let d=await conectar();const empresaId=String((await d.Empresa.create({estado:"activa"}))._id),otroId=String((await d.Empresa.create({estado:"activa"}))._id),offline=String(new mongoose.Types.ObjectId()),online=String(new mongoose.Types.ObjectId());
  const {entregarOperativas}=require("../../core/operaciones/auditoriaOperativaSocket.service");
  const jwt=require("jsonwebtoken"),secret="disposable-rotation-fixture-only",usuarioId=String(new mongoose.Types.ObjectId());
  const row=(n,sedeId=offline,tenant=empresaId)=>({_id:new mongoose.Types.ObjectId("00000000"+n.toString(16).padStart(16,"0")),empresaId:tenant,sedeId,clave:n.toString(16).padStart(64,"0"),control:"AO-C034",prioridad:"REVISION",tipo:"NUEVO",estado:"PENDIENTE",hasta:new Date()});
  await d.O.insertMany([...Array.from({length:55},(_,i)=>row(i+1)),row(56,online),row(57,online,otroId)]);
  const auth={empresaId,sedeId:online,usuarioId,rol:"ADMIN_SEDE",identityType:"USUARIO"},token=jwt.sign({sub:usuarioId,empresaId,sedeId:online,rol:auth.rol,identityType:auth.identityType,tokenVersion:0},secret,{algorithm:"HS256",expiresIn:300});
  const recibidas=[];
  const socket={connected:true,auth,handshake:{auth:{token}},timeout(){return this;},emit(event,payload,ack){assert.equal(event,"gruk:auditoria:operativa:alerta");recibidas.push(payload.clave);ack(null,{recibida:true,clave:payload.clave});}};
  const io={of:()=>({sockets:new Map([["online",socket]])})};
  const Usuario={find:()=>({select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},lean:async()=>[]})};
  const ciclo=()=>d.coordinar(empresaId,({protegido})=>entregarOperativas({io,empresaId,Model:d.O,Usuario,protegido,secret,validate:async()=>true,maxIntentos:5}));
  const first=await ciclo();assert.equal(first.resultado.entregas,0);
  assert.equal(await d.O.countDocuments({empresaId,ultimoIntento:{$type:"date"}}),25);
  await db.close();d=await conectar();
  await ciclo();assert.equal(await d.O.countDocuments({empresaId,ultimoIntento:{$type:"date"}}),50);
  await ciclo();assert.deepEqual(recibidas,[row(56,online).clave]);
  assert.equal(await d.O.countDocuments({empresaId,estado:"RECIBIDA"}),1);
  assert.equal(await d.O.countDocuments({empresaId,estado:"PENDIENTE"}),55);
  assert.equal(await d.O.countDocuments({empresaId:otroId,estado:"PENDIENTE",ultimoIntento:null}),1);
  const indexes=await d.O.collection.indexes();
  assert.ok(indexes.some(i=>i.name==="operativa_alertas_rotacion"&&JSON.stringify(i.key)===JSON.stringify({empresaId:1,estado:1,ultimoIntento:1,_id:1})));
  const p=(await leerPendientes(empresaId,d.O))[0];
  await d.coordinar(empresaId,({protegido})=>protegido(async session=>{
   assert.equal(await registrarIntento({...p,sedeId:online},d.O,{session}),false);
   assert.equal(await registrarIntento({...p,empresaId:otroId},d.O,{session}),false);
  }));
 }finally{if(db){try{if(db.readyState===1)await db.dropDatabase();}finally{await db.close();}}}
});
