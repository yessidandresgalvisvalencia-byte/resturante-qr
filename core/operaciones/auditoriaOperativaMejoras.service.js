"use strict";
const {createHash}=require("node:crypto");
const MAP=Object.freeze({"AO-C047":"AO-C033","AO-C048":"AO-C034","AO-C049":"AO-C036","AO-C050":"AO-C039"});
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function resultadoAcreditado(c){
 const e=c?.evidencia;
 if(!Object.hasOwn(MAP,c?.control)||c.estado!=="MEDIDO"||c.codigo!=="CAMBIO_OBSERVADO"||e?.resultado!=="MEJORA_OBSERVADA"||e.alcance!=="ASOCIACION_TEMPORAL_NO_EFECTO_CAUSAL"||e.ajusteAutomatico!==false||!oid(e.intervencionId)||!Array.isArray(e.referencias)||e.referencias.length!==2||!e.referencias.every(x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)))return null;
 const unidad=c.control==="AO-C050"?"MILISEGUNDOS":"PUNTOS_BASE",max=unidad==="MILISEGUNDOS"?2764800000:10000;
 if(e.unidad!==unidad||![e.antes,e.despues,e.delta].every(Number.isSafeInteger)||e.antes<=0||e.antes>max||e.despues<0||e.despues>=e.antes||e.delta!==e.despues-e.antes)return null;
 return {antes:e.antes,despues:e.despues,unidad,intervencionId:e.intervencionId,referencias:e.referencias.slice(),controlAprendizaje:c.control};
}
async function registrarMejoras(informe,Outbox,{session}={}){
 if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 const s=informe?.scope;
 if(!s||!oid(s.empresaId)||!oid(s.sedeId)||!Array.isArray(informe.controles)||informe.controles.length!==60||new Set(informe.controles.map(c=>c?.control)).size!==60)throw Error("INFORME_INVALIDO");
 const corte=new Date(s.corte);
 if(!Number.isFinite(+corte)||corte.toISOString()!==s.corte)throw Error("CORTE_INVALIDO");
 let n=0;
 for(const c of informe.controles){
  const mejora=resultadoAcreditado(c);if(!mejora)continue;
  const clave=createHash("sha256").update(JSON.stringify([s.empresaId,s.sedeId,c.control,mejora.intervencionId,...mejora.referencias])).digest("hex");
  const a={empresaId:s.empresaId,sedeId:s.sedeId,clave,control:MAP[c.control],prioridad:"REVISION",tipo:"MEJORA_OBSERVADA",hasta:corte,estado:"PENDIENTE",mejora};
  const r=await Outbox.updateOne({empresaId:a.empresaId,sedeId:a.sedeId,clave},{$setOnInsert:a},{upsert:true,session,setDefaultsOnInsert:true});
  n+=r.upsertedCount||0;
 }
 return n;
}
module.exports={MAP,resultadoAcreditado,registrarMejoras};
