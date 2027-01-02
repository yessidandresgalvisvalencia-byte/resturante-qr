"use strict";
// Sólo invocado por preflight autorizado sobre base sintética ya validada vacía.
// Monta rutas reales sólo en ensayo loopback sintético. No tiene modo producción.
const assert=require("node:assert/strict"),{randomUUID}=require("node:crypto");
const {crearCoordinador}=require("../../../modules/finanzas-personales/services/coordinacionSesionPersonal.service");
const {crearBloqueo}=require("../../../modules/finanzas-personales/services/bloqueoSesionPersonal.service");
const {crearRepositorio}=require("../../../modules/finanzas-personales/services/repositorioSesionTransaccionalPersonal.service");
async function ensayar({root,base,conectar,BSON}){
 if(!/^gruk_v81_restore_test_3220000000000001$/.test(base))throw Error("Base sintética de sesiones inválida");
 const db=root.db(base),sesiones=db.collection("fin_sesiones_conversacionales_personales"),contexto=db.collection("fin_contexto_conversacional_personal");
 for(const c of [sesiones,contexto])assert.equal((await db.listCollections({name:c.collectionName}).toArray()).length,0,"Colección sintética ocupada");
 await db.createCollection(sesiones.collectionName);await db.createCollection(contexto.collectionName);
 for(const campo of ["sesionId","solicitudId"])await sesiones.createIndex({usuarioId:1,[campo]:1},{unique:true});
 await sesiones.createIndex({usuarioId:1,cierreDe:1},{unique:true,partialFilterExpression:{cierreDe:{$type:"string"}}});
 await contexto.createIndex({usuarioId:1},{unique:true});
 const a=new BSON.ObjectId(),b=new BSON.ObjectId(),ids=Array.from({length:4},()=>"cs_"+randomUUID());
 const originales=ids.map((sesionId,i)=>({usuarioId:i===3?b:a,sesionId,solicitudId:"sesion_sintetica00"+i,tipo:"APERTURA",creadoEn:new Date()}));
 await sesiones.insertMany(originales);
 await contexto.insertOne({usuarioId:a,revisionSesiones:0,etiqueta:"Conservar contexto sintético",usosPrueba:0});
 const antes=await sesiones.find({tipo:"APERTURA"},{raw:true}).sort({_id:1}).toArray();
 const rol="fp_sesiones_r409",user="fp_sesiones_app_r409",password="fp_sesiones_local_sintetico_r409";
 await db.command({createRole:rol,privileges:[
  {resource:{db:base,collection:sesiones.collectionName},actions:["find","insert","listIndexes"]},
  {resource:{db:base,collection:contexto.collectionName},actions:["find","insert","update","listIndexes"]},
  {resource:{db:base,collection:"fin_identidades_personales"},actions:["find"]},
  {resource:{db:base,collection:"fin_suscripciones"},actions:["find"]}
 ],roles:[]});
 await db.command({createUser:user,pwd:password,roles:[{role:rol,db:base}]});
 const app=await conectar(base,{username:user,password});
 let observar=true;const comandos=[];
 app.on("commandStarted",e=>{if(observar&&["find","insert","update"].includes(e.commandName))comandos.push({nombre:e.commandName,transaccion:e.command.autocommit===false,lsid:!!e.command.lsid});});
 const transaccion=require("../../../modules/finanzas-personales/services/gestorTransaccionSesionPersonal.service").crearGestor({iniciarSesion:()=>app.startSession()});
 const col=app.db(base).collection(sesiones.collectionName),ctx=app.db(base).collection(contexto.collectionName);
 const deps={transaccion,bloquear:crearBloqueo({coleccion:ctx}),sesiones:s=>crearRepositorio({coleccion:col,sesionMongo:s})},co=crearCoordinador(deps),auth={userId:a.toHexString(),verificado:true};
 const accion=async({sesionMongo})=>ctx.updateOne({usuarioId:a},{$inc:{usosPrueba:1}},{session:sesionMongo});
 try{
  // Uso antes de cierre, cierre antes de uso y replay confirmado.
  await co.usar(auth,ids[0],accion);
  const cierre=await co.cerrar(auth,ids[0],"cierre_sintetico001",{confirmacion:"CERRAR_SESION"});
  const contextoCerrado=await contexto.findOne({usuarioId:a},{raw:true});
  const fuentesRecibo=await sesiones.find({},{raw:true}).sort({_id:1}).toArray();
  const recuperado=await transaccion(s=>crearRepositorio({coleccion:col,sesionMongo:s}).consultarCierre(auth,ids[0],"cierre_sintetico001"));
  assert.equal(recuperado.cierreId,cierre.cierreId);
  assert.deepEqual(await contexto.findOne({usuarioId:a},{raw:true}),contextoCerrado);
  assert.deepEqual(await sesiones.find({},{raw:true}).sort({_id:1}).toArray(),fuentesRecibo);
  console.log("FP_RECIBO_CIERRE_SESION_SOLO_LECTURA_R413");
  await assert.rejects(co.usar(auth,ids[0],accion),e=>e.statusCode===409);
  assert.deepEqual(await contexto.findOne({usuarioId:a},{raw:true}),contextoCerrado);
  // Abortar acción y luego abortar un cierre ya insertado revierte contador y efectos.
  await assert.rejects(co.usar(auth,ids[1],async p=>{await accion(p);throw Error("abortar acción");}),/abortar acción/);
  assert.deepEqual(await contexto.findOne({usuarioId:a},{raw:true}),contextoCerrado);
  const aborta=crearCoordinador({...deps,transaccion:fn=>transaccion(async s=>{await fn(s);throw Error("abortar cierre");})});
  await assert.rejects(aborta.cerrar(auth,ids[1],"cierre_rollback001",{confirmacion:"CERRAR_SESION"}),/abortar cierre/);
  assert.equal(await sesiones.countDocuments({cierreDe:ids[1]}),0);
  assert.deepEqual(await contexto.findOne({usuarioId:a},{raw:true}),contextoCerrado);
  // Conflicto real: uso puede preceder al cierre o ser rechazado después; jamás uso tardío.
  const carrera=await Promise.allSettled([
   co.usar(auth,ids[1],accion),
   co.cerrar(auth,ids[1],"cierre_carrera001",{confirmacion:"CERRAR_SESION"})
  ]);
  assert.equal(carrera[1].status,"fulfilled");
  if(carrera[0].status==="rejected")assert.equal(carrera[0].reason.statusCode,409);
  const usos=1+(carrera[0].status==="fulfilled"?1:0);
  assert.equal((await contexto.findOne({usuarioId:a})).usosPrueba,usos);
  assert.equal(await sesiones.countDocuments({cierreDe:ids[1]}),1);
  await assert.rejects(co.usar(auth,ids[1],accion),e=>e.statusCode===409);
  const replay=await co.cerrar(auth,ids[0],"cierre_sintetico001",{confirmacion:"CERRAR_SESION"});
  assert.equal(replay.cierreId,cierre.cierreId);assert.equal(await sesiones.countDocuments({cierreDe:ids[0]}),1);
  // Dueño ajeno no deja siquiera el guard insertado en la transacción abortada.
  const authB={userId:b.toHexString(),verificado:true};
  await assert.rejects(co.usar(authB,ids[2],()=>assert.fail("No autorizar otro dueño")),e=>e.statusCode===404);
  assert.equal(await contexto.countDocuments({usuarioId:b}),0);
  const primera=await Promise.allSettled([co.usar(authB,ids[3],async()=>"ok"),co.usar(authB,ids[3],async()=>"ok")]);
  const confirmadas=primera.filter(x=>x.status==="fulfilled").length;assert.ok(confirmadas>=1);
  for(const r of primera)if(r.status==="rejected")assert.equal(r.reason.code,11000);
  assert.equal(await contexto.countDocuments({usuarioId:b}),1);
  assert.equal((await contexto.findOne({usuarioId:b})).revisionSesiones,confirmadas);
  observar=false;
  await require('./reciboSesionHttpMongoAutorizado').ensayar({db,base,user,password,a,b,id:ids[0],cierre});
  for(const fn of [()=>col.updateOne({usuarioId:a},{$set:{tipo:"CIERRE"}}),()=>col.deleteOne({usuarioId:a})])await assert.rejects(fn(),e=>e.code===13);
  assert.deepEqual(await sesiones.find({tipo:"APERTURA"},{raw:true}).sort({_id:1}).toArray(),antes);
  assert.ok(comandos.length>15);assert.ok(comandos.every(x=>x.transaccion&&x.lsid));
  assert.equal((await contexto.findOne({usuarioId:a})).etiqueta,"Conservar contexto sintético");
  console.log("FP_COORDINACION_SESION_MONGO_R409",JSON.stringify({datos:"sinteticos",transaccionesSnapshotMajority:true,comandosSesionExplicita:comandos.length,usoYCierreSerializados:true,rollbackAccionYCierre:true,replaySinDuplicar:true,otroDueno404:true,primerasConfirmadas:confirmadas,originalesBSONIntactos:true,rolNiegaUpdateDeleteSesiones:true,modificaCaja:false,habilitaProduccion:false}));
 }finally{await app.close();}
}
module.exports={ensayar};
