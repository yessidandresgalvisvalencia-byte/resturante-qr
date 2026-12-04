"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 consumidor:{type:String,required:true,maxlength:120,index:true},
 eventId:{type:String,required:true,maxlength:120,index:true},
 eventName:{type:String,required:true,maxlength:120},
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
 versionConsumo:{type:String,enum:["FP_CONSUMO_RECUPERABLE_V1","FP_CONSUMO_MONGO_V1"]},
 contenidoHash:{type:String,match:/^[a-f0-9]{64}$/},
 estadoConsumo:{type:String,enum:["PROCESANDO","COMPLETADO","ERROR"]},
 leaseId:{type:String,maxlength:36},reclamadoEn:{type:Date},completadoEn:{type:Date},ultimoError:{type:String,maxlength:120},
 procesadoEn:{type:Date,default:Date.now,immutable:true}
},{timestamps:false,collection:"fin_eventos_procesados_personal"});
schema.index({consumidor:1,eventId:1},{unique:true});
module.exports=mongoose.models.EventoProcesadoPersonal||mongoose.model("EventoProcesadoPersonal",schema);
