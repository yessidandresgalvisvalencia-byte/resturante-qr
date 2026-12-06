"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {registrarIntervencion,evaluarIntervencionesRegistradas}=require("../../core/operaciones/auditoriaOperativaIntervencion.service");
const {guardarHistorico}=require("../../core/operaciones/auditoriaOperativaHistorico.service");
const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
test("operational intervention rejects unauthorized identities before storage",async()=>{
 await assert.rejects(()=>registrarIntervencion({auth:{rol:"CAJERO"}}),/ENTRADA_NO_AUTORIZADA/);
});
test("operational intervention without registry refuses to infer outcomes",async()=>{
 const r=await evaluarIntervencionesRegistradas({completo:true});
 assert.equal(r.length,4);assert.ok(r.every(c=>c.estado==="NO_EVALUABLE"));
});
test("real Mongo operational intervention attestation replay scope and subsequent comparison",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:90000},async()=>{
 const db=mongoose.createConnection(URI,{dbName:"gruk_op_interv_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await db.asPromise();
 const Empresa=db.model("IntervEmpresa",new mongoose.Schema({estado:String},{strict:false}));
 const Sede=db.model("IntervSede",new mongoose.Schema({empresaId:mongoose.Schema.Types.ObjectId}));
 const hm=require("../../models/AuditoriaOperativaHistorico"),im=require("../../models/AuditoriaOperativaIntervencion");
 const Historico=db.model(hm.modelName,hm.schema,hm.collection.name),Intervencion=db.model(im.modelName,im.schema,im.collection.name);
 await Promise.all([Empresa.init(),Sede.init(),Historico.init(),Intervencion.init()]);
 const emp=await Empresa.create({estado:"activa"}),s=await Sede.create({empresaId:emp._id}),other=await Sede.create({empresaId:new mongoose.Types.ObjectId()});
 const empresaId=String(emp._id),sedeId=String(s._id);
 const report=(desde,hasta,n)=>({scope:{empresaId,sedeId,desde,hasta,corte:hasta},completo:true,controles:["AO-C001","AO-C004","AO-C006","AO-C021"].map(control=>({control,version:"1.0.0",estado:"MEDIDO",evidencia:control==="AO-C021"?{alcance:"COHORTE",completos:10,incompletos:0,invalidos:0,fuera:0,promedioMs:"1000"}:{alcance:"REGISTRADO",registros:100,observados:n,tasaPuntosBase:n*100}}))});
 const a="2026-11-01T05:00:00.000Z",b="2026-11-02T05:00:00.000Z",c="2026-11-03T05:00:00.000Z";
 const base=await guardarHistorico(report(a,b,10),Historico);
 const coordinar=crearCoordinacionOperativa({Empresa}),deps={Intervencion,Historico,Sede,coordinar,clock:()=>new Date(b)};
 const args={auth:{empresaId,sedeId,usuarioId:String(new mongoose.Types.ObjectId()),rol:"DUEÑO",identityType:"ADMIN"},area:"DESPERDICIO",evidenciaReferencia:String(new mongoose.Types.ObjectId()),baseHash:base.hash};
 const first=await registrarIntervencion(args,deps);assert.equal(first.resultado.estado,"REGISTRADO");
 const replay=await registrarIntervencion(args,deps);assert.equal(replay.resultado.estado,"REPETIDO");assert.equal(first.resultado.id,replay.resultado.id);
 await assert.rejects(()=>registrarIntervencion({...args,auth:{...args.auth,sedeId:String(other._id)}},deps),/SEDE_NO_AUTORIZADA/);
 const outcomes=await evaluarIntervencionesRegistradas(report(b,c,5),{Intervencion,Historico});
 const outcome=outcomes.find(x=>x.control==="AO-C048");assert.equal(outcome.evidencia.delta,-500);assert.equal(outcome.evidencia.resultado,"MEJORA_OBSERVADA");assert.equal(outcome.evidencia.ajusteAutomatico,false);
 assert.equal(await Intervencion.countDocuments(),1);
 assert.equal((await Intervencion.findOne().lean()).responsableId,undefined);
 }finally{try{if(db.readyState===1)await db.dropDatabase();}finally{await db.close();}}
});
