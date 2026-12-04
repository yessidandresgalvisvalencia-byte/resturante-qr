"use strict";
const mongoose=require("mongoose");
const {Schema}=mongoose;
const HEX=/^[a-f0-9]{64}$/;
const NONEMPTY=/^[A-Za-z0-9_-]{1,128}$/;
const moneySigned=/^-?(0|[1-9][0-9]*)$/;
const original=new Schema({
 usuarioId:{type:String,required:true,match:NONEMPTY},
 movimientoId:{type:String,required:true,match:NONEMPTY},
 tipo:{type:String,required:true,enum:["INGRESO","GASTO","PAGO_DEUDA","COBRO_PRESTAMO"]},
 impactoCaja:{type:Boolean,required:function(){return this.tipo==="PAGO_DEUDA";},default:undefined},
 prestamoId:{type:String,match:/^[a-f0-9]{24}$/i,default:undefined},
 numeroCuota:{type:Number,min:1,max:600,validate:Number.isInteger,default:undefined},
 montoPagadoRealMinor:{type:Number,min:1,validate:Number.isSafeInteger,default:undefined},
 montoMinor:{type:Number,required:true,validate:Number.isSafeInteger,min:1},
 concepto:{type:String,required:true,minlength:1},
 categoria:{type:String,required:true,minlength:1}
},{_id:false,strict:"throw"});
const cambios=new Schema({
 tipo:{type:String,enum:["INGRESO","GASTO","COBRO_PRESTAMO"]},
 montoMinor:{type:Number,validate:{validator:v=>v==null||Number.isSafeInteger(v)&&v>0}},
 concepto:{type:String,minlength:1},
 categoria:{type:String,minlength:1}
},{_id:false,strict:"throw"});
const tarjeta=new Schema({
 version:{type:String,required:true,enum:["FP_COMPENSACION_TARJETA_V1"]},
 tipoOperacion:{type:String,required:true,enum:["COMPRA","PAGO"]},
 deudaId:{type:String,required:true,match:/^[a-f0-9]{24}$/},
 cuentaId:{type:String,default:null,match:/^[a-f0-9]{24}$/},
 solicitudId:{type:String,required:true,match:/^tarjeta_[A-Za-z0-9_-]{8,80}$/},
 reciboHash:{type:String,required:true,match:HEX},
 cupoTotalMinor:{type:Number,required:true,min:1,validate:Number.isSafeInteger},
 deltaDeudaOriginalMinor:{type:String,required:true,match:moneySigned},
 deltaCupoOriginalMinor:{type:String,required:true,match:moneySigned}
},{_id:false,strict:"throw"});
const esTarjeta=function(){return this.version===8||this.version===9;};
const schema=new Schema({
 version:{type:Number,required:true,enum:[1,2,3,4,5,6,7,8,9]},
 usuarioId:{type:String,required:true,match:NONEMPTY},
 movimientoId:{type:String,required:true,match:NONEMPTY},
 tipo:{type:String,required:true,enum:["CORRECCION","ANULACION","RESTAURACION"]},
 secuencia:{type:Number,required:true,validate:{validator:v=>Number.isSafeInteger(v)&&v>0}},
 fechaISO:{type:String,required:true,validate:{validator:v=>typeof v==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString()===v}},
 idempotencyKey:{type:String,required:true,match:NONEMPTY},
 anulacionHash:{type:String,match:HEX,default:undefined,required:function(){return this.tipo==="RESTAURACION";}},
 prevHash:{type:String,required:true,match:HEX},
 hashActual:{type:String,required:true,match:HEX},
 original:{type:original,required:true},
 cambios:{type:cambios,required:true},
 auditoriaContexto:{type:Schema.Types.Mixed,default:undefined,immutable:true},
 deltaCajaMinor:{type:String,required:true,match:moneySigned},
 tarjeta:{type:tarjeta,default:undefined,required:esTarjeta},
 solicitudTarjetaHuella:{type:String,default:undefined,match:HEX},
 ejecucionTarjetaHuella:{type:String,default:undefined,match:HEX},
 deltaDeudaMinor:{type:String,default:undefined,match:moneySigned,required:esTarjeta},
 deltaCupoMinor:{type:String,default:undefined,match:moneySigned,required:esTarjeta}
},{collection:"fin_eventos_compensatorios_personales_v1",strict:"throw",versionKey:false,timestamps:false});
schema.index({usuarioId:1,idempotencyKey:1},{unique:true,name:"fp_compensacion_idempotencia_usuario_v1"});
schema.index({usuarioId:1,secuencia:1},{unique:true,name:"fp_compensacion_orden_usuario_v1"});
schema.index({usuarioId:1,movimientoId:1,secuencia:1},{name:"fp_compensacion_movimiento_v1"});
schema.pre("validate",function(){if([8,9].includes(this.version)||this.tarjeta!==undefined||this.deltaDeudaMinor!==undefined||this.deltaCupoMinor!==undefined||this.solicitudTarjetaHuella!==undefined||this.ejecucionTarjetaHuella!==undefined){const {_id,...e}=this.toObject();require("../services/eventoCompensatorioPersonal.service").validarDocumento(e,e.usuarioId);}});
// Defensa de aplicación, NO sustituto de roles Mongo insert-only ni de garantías de transacción.
function prohibirMutacion(){throw new Error("LEDGER_PERSONAL_APPEND_ONLY: modificación o borrado prohibido");}
schema.pre("save",function(){if(!this.isNew)prohibirMutacion();});
for(const operation of ["updateOne","updateMany","findOneAndUpdate","replaceOne","findOneAndReplace",
 "deleteOne","deleteMany","findOneAndDelete","findOneAndRemove"]){
 schema.pre(operation,{query:true,document:false},prohibirMutacion);
}
schema.pre("deleteOne",{query:false,document:true},prohibirMutacion);
module.exports=mongoose.models.EventoCompensatorioPersonal||
 mongoose.model("EventoCompensatorioPersonal",schema);
