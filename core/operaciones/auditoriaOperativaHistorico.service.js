"use strict";
const {createHash}=require("node:crypto");
const {evaluarAnalitica}=require("./auditoriaOperativaAnalitica.service");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const allowed=Object.freeze({"AO-C001":"tasaPuntosBase","AO-C004":"tasaPuntosBase","AO-C006":"tasaPuntosBase","AO-C021":"promedioMs"});
const fields=["alcance","registros","observados","tasaPuntosBase","completos","incompletos","invalidos","fuera","promedioMs"];
function validarScope(s){return s&&oid(s.empresaId)&&oid(s.sedeId)&&["desde","hasta","corte"].every(k=>iso(s[k]))&&Date.parse(s.desde)<Date.parse(s.hasta)&&Date.parse(s.hasta)<=Date.parse(s.corte)&&Date.parse(s.hasta)-Date.parse(s.desde)<=32*86400000;}
function prepararHistorico(report){
 if(!validarScope(report?.scope)||report.completo!==true||!Array.isArray(report.controles)||report.controles.length>60)throw Error("REPORTE_NO_ACREDITADO");
 const scope=Object.fromEntries(["empresaId","sedeId","desde","hasta","corte"].map(k=>[k,report.scope[k]]));
 const controles=Object.keys(allowed).map(id=>{
  const matches=report.controles.filter(c=>c?.control===id);
  if(matches.length!==1)throw Error("CONTROL_NO_ACREDITADO");
  const c=matches[0];if(typeof c.version!=="string"||!/^\d+\.\d+\.\d+$/.test(c.version)||!["MEDIDO","OBSERVACION","NO_EVALUABLE","ERROR"].includes(c.estado))throw Error("CONTROL_INVALIDO");
  const evidencia={};
  for(const k of fields){const v=c.evidencia?.[k];if(v===undefined)continue;if(k==="alcance"){if(typeof v!=="string"||!/^[A-Z0-9_]{1,160}$/.test(v))throw Error("EVIDENCIA_INVALIDA");}else if(k==="promedioMs"){if(typeof v!=="string"||!/^\d{1,16}$/.test(v))throw Error("EVIDENCIA_INVALIDA");}else if(!Number.isSafeInteger(v)||v<0)throw Error("EVIDENCIA_INVALIDA");evidencia[k]=v;}
  return {control:id,version:c.version,estado:c.estado,evidencia};
 });
 const payload=JSON.stringify({scope,completo:true,controles});
 return {empresaId:scope.empresaId,sedeId:scope.sedeId,desde:new Date(scope.desde),hasta:new Date(scope.hasta),corte:new Date(scope.corte),version:1,payload,hash:createHash("sha256").update(payload).digest("hex")};
}
function recuperarHistorico(doc){
 if(!doc||doc.version!==1||typeof doc.payload!=="string"||doc.payload.length>65536||createHash("sha256").update(doc.payload).digest("hex")!==doc.hash)throw Error("HASH_INVALIDO");
 const r=JSON.parse(doc.payload),p=prepararHistorico(r);
 if(p.payload!==doc.payload||p.empresaId!==String(doc.empresaId)||p.sedeId!==String(doc.sedeId)||+p.desde!==+doc.desde||+p.hasta!==+doc.hasta||+p.corte!==+doc.corte)throw Error("ALCANCE_HISTORICO_INVALIDO");
 return r;
}
// Internal trusted report only. Insert, never overwrite an existing period.
async function guardarHistorico(report,Model,{session}={}){
 const p=prepararHistorico(report);
 const M=Model||require("../../models/AuditoriaOperativaHistorico");
 if(session){
  if(!session.inTransaction())throw Error("TRANSACCION_REQUERIDA");
  const old=await M.findOne({empresaId:p.empresaId,sedeId:p.sedeId,desde:p.desde,hasta:p.hasta,version:1}).session(session).lean();
  if(old){recuperarHistorico(old);return {estado:old.hash===p.hash?"REPETIDO":"PERIODO_YA_CERRADO",hash:old.hash};}
  await M.create([p],{session});return {estado:"GUARDADO",hash:p.hash};
 }
 try{await M.create(p);return {estado:"GUARDADO",hash:p.hash};}
 catch(e){if(e?.code!==11000)throw e;const old=await M.findOne({empresaId:p.empresaId,sedeId:p.sedeId,desde:p.desde,hasta:p.hasta,version:1}).lean();recuperarHistorico(old);return {estado:old.hash===p.hash?"REPETIDO":"PERIODO_YA_CERRADO",hash:old.hash};}
}
async function leerHistoricos(scope,Model){
 if(!validarScope(scope))throw Error("ALCANCE_INVALIDO");
 const M=Model||require("../../models/AuditoriaOperativaHistorico");
 const rows=await M.find({empresaId:scope.empresaId,sedeId:scope.sedeId,hasta:{$lte:new Date(scope.desde)},version:1}).sort({hasta:-1}).limit(52).maxTimeMS(5000).lean();
 return rows.map(recuperarHistorico).map(r=>{if(r.scope.empresaId!==scope.empresaId||r.scope.sedeId!==scope.sedeId)throw Error("ALCANCE_HISTORICO_INVALIDO");return r;});
}
async function analizarHistorico(actual,Model){return evaluarAnalitica({actual,historicos:await leerHistoricos(actual.scope,Model)});}
module.exports={prepararHistorico,recuperarHistorico,guardarHistorico,leerHistoricos,analizarHistorico};
