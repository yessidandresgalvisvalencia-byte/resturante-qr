"use strict";
const cron=require("node-cron");
const {crearCicloOperativo}=require("../../core/operaciones/auditoriaOperativaAutomatica.service");
let task=null;
function iniciarAuditoriaOperativaJob(){
 if(process.env.NODE_ENV==="production"||process.env.GRUK_AUDITORIA_OPERATIVA_AUTO!=="true")return null;
 if(task)return task;
 const Sede=require("../../models/sede"),Empresa=require("../../models/Empresa"),Historico=require("../../models/AuditoriaOperativaHistorico");
 const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
 const ciclo=crearCicloOperativo({Sede,Empresa,Historico,coordinar:crearCoordinacionOperativa({Empresa})});
 task=cron.schedule("25 * * * *",async()=>{
  try{
   // Never run without the database uniqueness guarantee.
   const indexes=await Historico.collection.indexes();
   const index=indexes.find(i=>i.name==="uniq_operativa_periodo_v1");
   if(!index?.unique||index.sparse||index.partialFilterExpression||JSON.stringify(index.key)!==JSON.stringify({empresaId:1,sedeId:1,desde:1,hasta:1,version:1})){console.warn("[GRUK OPERATIVA] indice requerido no disponible");return;}
   console.info("[GRUK OPERATIVA] ciclo",await ciclo());
  }catch{console.error("[GRUK OPERATIVA] ciclo no disponible");}
 },{noOverlap:true,timezone:"America/Bogota"});
 return task;
}
module.exports=iniciarAuditoriaOperativaJob;
