"use strict";
const mongoose=require("mongoose");
const s=new mongoose.Schema({
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},solicitudId:{type:String,required:true,maxlength:100,immutable:true},tipo:{type:String,enum:["COMPRA","PAGO"],required:true,immutable:true},solicitudHuella:{type:String,required:true,match:/^[a-f0-9]{64}$/,immutable:true},solicitud:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},
 deudaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},transaccionId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},deudaAntes:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},deudaDespues:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},cuentaAntes:{type:mongoose.Schema.Types.Mixed,default:null,immutable:true},cuentaDespues:{type:mongoose.Schema.Types.Mixed,default:null,immutable:true},transaccion:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},evento:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},fecha:{type:Date,required:true,immutable:true},auditoriaContexto:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},hashActual:{type:String,required:true,match:/^[a-f0-9]{64}$/,immutable:true}
},{collection:"fin_recibos_tarjetas_personales_v1",strict:"throw",versionKey:false});
s.index({usuarioId:1,solicitudId:1},{unique:true,name:"fp_tarjeta_recibo_solicitud_v1"});
s.index({usuarioId:1,transaccionId:1},{unique:true,name:"fp_tarjeta_recibo_fuente_v1"});
function prohibir(){throw Object.assign(new Error("RECIBO_TARJETA_APPEND_ONLY"),{statusCode:409});}
for(const op of ["updateOne","updateMany","replaceOne","findOneAndUpdate","findOneAndReplace","deleteOne","deleteMany","findOneAndDelete","bulkWrite"])s.pre(op,prohibir);
s.pre("deleteOne",{document:true,query:false},prohibir);s.pre("save",function(){if(!this.isNew)prohibir();});
module.exports=mongoose.models.ReciboOperacionTarjetaPersonal||mongoose.model("ReciboOperacionTarjetaPersonal",s);
