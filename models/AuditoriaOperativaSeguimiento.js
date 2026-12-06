"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 empresaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 sedeId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 control:{type:String,required:true,immutable:true,match:/^AO-C0(?:3[3-9]|40)$/},
 estado:{type:String,enum:["ABIERTO","RESUELTO_OBSERVADO"],required:true},
 prioridad:{type:String,enum:["REVISION","REVISION_PRIORITARIA"],required:true},
 episodio:{type:Number,required:true,min:1},
 ultimoCorte:{type:Date,required:true},
 ultimaNotificacion:{type:Date,required:true}
},{timestamps:true,versionKey:false});
schema.index({empresaId:1,sedeId:1,control:1},{unique:true,name:"uniq_operativa_seguimiento"});
module.exports=mongoose.model("AuditoriaOperativaSeguimiento",schema);
