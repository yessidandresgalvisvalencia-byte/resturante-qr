"use strict";
const cron=require("node-cron");
const {crearCicloOperativo}=require("../../core/operaciones/auditoriaOperativaAutomatica.service");
let task=null;let deliveryTask=null;
function iniciarAuditoriaOperativaJob({io}={}){
 const {iniciarAutoOperativa,permiteOperativa}=require("../../core/operaciones/auditoriaOperativaActivacion.service");
 if(!iniciarAutoOperativa())return null;
 if(task)return task;
 const Sede=require("../../models/sede"),Empresa=require("../../models/Empresa"),Historico=require("../../models/AuditoriaOperativaHistorico");
 const {crearCoordinacionOperativa}=require("../../core/operaciones/auditoriaOperativaCoordinacion.service");
 const coordinarBase=crearCoordinacionOperativa({Empresa});
 const coordinar=(empresaId,trabajo)=>{
  if(!permiteOperativa("AUTO",empresaId))return Promise.resolve({estado:"NO_AUTORIZADO"});
  return coordinarBase(empresaId,({protegido,fence})=>{
   if(!permiteOperativa("AUTO",empresaId))return false;
   return trabajo({fence,protegido:efecto=>protegido(session=>{
    if(!permiteOperativa("AUTO",empresaId))throw Error("OPERATIVA_DESACTIVADA");
    return efecto(session);
   })});
  });
 };
 const Outbox=require("../../models/AuditoriaOperativaOutbox");
 const Seguimiento=require("../../models/AuditoriaOperativaSeguimiento");
 const Checkpoint=require("../../models/AuditoriaOperativaReconciliacion");
 const {crearReconciliacionOperativa}=require("../../core/operaciones/auditoriaOperativaReconciliacion.service");
 const {registrarSeguimiento}=require("../../core/operaciones/auditoriaOperativaSeguimiento.service");
 const {registrarMejoras}=require("../../core/operaciones/auditoriaOperativaMejoras.service");
 const Intervencion=require("../../models/AuditoriaOperativaIntervencion");
 const seguir=(informe,{session})=>registrarSeguimiento(informe,{Seguimiento,Outbox,session});
 // Closed calendar periods are not interchangeable with rolling 24h lifecycle observations.
 const cerrar=(informe,{session})=>registrarMejoras(informe,Outbox,{session,Historico,Intervencion});
 const {entregarOperativas}=require("../../core/operaciones/auditoriaOperativaSocket.service");
 async function indicesValidos(){
  if(!iniciarAutoOperativa())return false;
  const [h,o,s,r]=await Promise.all([Historico.collection.indexes(),Outbox.collection.indexes(),Seguimiento.collection.indexes(),Checkpoint.collection.indexes()]);
  const valid=(list,name,key)=>list.some(i=>i.name===name&&i.unique&&!i.sparse&&!i.partialFilterExpression&&JSON.stringify(i.key)===JSON.stringify(key));
  const rotacion=o.some(i=>i.name==="operativa_alertas_rotacion"&&!i.sparse&&!i.partialFilterExpression&&JSON.stringify(i.key)===JSON.stringify({empresaId:1,estado:1,ultimoIntento:1,_id:1}));
  return rotacion&&valid(h,"uniq_operativa_periodo_v1",{empresaId:1,sedeId:1,desde:1,hasta:1,version:1})&&valid(o,"uniq_operativa_alerta",{empresaId:1,sedeId:1,clave:1})&&valid(s,"uniq_operativa_seguimiento",{empresaId:1,sedeId:1,control:1})&&valid(r,"uniq_operativa_reconciliacion",{empresaId:1,sedeId:1});
 }
 const ciclo=crearCicloOperativo({Sede,Empresa,Historico,coordinar,encolar:cerrar});
 const {crearVigilanciaOperativa}=require("../../core/operaciones/auditoriaOperativaVigilancia.service");
 const vigilancia=crearVigilanciaOperativa({coordinar,Outbox,indicesValidos,seguir,entregar:io?(empresaId,protegido)=>entregarOperativas({io,empresaId,Model:Outbox,protegido,maxIntentos:5}):null});
 const avisar=evento=>permiteOperativa("AUTO",evento?.payload?.empresaId)&&vigilancia.avisar(evento);
 require("../../core/eventos/eventBus").on("OPERATIVA_PEDIDO_CONFIRMADO",avisar);
 const {crearObservadorOperativo}=require("../../core/operaciones/auditoriaOperativaObservador.service");
 const observador=crearObservadorOperativo({modelos:{Inventario:require("../../models/Inventario"),MovimientoInventario:require("../../models/MovimientoInventario"),Venta:require("../../models/Venta"),Compra:require("../../models/Compra"),AsistenciaLaboral:require("../../models/AsistenciaLaboral"),Pedido:require("../../models/pedido")},avisar,onError:()=>console.warn("[GRUK OPERATIVA] fuente de eventos interrumpida")});
 cron.schedule("*/1 * * * *",()=>{if(!iniciarAutoOperativa())return;observador.iniciar();return vigilancia.revisar().catch(()=>console.warn("[GRUK OPERATIVA] vigilancia no disponible"));},{noOverlap:true,timezone:"America/Bogota"});
 const reconciliar=crearReconciliacionOperativa({Sede,Empresa,Checkpoint,coordinar,seguir,indicesValidos});
 cron.schedule("*/2 * * * *",async()=>{try{console.info("[GRUK OPERATIVA] reconciliacion",await reconciliar());}catch{console.warn("[GRUK OPERATIVA] reconciliacion no disponible");}},{noOverlap:true,timezone:"America/Bogota"});
 let cursor=null;
 if(io)deliveryTask=cron.schedule("*/5 * * * *",async()=>{
  try{
   if(!await indicesValidos())return;
   const empresas=await Empresa.find({estado:"activa",...(cursor?{_id:{$gt:cursor}}:{})}).select("_id").sort({_id:1}).limit(5).maxTimeMS(5000).lean();
   for(const e of empresas){
    const empresaId=String(e._id);
    try{await coordinar(empresaId,({protegido})=>entregarOperativas({io,empresaId,Model:Outbox,protegido,maxIntentos:5}));}
    catch{console.warn("[GRUK OPERATIVA] entrega pendiente");}
    finally{cursor=e._id;}
   }
   if(empresas.length<5)cursor=null;
  }catch{console.error("[GRUK OPERATIVA] entrega no disponible");}
 },{noOverlap:true,timezone:"America/Bogota"});
 task=cron.schedule("25 * * * *",async()=>{
  try{
   // Never run without the database uniqueness guarantee.
   if(!await indicesValidos()){console.warn("[GRUK OPERATIVA] indices requeridos no disponibles");return;}
   console.info("[GRUK OPERATIVA] ciclo",await ciclo());
  }catch{console.error("[GRUK OPERATIVA] ciclo no disponible");}
 },{noOverlap:true,timezone:"America/Bogota"});
 return task;
}
module.exports=iniciarAuditoriaOperativaJob;
