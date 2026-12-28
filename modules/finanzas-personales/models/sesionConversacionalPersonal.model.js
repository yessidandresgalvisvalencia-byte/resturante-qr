"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 sesionId:{type:String,required:true,immutable:true},
 solicitudId:{type:String,required:true,immutable:true},
 tipo:{type:String,enum:["APERTURA","CIERRE"],immutable:true},
 cierreDe:{type:String,immutable:true},
 creadoEn:{type:Date,required:true,immutable:true}
},{collection:"fin_sesiones_conversacionales_personales",versionKey:false,autoCreate:false,autoIndex:false});
schema.index({usuarioId:1,sesionId:1},{unique:true});
schema.index({usuarioId:1,solicitudId:1},{unique:true});
schema.index({usuarioId:1,cierreDe:1},{unique:true,partialFilterExpression:{cierreDe:{$type:"string"}}});
module.exports=mongoose.models.SesionConversacionalPersonal||mongoose.model("SesionConversacionalPersonal",schema);
