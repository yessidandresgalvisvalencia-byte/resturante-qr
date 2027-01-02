"use strict";
const mongoose=require("mongoose"),s=new mongoose.Schema({
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},externalId:{type:String,required:true,immutable:true},solicitud:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},
 secuencia:{type:Number,required:true,immutable:true,validate:v=>Number.isSafeInteger(v)&&v>0},hashAnterior:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},hashActual:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},
 anterior:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},posterior:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},outboxEventId:{type:String,required:true,immutable:true},payload:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},fecha:{type:Date,required:true,immutable:true},
 ciclo:{type:mongoose.Schema.Types.Mixed,default:undefined,immutable:true},
 auditoriaContexto:{type:mongoose.Schema.Types.Mixed,default:undefined,immutable:true,select:false}
},{collection:"fin_transferencias_directas_personales_v1",versionKey:false,strict:"throw"});
for(const campos of [{usuarioId:1,externalId:1},{usuarioId:1,secuencia:1},{usuarioId:1,outboxEventId:1}])s.index(campos,{unique:true});
function prohibir(){throw Object.assign(Error("TRANSFERENCIA_DIRECTA_APPEND_ONLY"),{statusCode:409});}
for(const op of ["updateOne","updateMany","replaceOne","findOneAndUpdate","findOneAndReplace","deleteOne","deleteMany","findOneAndDelete","bulkWrite"])s.pre(op,prohibir);
s.pre("deleteOne",{document:true,query:false},prohibir);s.pre("save",function(){if(!this.isNew)prohibir();});
s.set("toJSON",{transform:(_d,r)=>{delete r.auditoriaContexto;return r;}});
module.exports=mongoose.models.TransferenciaDirectaPersonal||mongoose.model("TransferenciaDirectaPersonal",s);
