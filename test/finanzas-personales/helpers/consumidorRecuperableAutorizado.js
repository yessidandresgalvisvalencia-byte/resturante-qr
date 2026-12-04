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
}
module.exports={probarConsumidorRecuperableAutorizado};
