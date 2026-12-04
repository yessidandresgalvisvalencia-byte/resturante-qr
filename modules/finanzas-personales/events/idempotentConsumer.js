"use strict";
const mongoose=require("mongoose");
const Evento=require("../models/eventoProcesadoPersonal.model");
function validar(consumidor,event,handler){if(!consumidor||typeof handler!=="function"||!event?.eventId||!event?.eventName||!event?.usuarioId)throw new TypeError("Consumidor/evento inválido");}
async function procesarUnaVez(entrada,handler){return require("./consumidorRecuperablePersonal").procesar(entrada,handler);}

async function procesarUnaVezMongo({consumidor,event},handler){
 validar(consumidor,event,handler);
 const session=await mongoose.startSession();let resultado;
 try{
  try{
   await session.withTransaction(async()=>{
    await Evento.create([{consumidor,eventId:event.eventId,eventName:event.eventName,usuarioId:event.usuarioId}],{session});
    resultado=await handler(event,session);
   },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
  }catch(e){if(e?.code===11000)return{procesado:false,duplicado:true};throw e;}
  return{procesado:true,duplicado:false,resultado};
 }finally{await session.endSession();}
}
module.exports={procesarUnaVez,procesarUnaVezMongo};
