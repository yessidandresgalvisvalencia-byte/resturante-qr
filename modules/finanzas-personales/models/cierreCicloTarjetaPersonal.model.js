"use strict";
const mongoose=require("mongoose"),s=new mongoose.Schema({
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},solicitudId:{type:String,required:true,immutable:true},originalSolicitudId:{type:String,required:true,immutable:true},tipoOperacion:{type:String,enum:["COMPRA","PAGO"],required:true,immutable:true},
 solicitud:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},decision:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true},reciboOriginalHash:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},
 secuencia:{type:Number,required:true,immutable:true,min:1,validate:Number.isSafeInteger},hashAnterior:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},hashActual:{type:String,required:true,immutable:true,match:/^[a-f0-9]{64}$/},fechaISO:{type:String,required:true,immutable:true},auditoriaContexto:{type:mongoose.Schema.Types.Mixed,required:true,immutable:true,select:false}
},{collection:"fin_cierres_ciclos_tarjetas_personales_v1",strict:"throw",versionKey:false});
s.index({usuarioId:1,solicitudId:1},{unique:true,name:"fp_cierre_ciclo_tarjeta_clave_v1"});
s.index({usuarioId:1,secuencia:1},{unique:true,name:"fp_cierre_ciclo_tarjeta_orden_v1"});
function prohibir(){throw Object.assign(Error("CIERRE_CICLO_TARJETA_APPEND_ONLY"),{statusCode:409});}
for(const op of ["updateOne","updateMany","replaceOne","findOneAndUpdate","findOneAndReplace","deleteOne","deleteMany","findOneAndDelete","bulkWrite"])s.pre(op,prohibir);
s.pre("deleteOne",{document:true,query:false},prohibir);s.pre("save",function(){if(!this.isNew)prohibir();});
module.exports=mongoose.models.CierreCicloTarjetaPersonal||mongoose.model("CierreCicloTarjetaPersonal",s);
