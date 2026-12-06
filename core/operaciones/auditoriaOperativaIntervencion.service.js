"use strict";
const {createHash}=require("node:crypto");
const {recuperarHistorico,prepararHistorico}=require("./auditoriaOperativaHistorico.service");
const {CATALOG_APRENDIZAJE,evaluarIntervencion}=require("./auditoriaOperativaAprendizaje.service");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const hash=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const date=v=>v instanceof Date&&Number.isFinite(+v);
// Internal service: authorization must originate in existing authenticated middleware.
// An attestation is a recorded human declaration, not proof of physical execution.
async function registrarIntervencion({auth,area,evidenciaReferencia,baseHash}={}, {Intervencion,Historico,Sede,coordinar,clock=()=>new Date()}={}){
 if(!auth||!oid(auth.empresaId)||!oid(auth.sedeId)||!oid(auth.usuarioId)||!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)||!["ADMIN","PERSONAL","RESTAURANTE","USUARIO"].includes(auth.identityType)||!CATALOG_APRENDIZAJE.some(c=>c.area===area)||!oid(evidenciaReferencia)||!hash(baseHash))throw Error("ENTRADA_NO_AUTORIZADA");
 if(!Intervencion||!Historico||!Sede||typeof coordinar!=="function"||Intervencion.db!==Historico.db||Intervencion.db!==Sede.db)throw Error("DEPENDENCIAS_INVALIDAS");
 const fecha=clock();if(!date(fecha))throw Error("FECHA_INVALIDA");
 const scope={empresaId:auth.empresaId,sedeId:auth.sedeId};
 const clave=createHash("sha256").update(JSON.stringify([scope.empresaId,scope.sedeId,area,evidenciaReferencia])).digest("hex");
 return coordinar(scope.empresaId,({protegido})=>protegido(async session=>{
  const sede=await Sede.findOne({_id:scope.sedeId,empresaId:scope.empresaId}).select("_id").session(session).lean();
  if(!sede)throw Error("SEDE_NO_AUTORIZADA");
  const old=await Intervencion.findOne({...scope,clave}).session(session).lean();
  if(old){if(old.baseHash!==baseHash)throw Error("INTERVENCION_INMUTABLE");return {estado:"REPETIDO",id:String(old._id)};}
  const base=await Historico.findOne({...scope,hash:baseHash,version:1}).session(session).lean();
  const r=recuperarHistorico(base);
  if(r.scope.empresaId!==scope.empresaId||r.scope.sedeId!==scope.sedeId||Date.parse(r.scope.corte)>+fecha)throw Error("BASE_NO_ACREDITADA");
  const periodoMs=Date.parse(r.scope.hasta)-Date.parse(r.scope.desde);
  const [doc]=await Intervencion.create([{...scope,responsableId:auth.usuarioId,identityType:auth.identityType,clave,area,fecha,estado:"IMPLEMENTADA",evidenciaReferencia,baseHash,periodoMs}],{session});
  return {estado:"REGISTRADO",id:String(doc._id),alcance:"DECLARACION_HUMANA_NO_VERIFICACION_FISICA"};
 }));
}
// Read only; evaluate at most the most recent recorded intervention per target.
async function evaluarIntervencionesRegistradas(actual,{Intervencion,Historico}={}){
 const fallback=evaluarIntervencion();
 if(!Intervencion||!Historico||Intervencion.db!==Historico.db||actual?.completo!==true)return fallback;
 const post=prepararHistorico(actual),scope=actual.scope;
 const result=[];
 for(const c of CATALOG_APRENDIZAJE){
  try{
   const i=await Intervencion.findOne({empresaId:scope.empresaId,sedeId:scope.sedeId,area:c.area,estado:"IMPLEMENTADA",fecha:{$lte:post.desde}}).sort({fecha:-1,_id:-1}).maxTimeMS(5000).lean();
   if(!i){result.push({...fallback.find(x=>x.control===c.id),codigo:"SIN_INTERVENCION_REGISTRADA"});continue;}
   if(String(i.empresaId)!==scope.empresaId||String(i.sedeId)!==scope.sedeId||i.area!==c.area||!date(i.fecha)||i.periodoMs!==+post.hasta-+post.desde)throw Error("INTERVENCION_INVALIDA");
   const base=await Historico.findOne({empresaId:scope.empresaId,sedeId:scope.sedeId,hash:i.baseHash,version:1}).maxTimeMS(5000).lean();
   if(!base||base.hash!==i.baseHash)throw Error("BASE_NO_DISPONIBLE");
   const r=evaluarIntervencion({antes:base,despues:post,intervencion:{id:String(i._id),empresaId:scope.empresaId,sedeId:scope.sedeId,area:i.area,fecha:i.fecha.toISOString(),estado:i.estado}}).find(x=>x.control===c.id);
   result.push(r);
  }catch{result.push({...fallback.find(x=>x.control===c.id),codigo:"INTERVENCION_NO_ACREDITADA"});}
 }
 return result;
}
module.exports={registrarIntervencion,evaluarIntervencionesRegistradas};
