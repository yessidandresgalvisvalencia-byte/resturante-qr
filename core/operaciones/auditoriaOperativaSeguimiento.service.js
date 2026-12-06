"use strict";
const {createHash}=require("node:crypto");
const {evidenciaCuantificada}=require("./auditoriaOperativaMensaje.service");
const {RULES}=require("./auditoriaOperativaDiagnostico.service");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const DAY=86400000;
function decidirSeguimiento(prev,c,corte,principal,{completo=false}={}){
 if(!(corte instanceof Date)||!Number.isFinite(+corte))throw Error("CORTE_INVALIDO");
 if(prev&&+new Date(prev.ultimoCorte)>=+corte)return null;
 if(!c||!RULES.some(r=>r.id===c.control))return null;
 if(c.estado==="OBSERVACION"&&c.codigo==="HIPOTESIS_REQUIERE_VERIFICACION"&&["REVISION","REVISION_PRIORITARIA"].includes(c.evidencia?.prioridad)){
  const prioridad=c.evidencia.prioridad;
  const tipo=!prev?"NUEVO":prev.estado==="RESUELTO_OBSERVADO"?"REINCIDENTE":prev.prioridad==="REVISION"&&prioridad==="REVISION_PRIORITARIA"?"ESCALADO":+corte-+new Date(prev.ultimaNotificacion)>=DAY?"PERSISTENTE":null;
  return {estado:"ABIERTO",prioridad,episodio:!prev?1:prev.episodio+(tipo==="REINCIDENTE"?1:0),ultimoCorte:corte,ultimaNotificacion:tipo?corte:prev.ultimaNotificacion,tipo};
 }
 // Missing evidence, lower priority and a diagnosis with no usable trigger
 // are not sufficient to claim a problem resolved.
 if(completo===true&&prev?.estado==="ABIERTO"&&c.estado==="MEDIDO"&&c.codigo==="SIN_DISPARADOR_REGISTRADO"&&principal?.estado==="MEDIDO"&&principal.codigo==="SIN_CONDICION_REGISTRADA"&&Number.isSafeInteger(principal.evidencia?.registros)&&principal.evidencia.registros>0&&principal.evidencia.observados===0){
  return {estado:"RESUELTO_OBSERVADO",prioridad:prev.prioridad,episodio:prev.episodio,ultimoCorte:corte,ultimaNotificacion:corte,tipo:"RESUELTO_OBSERVADO"};
 }
 return null;
}
async function registrarSeguimiento(informe,{Seguimiento,Outbox,session}={}){
 if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
 const s=informe?.scope;
 if(!s||!oid(s.empresaId)||!oid(s.sedeId)||!Array.isArray(informe.controles)||informe.controles.length!==60||new Set(informe.controles.map(c=>c?.control)).size!==60)throw Error("INFORME_INVALIDO");
 const corte=new Date(s.corte);
 if(!Number.isFinite(+corte)||corte.toISOString()!==s.corte)throw Error("CORTE_INVALIDO");
 const scope={empresaId:s.empresaId,sedeId:s.sedeId};
 let alertas=0;
 for(const rule of RULES){
  const c=informe.controles.find(x=>x.control===rule.id),principal=informe.controles.find(x=>x.control===rule.principal);
  const filtro={...scope,control:rule.id};
  const prev=await Seguimiento.findOne(filtro).session(session).lean();
  const next=decidirSeguimiento(prev,c,corte,principal,{completo:informe.completo===true});
  if(!next)continue;
  const {tipo,...estado}=next;
  await Seguimiento.updateOne(filtro,{$set:estado,$setOnInsert:filtro},{upsert:true,session});
  if(!tipo)continue;
  const clave=createHash("sha256").update(JSON.stringify([s.empresaId,s.sedeId,rule.id,next.episodio,tipo,corte.toISOString()])).digest("hex");
  const a={...scope,control:rule.id,clave,prioridad:next.prioridad,tipo,medicion:evidenciaCuantificada(principal),hasta:corte,estado:"PENDIENTE"};
  await Outbox.updateOne({...scope,clave},{$setOnInsert:a},{upsert:true,session,setDefaultsOnInsert:true});
  alertas++;
 }
 return alertas;
}
module.exports={decidirSeguimiento,registrarSeguimiento};
