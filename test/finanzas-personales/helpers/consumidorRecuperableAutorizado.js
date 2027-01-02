"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),E=require("../../../modules/finanzas-personales/models/eventoProcesadoPersonal.model"),{procesarUnaVez}=require("../../../modules/finanzas-personales/events/idempotentConsumer");
// Conexión existente del fixture autenticado; sin DDL, limpieza ni datos reales.
async function probarConsumidorRecuperableAutorizado(){
 const usuarioId=new mongoose.Types.ObjectId(),e={eventId:"CONSUMO_ENSAYO_"+crypto.randomUUID(),eventName:"GASTO_REGISTRADO",usuarioId:String(usuarioId),payload:{sintetico:true,sinEfectoFinanciero:true}},entrada={consumidor:"ENSAYO_CONSUMO_RECUPERABLE",event:e};let intentos=0;
 await assert.rejects(procesarUnaVez(entrada,async()=>{intentos++;throw Error("DETALLE_PRIVADO");}),x=>x.code==="CONSUMO_PERSONAL_NO_CONFIRMADO");
 const fallido=await E.findOne({consumidor:entrada.consumidor,eventId:e.eventId}).lean();assert.equal(fallido.estadoConsumo,"ERROR");assert.equal(fallido.ultimoError,"CONSUMO_NO_CONFIRMADO");
 assert.equal((await procesarUnaVez(entrada,async()=>{intentos++;return"completado";})).procesado,true);
 const completo=await E.findById(fallido._id).lean();assert.equal(completo.estadoConsumo,"COMPLETADO");assert.deepEqual(completo.procesadoEn,fallido.procesadoEn);assert.equal(completo.contenidoHash,fallido.contenidoHash);assert.equal(completo.leaseId,null);assert.equal((await procesarUnaVez(entrada,async()=>intentos++)).duplicado,true);assert.equal(intentos,2);
 await assert.rejects(procesarUnaVez({...entrada,event:{...e,usuarioId:String(new mongoose.Types.ObjectId())}},async()=>intentos++),x=>x.code==="CONSUMO_PERSONAL_REQUIERE_REVISION");
 assert.equal(await E.countDocuments({consumidor:entrada.consumidor,eventId:e.eventId}),1);assert.deepEqual(await E.findById(fallido._id).lean(),completo);
 console.log("FP_CONSUMIDOR_RECUPERABLE_V1: marcador conservado tras fallo, reintento/completado/replay propio y rechazo ajeno sin borrado");
 await probarConsumidorMongoAutorizado();
}
module.exports={probarConsumidorRecuperableAutorizado};

async function probarConsumidorMongoAutorizado(){
 const {procesarUnaVezMongo}=require("../../../modules/finanzas-personales/events/idempotentConsumer"),C=require("../../../modules/finanzas-personales/models/cuentaFinanciera.model"),u=new mongoose.Types.ObjectId();
 const [cuenta]=await C.create([{usuarioId:u,nombre:"Cuenta sintética para atomicidad de consumidor",tipo:"EFECTIVO",saldoMinor:0}]);
 const e={eventId:"MONGO_CONSUMO_ENSAYO_"+crypto.randomUUID(),eventName:"GASTO_REGISTRADO",usuarioId:String(u),payload:{sintetico:true,sinRegistroContable:true}},entrada={consumidor:"ENSAYO_CONSUMO_MONGO",event:e};
 await assert.rejects(procesarUnaVezMongo(entrada,async(_e,session)=>{
  await C.updateOne({_id:cuenta._id,usuarioId:u},{$inc:{saldoMinor:10}},{session});
  await C.create([{usuarioId:u,nombre:cuenta.nombre,tipo:"EFECTIVO",saldoMinor:0}],{session});
 }),x=>x.code==="CONSUMO_MONGO_NO_CONFIRMADO");
 assert.equal((await C.findById(cuenta._id).lean()).saldoMinor,0);assert.equal(await E.countDocuments({consumidor:entrada.consumidor,eventId:e.eventId}),0);
 const efecto=async(_e,session)=>{await C.updateOne({_id:cuenta._id,usuarioId:u},{$inc:{saldoMinor:10}},{session});};
 assert.equal((await procesarUnaVezMongo(entrada,efecto)).procesado,true);assert.equal((await procesarUnaVezMongo(entrada,efecto)).duplicado,true);assert.equal((await C.findById(cuenta._id).lean()).saldoMinor,10);
 const completo=await E.findOne({consumidor:entrada.consumidor,eventId:e.eventId,usuarioId:u}).lean();assert.equal(completo.versionConsumo,"FP_CONSUMO_MONGO_V1");assert.equal(completo.estadoConsumo,"COMPLETADO");
 const carrera={...entrada,event:{...e,eventId:"MONGO_CARRERA_ENSAYO_"+crypto.randomUUID()}},sumar=async(_e,session)=>{await C.updateOne({_id:cuenta._id,usuarioId:u},{$inc:{saldoMinor:5}},{session});};
 const rs=await Promise.allSettled([procesarUnaVezMongo(carrera,sumar),procesarUnaVezMongo(carrera,sumar)]);assert.ok(rs.some(r=>r.status==="fulfilled"&&r.value.procesado));for(const r of rs)if(r.status==="rejected")assert.equal(r.reason.code,"CONSUMO_MONGO_NO_CONFIRMADO");
 assert.equal((await procesarUnaVezMongo(carrera,sumar)).duplicado,true);assert.equal((await C.findById(cuenta._id).lean()).saldoMinor,15);assert.equal(await E.countDocuments({consumidor:carrera.consumidor,eventId:carrera.event.eventId}),1);
 console.log("FP_CONSUMO_MONGO_ATOMICO_V1: duplicate del handler revierte marcador/efecto sintético; replay/carrera no repiten el incremento de ensayo");
}
