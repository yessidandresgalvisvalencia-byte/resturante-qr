"use strict";
const mongoose=require("mongoose"),N=require("../models/notificacionPersonal.model"),P=require("../models/prestamoPersonal.model"),{fechaVerificable}=require("./fechaPersonal.service");
const error=()=>Object.assign(Error("No fue posible verificar los recordatorios; conserva los datos y vuelve a consultar"),{code:"NOTIFICACIONES_NO_VERIFICABLES"});
const id=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
async function listar(usuarioId,{ahora=new Date(),antes=""}={}){
 let session;
 try{
  if(!id(usuarioId)||antes!==""&&!id(antes)||!(ahora instanceof Date)||!Number.isFinite(+ahora)||mongoose.connection.readyState!==1)throw error();
  const corte=new Date(+ahora);session=await mongoose.startSession();let resultado;
  await session.withTransaction(async()=>{
   resultado=undefined;
   const ns=await N.find({usuarioId,leidaEn:null,...(antes?{_id:{$lt:antes}}:{})}).sort({_id:-1}).limit(51).maxTimeMS(5000).session(session).lean();
   if(!Array.isArray(ns)||ns.length>51||ns.some(n=>!n||!id(String(n._id))||String(n.usuarioId)!==usuarioId||antes&&String(n._id)>=antes))throw error();
   if(ns.some((n,i)=>i>0&&String(ns[i-1]._id)<=String(n._id)))throw error();
   const visibles=ns.slice(0,50),ids=[...new Set(visibles.map(n=>n.payload?.prestamoId).filter(id))];
   const ps=ids.length?await P.find({usuarioId,_id:{$in:ids}}).setOptions({promoteLongs:false}).limit(51).maxTimeMS(5000).session(session).lean():[];
   if(!Array.isArray(ps)||ps.length>50||ps.some(p=>!p||String(p.usuarioId)!==usuarioId||!ids.includes(String(p._id)))||new Set(ps.map(p=>String(p._id))).size!==ps.length)throw error();
   const porId=new Map(ps.map(p=>[String(p._id),p]));
   resultado={version:"FP_NOTIFICACIONES_OBSERVADAS_V1",consultadoEn:corte.toISOString(),hayMas:ns.length>50,cursorSiguiente:ns.length>50?String(visibles.at(-1)._id):null,orden:"REFERENCIA_DESCENDENTE",certificaSaldoBancario:false,notificaciones:visibles.map(n=>{
    const p=porId.get(n.payload?.prestamoId),v=fechaVerificable(p?.fechaVencimiento),anterior=fechaVerificable(n.payload?.fechaVencimiento),observado=fechaVerificable(n.payload?.observadoEn);
    const verificable=n.tipo==="RECORDATORIO_COBRO"&&p&&p.direccion==="POR_COBRAR"&&["ACTIVO","VENCIDO"].includes(p.estado)&&Number.isSafeInteger(p.saldoMinor)&&p.saldoMinor>0&&typeof p.contraparte==="string"&&p.contraparte.trim()&&p.contraparte.length<=140&&v&&anterior;
    const coincide=verificable&&p.saldoMinor===n.payload.saldoMinor&&p.contraparte===n.payload.contraparte&&+v===+anterior;
    return{_id:String(n._id),tipo:"RECORDATORIO_COBRO",titulo:coincide?"Cobro registrado":"Recordatorio anterior",mensaje:coincide?"El registro consultado muestra "+new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(p.saldoMinor)+" pendientes. Es una observación del préstamo, no un saldo bancario.":"Este recordatorio no confirma una deuda vigente. Consulta el préstamo y sus movimientos.",verificacion:coincide?"COINCIDE_CON_PROYECCION":p?"OBSERVACION_ANTERIOR":"FUENTE_NO_DISPONIBLE",observadoEn:observado&&+observado<=+corte?observado.toISOString():null,naturaleza:"OBSERVACION_NO_RECIBO_FINANCIERO"};
   })};
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
  await session.endSession();session=null;if(!resultado)throw error();return resultado;
 }catch{throw error();}finally{if(session)try{await session.endSession();}catch{}}
}
module.exports={listar};
