"use strict";
const {randomUUID}=require("node:crypto");
const mongoose=require("mongoose");
// Existing Empresa collection; no upsert, no new collection or index.
function crearProveedorMongo({Empresa=require("../../models/Empresa"),ttlMs=60000}={}){
 if(!Number.isSafeInteger(ttlMs)||ttlMs<1000||ttlMs>300000)throw Error("TTL_INVALIDO");
 const campo="auditoriaCoordinacion";
 const base=s=>{if(!s||s.recurso!=="AUDITORIA_FINANCIERA"||typeof s.empresaId!=="string"||!/^[a-f0-9]{24}$/.test(s.empresaId))throw Error("ALCANCE_INVALIDO");return {_id:new mongoose.Types.ObjectId(s.empresaId),estado:"activa"};};
 const vigente=(s,l)=>({...base(s),[campo+".token"]:l.token,[campo+".fence"]:mongoose.mongo.Long.fromString(l.fence),$expr:{$gt:["$"+campo+".hasta","$$NOW"]}});
 const col=Empresa.collection;
 return {
 async adquirir(s){
 const token=randomUUID();
 const doc=await col.findOneAndUpdate({...base(s),$expr:{$lte:[{$ifNull:["$"+campo+".hasta",new Date(0)]},"$$NOW"]}},[{$set:{[campo]:{token,fence:{$add:[{$ifNull:["$"+campo+".fence",mongoose.mongo.Long.ZERO]},mongoose.mongo.Long.ONE]},hasta:{$add:["$$NOW",ttlMs]}}}}],{returnDocument:"after",projection:{[campo]:1},writeConcern:{w:"majority"}});
 if(!doc)return null;
 return {...s,token,fence:String(doc[campo].fence)};
 },
 async ejecutarProtegido(s,l,efecto){
 const session=await Empresa.db.startSession();
 try{return await session.withTransaction(async()=>{
 // Force a write conflict with any successor acquiring the same company document.
 const r=await col.updateOne(vigente(s,l),{$set:{[campo+".marca"]:randomUUID()}},{session});
 if(r.matchedCount!==1)throw Error("FENCE_OBSOLETO");
 // Only transactional Mongo effects using this session are permitted; never Socket.IO.
 return efecto(session);
 },{readPreference:"primary",readConcern:{level:"snapshot"},writeConcern:{w:"majority"}});}
 finally{await session.endSession();}
 },
 async liberar(s,l){
 await col.updateOne({...base(s),[campo+".token"]:l.token,[campo+".fence"]:mongoose.mongo.Long.fromString(l.fence)},{$set:{[campo+".hasta"]:new Date(0)},$unset:{[campo+".token"]:""}},{writeConcern:{w:"majority"}});
 }
 };
}
module.exports={crearProveedorMongo};
