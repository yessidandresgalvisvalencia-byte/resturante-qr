"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 empresaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 sedeId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 clave:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},
 control:{type:String,required:true,immutable:true,match:/^AO-C0[3-4][0-9]$/},
 prioridad:{type:String,required:true,immutable:true,enum:["REVISION","REVISION_PRIORITARIA"]},
 tipo:{type:String,immutable:true,enum:["NUEVO","PERSISTENTE","ESCALADO","REINCIDENTE","RESUELTO_OBSERVADO","MEJORA_OBSERVADA"],default:"NUEVO"},
 mejora:{type:new mongoose.Schema({antes:Number,despues:Number,unidad:{type:String,enum:["PUNTOS_BASE","MILISEGUNDOS"]},intervencionId:String,referencias:[String],controlAprendizaje:String},{_id:false}),immutable:true,default:undefined},
 medicion:{registros:{type:Number,immutable:true},observados:{type:Number,immutable:true}},
 estado:{type:String,required:true,enum:["PENDIENTE","RECIBIDA"],default:"PENDIENTE"},
 hasta:{type:Date,required:true,immutable:true},
 ultimoIntento:{type:Date,default:null},
 recibidaEn:{type:Date,default:null}
},{timestamps:true,versionKey:false});
schema.index({empresaId:1,sedeId:1,clave:1},{unique:true,name:"uniq_operativa_alerta"});
schema.index({empresaId:1,estado:1,_id:1},{name:"operativa_alertas_pendientes"});
schema.index({empresaId:1,estado:1,ultimoIntento:1,_id:1},{name:"operativa_alertas_rotacion"});
module.exports=mongoose.model("AuditoriaOperativaOutbox",schema);
