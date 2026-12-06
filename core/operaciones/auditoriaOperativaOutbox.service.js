"use strict";
const {createHash}=require("node:crypto");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function construirAlertas(informe,{bucket}={}){
 const s=informe?.scope;
 if(!s||!oid(s.empresaId)||!oid(s.sedeId)||!iso(s.hasta)||!Array.isArray(informe.controles)||informe.controles.length!==60||new Set(informe.controles.map(c=>c?.control)).size!==60)throw Error("INFORME_INVALIDO");
 const cierre=bucket===undefined?new Date(s.hasta):bucket;
 if(!(cierre instanceof Date)||!Number.isFinite(+cierre)||+cierre<Date.parse(s.hasta)||+cierre-Date.parse(s.hasta)>86400000)throw Error("BUCKET_INVALIDO");
 const agenda=informe.controles.find(c=>c.control==="AO-C058");
 if(agenda?.estado!=="OBSERVACION")return [];
 const hs=agenda.evidencia?.hallazgos;
 if(!Array.isArray(hs)||hs.length>8)throw Error("AGENDA_INVALIDA");
 const seen=new Set();
 return hs.map(h=>{
  if(!/^AO-C0(?:3[3-9]|40)$/.test(h?.control)||seen.has(h.control)||!["REVISION","REVISION_PRIORITARIA"].includes(h.prioridad))throw Error("HALLAZGO_INVALIDO");
  seen.add(h.control);
  const c=informe.controles.find(x=>x.control===h.control);
  if(c?.estado!=="OBSERVACION"||c.codigo!=="HIPOTESIS_REQUIERE_VERIFICACION"||c.evidencia?.prioridad!==h.prioridad)throw Error("HALLAZGO_NO_ACREDITADO");
  const clave=createHash("sha256").update(JSON.stringify([s.empresaId,s.sedeId,cierre.toISOString(),h.control])).digest("hex");
  return {empresaId:s.empresaId,sedeId:s.sedeId,clave,control:h.control,prioridad:h.prioridad,hasta:cierre,estado:"PENDIENTE"};
 });
}
async function registrarAlertas(informe,Model,{session,bucket}={}){
 if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 const alertas=construirAlertas(informe,{bucket});
 for(const a of alertas)await Model.updateOne({empresaId:a.empresaId,sedeId:a.sedeId,clave:a.clave},{$setOnInsert:a},{upsert:true,session,setDefaultsOnInsert:true});
 return alertas.length;
}
async function leerPendientes(empresaId,Model){
 if(!oid(empresaId))throw Error("ALCANCE_INVALIDO");
 return Model.find({empresaId,estado:"PENDIENTE"}).select("_id empresaId sedeId clave control prioridad tipo medicion mejora").sort({ultimoIntento:1,_id:1}).limit(25).maxTimeMS(5000).lean();
}
async function registrarIntento(a,Model,{session}={}){
 if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 if(!oid(String(a?.empresaId))||!oid(String(a?.sedeId))||!oid(String(a?._id))||!/^[a-f0-9]{64}$/.test(a?.clave))throw Error("ALERTA_INVALIDA");
 const r=await Model.updateOne({_id:a._id,empresaId:a.empresaId,sedeId:a.sedeId,clave:a.clave,estado:"PENDIENTE"},{$currentDate:{ultimoIntento:true}},{session});
 return r.matchedCount===1;
}
async function confirmarRecepcion(a,Model,{session}={}){
 if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 if(!oid(String(a?.empresaId))||!oid(String(a?.sedeId))||!oid(String(a?._id))||!/^[a-f0-9]{64}$/.test(a?.clave))throw Error("ALERTA_INVALIDA");
 const r=await Model.updateOne({_id:a._id,empresaId:a.empresaId,sedeId:a.sedeId,clave:a.clave,estado:"PENDIENTE"},{$set:{estado:"RECIBIDA",recibidaEn:new Date()}},{session});
 return r.modifiedCount===1;
}
module.exports={construirAlertas,registrarAlertas,leerPendientes,registrarIntento,confirmarRecepcion};
