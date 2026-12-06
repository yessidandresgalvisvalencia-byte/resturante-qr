"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 empresaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 sedeId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 responsableId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true,select:false},
 identityType:{type:String,required:true,immutable:true,enum:["ADMIN","PERSONAL","RESTAURANTE","USUARIO"],select:false},
 clave:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},
 area:{type:String,required:true,immutable:true,enum:["AGOTAMIENTO","DESPERDICIO","ANULACIONES","CICLO"]},
 fecha:{type:Date,required:true,immutable:true},
 estado:{type:String,required:true,immutable:true,enum:["IMPLEMENTADA"]},
 evidenciaReferencia:{type:String,required:true,immutable:true,match:/^[a-f0-9]{24}$/},
 baseHash:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},
 periodoMs:{type:Number,required:true,immutable:true,min:1,max:2764800000}
},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({empresaId:1,sedeId:1,clave:1},{unique:true,name:"uniq_operativa_intervencion"});
schema.index({empresaId:1,sedeId:1,area:1,fecha:-1},{name:"operativa_intervencion_area_fecha"});
module.exports=mongoose.model("AuditoriaOperativaIntervencion",schema);
