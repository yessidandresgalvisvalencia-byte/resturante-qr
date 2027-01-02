"use strict";
const mongoose=require("mongoose"),Verificado=require("./reciboRestitucionV81.service"),Aud=require("../security/contextoAuditoriaLedgerBaseV81.service");
const fallo=statusCode=>Object.assign(Error("Recibo base V81 no verificable; conserva solicitud y clave"),{statusCode});
function validarId(id){if(typeof id!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(id))throw fallo(400);return id;}
function publico(usuarioId,e){
 if(!["INGRESO","GASTO"].includes(e?.tipo)||e.userId!==usuarioId||typeof e.montoCentavos!=="bigint"||e.montoCentavos<=0n||e.montoCentavos>99999999999999999n||[e.corrigeId,e.motivo,e.tipoCorregido].some(x=>x!==undefined&&x!==null))throw fallo(409);
 const r={version:1,usuarioId,confirmado:true,modificaCaja:false,certificaEstadoActual:false,evento:{id:e.id,tipo:e.tipo,montoCentavos:String(e.montoCentavos),fechaContable:e.fechaContable,timestamp:e.timestamp,version:e.version,hashAnterior:e.hashAnterior,hashActual:e.hashActual,...Aud.enlace(e)}};if(Buffer.byteLength(JSON.stringify(r),"utf8")>16384)throw fallo(422);return r;
}
async function consultar(usuarioId,id){
 if(typeof usuarioId!=="string"||!mongoose.isValidObjectId(usuarioId))throw fallo(401);id=validarId(id);const u=String(new mongoose.Types.ObjectId(usuarioId));
 return Verificado.leerVerificado(u,eventos=>{const e=eventos.find(x=>x.id===id&&["INGRESO","GASTO"].includes(x.tipo));if(!e)throw fallo(404);return publico(u,e);});
}
module.exports={consultar,publico,validarId};
