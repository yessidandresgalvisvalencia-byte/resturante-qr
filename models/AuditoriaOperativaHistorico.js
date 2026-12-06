"use strict";
// Store only aggregate metrics, not names, employee IDs or raw records.
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 empresaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 sedeId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 desde:{type:Date,required:true,immutable:true},
 hasta:{type:Date,required:true,immutable:true},
 corte:{type:Date,required:true,immutable:true},
 version:{type:Number,required:true,immutable:true,enum:[1]},
 payload:{type:String,required:true,immutable:true,maxlength:65536},
 hash:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/}
},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({empresaId:1,sedeId:1,desde:1,hasta:1,version:1},{unique:true,name:"uniq_operativa_periodo_v1"});
module.exports=mongoose.model("AuditoriaOperativaHistorico",schema);
