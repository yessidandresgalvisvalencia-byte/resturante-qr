"use strict";
// Staging-only scheduler. Production wiring requires distributed fencing.
const {ejecutarAuditoriaOperativa}=require("./auditoriaOperativaLectura.service");
const {guardarHistorico}=require("./auditoriaOperativaHistorico.service");
const DAY=86400000;
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function periodoCerrado(now){
 if(!(now instanceof Date)||!Number.isFinite(+now))throw Error("FECHA_INVALIDA");
 // Daily periods are fixed at midnight Colombia (UTC-05:00).
 const end=Math.floor((+now-5*3600000)/DAY)*DAY+5*3600000;
 return {desde:new Date(end-DAY),hasta:new Date(end)};
}
function crearCicloOperativo({Sede,Empresa,Historico,auditar=ejecutarAuditoriaOperativa,persistir=guardarHistorico,coordinar,encolar,clock=()=>new Date(),limite=10}={}){
 if(encolar&&typeof coordinar!=="function")throw Error("COORDINACION_REQUERIDA");
 if(!Sede||!Empresa||!Historico||!Number.isInteger(limite)||limite<1||limite>25)throw Error("CONFIGURACION_INVALIDA");
 let ocupado=false,cursor=null;
 return async function ciclo(){
  if(ocupado)return {estado:"OCUPADO"};
  ocupado=true;
  const resumen={estado:"COMPLETADO",consultadas:0,guardadas:0,repetidas:0,ocupadas:0,incompletas:0,errores:0,omitidas:0,continuacion:false};
  try{
   const {desde,hasta}=periodoCerrado(clock());
   // Do not close another day's cohort if the sweep crosses midnight.
   const sedes=await Sede.find({empresaId:{$ne:null},...(cursor?{_id:{$gt:cursor}}:{})}).select("_id empresaId").sort({_id:1}).limit(limite).maxTimeMS(5000).lean();
   for(const sede of sedes){
    if(+periodoCerrado(clock()).hasta!==+hasta)break;
    const empresaId=String(sede.empresaId),sedeId=String(sede._id);
    resumen.consultadas++;
    try{
     if(!oid(empresaId)||!oid(sedeId)||!await Empresa.exists({_id:empresaId,estado:"activa"}).maxTimeMS(5000)){resumen.omitidas++;continue;}
     const trabajo=async({protegido}={})=>{
     const existing=await Historico.exists({empresaId,sedeId,desde,hasta,version:1}).maxTimeMS(5000);
     if(existing)return "REPETIDO";
     // Trusted internal job context; not accepted from an HTTP request.
     const informe=await auditar({auth:{empresaId,sedeId,rol:"DUEÑO",identityType:"ADMIN"},desde,hasta});
     if(!informe?.completo||informe.scope?.empresaId!==empresaId||informe.scope?.sedeId!==sedeId||informe.scope?.desde!==desde.toISOString()||informe.scope?.hasta!==hasta.toISOString()||!Array.isArray(informe.controles)||informe.controles.some(c=>c.estado==="ERROR"))return "INCOMPLETO";
     const r=protegido?await protegido(async session=>{
      const guardado=await persistir(informe,Historico,{session});
      // Only enqueue on the initial successful close, in the very same transaction.
      if(guardado.estado==="GUARDADO"&&encolar)await encolar(informe,{session});
      return guardado;
     }):await persistir(informe,Historico);
     return r.estado;
     };
     const resultado=coordinar?await coordinar(empresaId,trabajo):{estado:"COMPLETADO",resultado:await trabajo()};
     if(resultado.estado==="OCUPADO")resumen.ocupadas++;else if(resultado.resultado==="GUARDADO")resumen.guardadas++;else if(["REPETIDO","PERIODO_YA_CERRADO"].includes(resultado.resultado))resumen.repetidas++;else if(resultado.resultado==="INCOMPLETO")resumen.incompletas++;else resumen.errores++;
    }catch{resumen.errores++;}
    finally{cursor=sede._id;}
   }
   if(resumen.consultadas===sedes.length&&sedes.length<limite)cursor=null;
   resumen.continuacion=Boolean(cursor);
   return resumen;
  }catch{return {...resumen,estado:"NO_DISPONIBLE",errores:resumen.errores+1};}
  finally{ocupado=false;}
 };
}
module.exports={periodoCerrado,crearCicloOperativo};
