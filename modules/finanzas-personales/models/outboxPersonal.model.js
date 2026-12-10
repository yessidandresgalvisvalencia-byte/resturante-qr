"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
 eventId:{type:String,required:true,unique:true,index:true},
 eventName:{type:String,enum:Object.values(require("../events/tiposEventoPersonal")),required:true,index:true},
 aggregateType:{type:String,default:"TRANSACCION_PERSONAL"},
 aggregateId:{type:mongoose.Schema.Types.ObjectId,required:true},
 payload:{type:mongoose.Schema.Types.Mixed,required:true},
 estado:{type:String,enum:["PENDIENTE","PUBLICANDO","PUBLICADO","ERROR"],default:"PENDIENTE",index:true},
 acuseVersion:{type:String,enum:["FP_ACUSE_BUS_V1"]},consumidoresConfirmados:{type:Number,min:1,validate:Number.isSafeInteger},
 leaseId:{type:String,maxlength:36},
 reintentoVersion:{type:String,enum:["FP_REINTENTO_OUTBOX_V1"]},reintentarEn:{type:Date},
 intentos:{type:Number,default:0,min:0},publicadoEn:{type:Date,default:null},reclamadoEn:{type:Date,default:null,index:true},ultimoError:{type:String,default:null,maxlength:500}
},{timestamps:true,collection:"fin_outbox_personal"});
schema.index({estado:1,createdAt:1});
module.exports=mongoose.models.FinOutboxPersonal||mongoose.model("FinOutboxPersonal",schema);
