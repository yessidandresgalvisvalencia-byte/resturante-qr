"use strict";
const mongoose=require("mongoose"),V=require("../models/vinculoHistoricoV81.model"),Proof=require("./integridadVinculoHistoricoV81.service");
async function consultar(usuarioId,movimientoId){
 if(typeof usuarioId!=="string"||!mongoose.isObjectIdOrHexString(usuarioId)||typeof movimientoId!=="string"||!mongoose.isObjectIdOrHexString(movimientoId))throw Object.assign(Error("Referencia de vínculo inválida"),{statusCode:400});
 const session=await mongoose.startSession();try{return await session.withTransaction(async()=>{const vs=await V.find({usuarioId,movimientoId}).limit(2).maxTimeMS(5000).session(session).lean();if(vs.length===0)throw Object.assign(Error("Recibo propio no encontrado; no confirma rechazo de una solicitud pendiente"),{statusCode:404});if(vs.length!==1)throw Object.assign(Error("Recibo de vínculo no verificable"),{statusCode:409});return Proof.publico(vs[0],usuarioId);},{readConcern:{level:"snapshot"},readPreference:"primary"});}finally{await session.endSession();}
}
module.exports={consultar};
