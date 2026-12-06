"use strict";
const {randomUUID}=require("node:crypto");
const mongoose=require("mongoose");
// Separate namespace; never modify financial coordination.
function crearCoordinacionOperativa({Empresa,ttlMs=120000}={}){
 if(!Empresa||!Number.isSafeInteger(ttlMs)||ttlMs<1000||ttlMs>300000)throw Error("CONFIGURACION_INVALIDA");
 const campo="auditoriaOperativaLease",col=Empresa.collection;
 const base=empresaId=>{if(typeof empresaId!=="string"||!/^[a-f0-9]{24}$/.test(empresaId))throw Error("ALCANCE_INVALIDO");return {_id:new mongoose.Types.ObjectId(empresaId),estado:"activa"};};
 return async function coordinar(empresaId,ejecutar){
  const scope=base(empresaId);
  if(typeof ejecutar!=="function")throw Error("EFECTO_INVALIDO");
  const token=randomUUID();
  const doc=await col.findOneAndUpdate({...scope,$expr:{$lte:[{$ifNull:["$"+campo+".hasta",new Date(0)]},"$$NOW"]}},[{$set:{[campo]:{token,fence:{$add:[{$ifNull:["$"+campo+".fence",mongoose.mongo.Long.ZERO]},mongoose.mongo.Long.ONE]},hasta:{$add:["$$NOW",ttlMs]}}}}],{returnDocument:"after",projection:{[campo]:1},writeConcern:{w:"majority"}});
  if(!doc)return {estado:"OCUPADO"};
  const fence=mongoose.mongo.Long.fromString(String(doc[campo].fence));
  const owned={...scope,[campo+".token"]:token,[campo+".fence"]:fence};
  const protegido=async efecto=>{
   if(typeof efecto!=="function")throw Error("EFECTO_INVALIDO");
   const session=await Empresa.db.startSession();
   try{return await session.withTransaction(async()=>{
    const r=await col.updateOne({...owned,$expr:{$gt:["$"+campo+".hasta","$$NOW"]}},{$set:{[campo+".marca"]:randomUUID()}},{session});
    if(r.matchedCount!==1)throw Error("FENCE_OBSOLETO");
    return efecto(session);
   },{readPreference:"primary",readConcern:{level:"snapshot"},writeConcern:{w:"majority"}});}
   finally{await session.endSession();}
  };
  try{return {estado:"COMPLETADO",resultado:await ejecutar({protegido,fence:String(fence)})};}
  finally{await col.updateOne(owned,{$set:{[campo+".hasta"]:new Date(0)},$unset:{[campo+".token"]:""}},{writeConcern:{w:"majority"}});}
 };
}
module.exports={crearCoordinacionOperativa};
