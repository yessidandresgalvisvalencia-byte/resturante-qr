"use strict";
// Reconciliation is independent of change streams. Persist per-site success,
// not a global cursor, so restarting cannot erase overdue work.
const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 empresaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 sedeId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 ultimaRevision:{type:Date,required:true},
 siguienteRevision:{type:Date,required:true},
 alcance:{type:String,enum:["VENTANA_MOVIL_24H"],required:true}
},{timestamps:true,versionKey:false});
schema.index({empresaId:1,sedeId:1},{unique:true,name:"uniq_operativa_reconciliacion"});
schema.index({siguienteRevision:1,_id:1},{name:"operativa_reconciliacion_vencida"});
module.exports=mongoose.model("AuditoriaOperativaReconciliacion",schema);
