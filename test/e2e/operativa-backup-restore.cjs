"use strict";
// Real BSON backup/restore drill; intentionally limited to a disposable local
// database. Never accept production URI, database name or credentials.
const assert=require("node:assert/strict"),mongoose=require("mongoose");
const {execFileSync}=require("node:child_process"),{randomUUID,createHash}=require("node:crypto");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
if(process.env.CI!=="true"||process.env.GRUK_OPERATIVA_STAGING_DISPOSABLE!=="1"||process.env.TEST_MONGO_URI!==URI)throw Error("DISPOSABLE_REQUIRED");
const suffix=randomUUID().replace(/-/g,""),source="gruk_op_backup_"+suffix,target="gruk_op_restore_"+suffix;
const names=["AuditoriaOperativaHistorico","AuditoriaOperativaOutbox","AuditoriaOperativaSeguimiento","AuditoriaOperativaReconciliacion","AuditoriaOperativaIntervencion"];
const models=names.map(n=>require("../../models/"+n));
const {guardarHistorico,prepararHistorico}=require("../../core/operaciones/auditoriaOperativaHistorico.service");
const {registrarSeguimiento}=require("../../core/operaciones/auditoriaOperativaSeguimiento.service");
const {leerPendientes,confirmarRecepcion}=require("../../core/operaciones/auditoriaOperativaOutbox.service");
const {mensajeOperativo}=require("../../core/operaciones/auditoriaOperativaMensaje.service");
const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
const container="gruk-operativa-staging",archive="/tmp/gruk-operativa-"+suffix+".archive.gz";
const cmd=(...args)=>execFileSync("docker",["exec",container,...args],{encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:60000});
const digest=docs=>createHash("sha256").update(JSON.stringify(docs)).digest("hex");
async function snapshot(db){
 const result={};
 for(const model of models){
  const collection=db.collection(model.collection.name);
  const docs=await collection.find({}).sort({_id:1}).toArray();
  const indexes=(await collection.indexes()).map(i=>({name:i.name,key:i.key,unique:!!i.unique})).sort((a,b)=>a.name.localeCompare(b.name));
  result[model.collection.name]={count:docs.length,hash:digest(docs),indexes};
 }
 return result;
}
async function main(){
 await mongoose.connect(URI,{dbName:source,serverSelectionTimeoutMS:5000});
 assert.equal(mongoose.connection.name,source);
 await Promise.all(models.map(m=>m.init()));
 const E=mongoose.model("BackupFixtureEmpresa",new mongoose.Schema({estado:String},{strict:false}));
 await E.init();
 const empresaId=String((await E.create({estado:"activa"}))._id),sedeId=String(new mongoose.Types.ObjectId());
 const scope={empresaId,sedeId};
 const [H,O,S,C,I]=models;
 const controles=Array.from({length:60},(_,i)=>({control:"AO-C"+String(i+1).padStart(3,"0"),version:"1.0.0",estado:"NO_EVALUABLE",evidencia:{}}));
 Object.assign(controles[3],{estado:"OBSERVACION",codigo:"CONDICION_REGISTRADA",evidencia:{registros:120,observados:18,tasaPuntosBase:1500,alcance:"MOVIMIENTOS_REGISTRADOS_NO_CAUSALIDAD_NI_COSTO"}});
 Object.assign(controles[33],{estado:"OBSERVACION",codigo:"HIPOTESIS_REQUIERE_VERIFICACION",evidencia:{prioridad:"REVISION"}});
 const report={scope:{...scope,desde:"2026-11-01T05:00:00.000Z",hasta:"2026-11-02T05:00:00.000Z",corte:"2026-11-02T06:00:00.000Z"},completo:true,controles};
 const coordinar=crearCoordinacionOperativa({Empresa:E});
 await coordinar(empresaId,({protegido})=>protegido(async session=>{
  await guardarHistorico(report,H,{session});
  await registrarSeguimiento(report,{Seguimiento:S,Outbox:O,session});
  await C.create([{...scope,ultimaRevision:new Date(report.scope.corte),siguienteRevision:new Date("2026-11-02T06:05:00Z"),alcance:"VENTANA_MOVIL_24H"}],{session});
 }));
 const h=await H.findOne(scope).lean();assert.ok(h);assert.equal(h.hash,prepararHistorico(report).hash);
 await I.create({...scope,responsableId:new mongoose.Types.ObjectId(),identityType:"USUARIO",clave:"a".repeat(64),area:"DESPERDICIO",fecha:new Date("2026-11-02T06:30:00Z"),estado:"IMPLEMENTADA",evidenciaReferencia:String(new mongoose.Types.ObjectId()),baseHash:h.hash,periodoMs:86400000});
 const pending=await leerPendientes(empresaId,O);assert.equal(pending.length,1);
 const pending2={...scope,clave:"b".repeat(64),control:"AO-C034",prioridad:"REVISION",tipo:"PERSISTENTE",medicion:{registros:120,observados:18},estado:"PENDIENTE",hasta:new Date("2026-11-03T06:00:00Z")};
 await O.create(pending2);
 await coordinar(empresaId,({protegido})=>protegido(session=>confirmarRecepcion(pending[0],O,{session})));
 const before=await snapshot(mongoose.connection.db);
 assert.deepEqual(Object.values(before).map(x=>x.count),[1,2,1,1,1]);
 // Source is quiescent. Archive includes indexes; target must not exist.
 assert.equal((await mongoose.connection.db.admin().listDatabases()).databases.some(x=>x.name===target),false);
 cmd("mongodump","--uri",URI,"--db",source,"--archive="+archive,"--gzip");
 cmd("mongorestore","--uri",URI,"--archive="+archive,"--gzip","--nsInclude",source+".*","--nsFrom",source+".*","--nsTo",target+".*","--stopOnError");
 const restored=mongoose.connection.useDb(target,{useCache:true});
 assert.deepEqual(await snapshot(restored.db),before);
 const RO=restored.model(O.modelName,O.schema,O.collection.name);
 const RH=restored.model(H.modelName,H.schema,H.collection.name);
 const remaining=await leerPendientes(empresaId,RO);assert.equal(remaining.length,1);assert.equal(remaining[0].clave,pending2.clave);
 assert.match(mensajeOperativo(remaining[0]).mensaje,/18 de 120/);
 assert.equal((await leerPendientes("f".repeat(24),RO)).length,0);
 assert.equal((await RO.findOne({...scope,clave:pending[0].clave}).lean()).estado,"RECIBIDA");
 assert.equal((await RH.findOne(scope).lean()).hash,h.hash);
 await assert.rejects(()=>RO.create(pending2),e=>e.code===11000);
 assert.deepEqual(await snapshot(mongoose.connection.db),before);
 console.log("PASS operational BSON backup and restore: five collections, six documents, exact hashes, unique indexes, pending vs received alerts, scope isolation, untouched source");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{
 try{if(mongoose.connection.readyState===1&&mongoose.connection.name===source){await mongoose.connection.useDb(target).dropDatabase();await mongoose.connection.dropDatabase();}}finally{await mongoose.disconnect();try{cmd("rm","-f",archive);}catch{}}
});
