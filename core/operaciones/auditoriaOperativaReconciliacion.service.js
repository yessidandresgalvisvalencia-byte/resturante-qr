"use strict";
const {ejecutarAuditoriaOperativa}=require("./auditoriaOperativaLectura.service");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const DAY=86400000;
// Bounded round-robin reconciliation. The checkpoint records successful
// re-evaluation, not a replay of every historical change or a reconstructed snapshot.
function crearReconciliacionOperativa({Sede,Empresa,Checkpoint,coordinar,seguir,auditar=ejecutarAuditoriaOperativa,indicesValidos,clock=()=>new Date(),limite=5,intervaloMs=300000}={}){
 if(!Sede||!Empresa||!Checkpoint||typeof coordinar!=="function"||typeof seguir!=="function"||typeof indicesValidos!=="function"||!Number.isInteger(limite)||limite<1||limite>25||!Number.isSafeInteger(intervaloMs)||intervaloMs<60000||intervaloMs>DAY)throw Error("CONFIGURACION_INVALIDA");
 let ocupado=false,cursor=null;
 return async function reconciliar(){
  if(ocupado)return {estado:"OCUPADO"};
  ocupado=true;
  const r={estado:"COMPLETADO",consultadas:0,revisadas:0,omitidas:0,pendientes:0,errores:0};
  try{
   if(!await indicesValidos())return {...r,estado:"INDICES_NO_DISPONIBLES"};
   const now=clock();
   if(!(now instanceof Date)||!Number.isFinite(+now))throw Error("RELOJ_INVALIDO");
   const rows=await Sede.find({empresaId:{$ne:null},...(cursor?{_id:{$gt:cursor}}:{})}).select("_id empresaId").sort({_id:1}).limit(limite).maxTimeMS(5000).lean();
   for(const sede of rows){
    r.consultadas++;cursor=sede._id;
    const empresaId=String(sede.empresaId),sedeId=String(sede._id),scope={empresaId,sedeId};
    if(!oid(empresaId)||!oid(sedeId)){r.omitidas++;continue;}
    try{
     if(!await Empresa.exists({_id:empresaId,estado:"activa"}).maxTimeMS(5000)){r.omitidas++;continue;}
     const old=await Checkpoint.findOne(scope).select("siguienteRevision").maxTimeMS(5000).lean();
     if(old&&+new Date(old.siguienteRevision)>+now){r.omitidas++;continue;}
     const result=await coordinar(empresaId,async({protegido})=>{
      const hasta=clock(),desde=new Date(+hasta-DAY);
      if(!Number.isFinite(+hasta)||+hasta<+now)return false;
      const latest=await Checkpoint.findOne(scope).select("siguienteRevision").maxTimeMS(5000).lean();
      if(latest&&+new Date(latest.siguienteRevision)>+hasta)return "REPETIDO";
      const informe=await auditar({auth:{...scope,rol:"DUEÑO",identityType:"ADMIN"},desde,hasta});
      if(!informe?.completo||informe.scope?.empresaId!==empresaId||informe.scope?.sedeId!==sedeId||informe.scope?.desde!==desde.toISOString()||informe.scope?.hasta!==hasta.toISOString()||!Array.isArray(informe.controles)||informe.controles.length!==60||informe.controles.some(c=>c.estado==="ERROR"))return false;
      await protegido(async session=>{
       if(!session?.inTransaction())throw Error("TRANSACCION_REQUERIDA");
       if(!await Sede.exists({_id:sedeId,empresaId}).session(session).maxTimeMS(5000))throw Error("SEDE_FUERA_ALCANCE");
       await seguir(informe,{session});
       await Checkpoint.updateOne(scope,{$set:{ultimaRevision:hasta,siguienteRevision:new Date(+hasta+intervaloMs),alcance:"VENTANA_MOVIL_24H"},$setOnInsert:scope},{upsert:true,session});
      });
      return true;
     });
     if(result.estado==="COMPLETADO"&&result.resultado===true)r.revisadas++;
     else if(result.estado==="COMPLETADO"&&result.resultado==="REPETIDO")r.omitidas++;
     else r.pendientes++;
    }catch{r.errores++;}
   }
   if(rows.length<limite)cursor=null;
   return r;
  }catch{return {...r,estado:"NO_DISPONIBLE",errores:r.errores+1};}
  finally{ocupado=false;}
 };
}
module.exports={crearReconciliacionOperativa};
