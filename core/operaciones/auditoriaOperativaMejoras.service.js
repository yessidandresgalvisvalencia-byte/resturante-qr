"use strict";
const {createHash}=require("node:crypto");
const {prepararHistorico,recuperarHistorico}=require("./auditoriaOperativaHistorico.service");
const {CATALOG_APRENDIZAJE,evaluarIntervencion}=require("./auditoriaOperativaAprendizaje.service");
const MAP=Object.freeze({"AO-C047":"AO-C033","AO-C048":"AO-C034","AO-C049":"AO-C036","AO-C050":"AO-C039"});
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function resultadoAcreditado(c){
 const e=c?.evidencia;
 if(!Object.hasOwn(MAP,c?.control)||c.estado!=="MEDIDO"||c.codigo!=="CAMBIO_OBSERVADO"||e?.resultado!=="MEJORA_OBSERVADA"||e.alcance!=="ASOCIACION_TEMPORAL_NO_EFECTO_CAUSAL"||e.ajusteAutomatico!==false||!oid(e.intervencionId)||!Array.isArray(e.referencias)||e.referencias.length!==2||e.referencias[0]===e.referencias[1]||!e.referencias.every(x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)))return null;
 const unidad=c.control==="AO-C050"?"MILISEGUNDOS":"PUNTOS_BASE",max=unidad==="MILISEGUNDOS"?2764800000:10000;
 if(e.unidad!==unidad||![e.antes,e.despues,e.delta].every(Number.isSafeInteger)||e.antes<=0||e.antes>max||e.despues<0||e.despues>=e.antes||e.delta!==e.despues-e.antes)return null;
 return {antes:e.antes,despues:e.despues,unidad,intervencionId:e.intervencionId,referencias:e.referencias.slice(),controlAprendizaje:c.control};
}
async function registrarMejoras(informe,Outbox,{session,Historico,Intervencion}={}){
 if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 const s=informe?.scope;
 if(!s||!oid(s.empresaId)||!oid(s.sedeId)||!Array.isArray(informe.controles)||informe.controles.length!==60||new Set(informe.controles.map(c=>c?.control)).size!==60)throw Error("INFORME_INVALIDO");
 const corte=new Date(s.corte);
 if(!Number.isFinite(+corte)||corte.toISOString()!==s.corte)throw Error("CORTE_INVALIDO");
 let n=0;
 for(const c of informe.controles){
  const mejora=resultadoAcreditado(c);if(!mejora)continue;
  // Recompute from immutable persisted evidence inside the same transaction.
  // Missing evidence suppresses a positive claim, not the entire daily close.
  if(informe.completo!==true||!Historico||!Intervencion||!Outbox.db||Historico.db!==Outbox.db||Intervencion.db!==Outbox.db)continue;
  let post;
  try{post=prepararHistorico(informe);}catch{continue;}
  if(post.hash!==mejora.referencias[1])continue;
  const scope={empresaId:s.empresaId,sedeId:s.sedeId};
  const antes=await Historico.findOne({...scope,version:1,hash:mejora.referencias[0]}).session(session).lean();
  const despues=await Historico.findOne({...scope,version:1,hash:post.hash}).session(session).lean();
  const catalogo=CATALOG_APRENDIZAJE.find(x=>x.id===c.control);
  const i=await Intervencion.findOne({...scope,_id:mejora.intervencionId,area:catalogo.area,estado:"IMPLEMENTADA"}).session(session).lean();
  if(!antes||!despues||!i||String(i._id)!==mejora.intervencionId||String(i.empresaId)!==s.empresaId||String(i.sedeId)!==s.sedeId||i.area!==catalogo.area||i.estado!=="IMPLEMENTADA"||i.baseHash!==antes.hash||i.periodoMs!==+post.hasta-+post.desde||!(i.fecha instanceof Date)||!Number.isFinite(+i.fecha))continue;
  try{
   const previo=recuperarHistorico(antes),posterior=recuperarHistorico(despues);
   if(previo.scope.empresaId!==s.empresaId||previo.scope.sedeId!==s.sedeId||posterior.scope.empresaId!==s.empresaId||posterior.scope.sedeId!==s.sedeId||despues.payload!==post.payload)continue;
   const recalculado=resultadoAcreditado(evaluarIntervencion({antes,despues,intervencion:{id:String(i._id),...scope,area:i.area,fecha:i.fecha.toISOString(),estado:i.estado}}).find(x=>x.control===c.control));
   if(!recalculado||JSON.stringify(recalculado)!==JSON.stringify(mejora))continue;
  }catch{continue;}
  const clave=createHash("sha256").update(JSON.stringify([s.empresaId,s.sedeId,c.control,mejora.intervencionId,...mejora.referencias])).digest("hex");
  const a={empresaId:s.empresaId,sedeId:s.sedeId,clave,control:MAP[c.control],prioridad:"REVISION",tipo:"MEJORA_OBSERVADA",hasta:corte,estado:"PENDIENTE",mejora};
  const r=await Outbox.updateOne({empresaId:a.empresaId,sedeId:a.sedeId,clave},{$setOnInsert:a},{upsert:true,session,setDefaultsOnInsert:true});
  n+=r.upsertedCount||0;
 }
 return n;
}
module.exports={MAP,resultadoAcreditado,registrarMejoras};
