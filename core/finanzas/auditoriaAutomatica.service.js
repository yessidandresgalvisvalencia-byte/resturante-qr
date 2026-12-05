"use strict";
const {generarAlertasAuditoria,crearFiltroAlertas}=require("./auditoriaAlertas.service");
const {ejecutarAuditoriaFinanciera}=require("./auditoriaOrquestador.service");
// Internal scheduler only. No financial mutations, new collections or external notifications.
function crearCicloAuditoria({CuentaTesoreria,ejecutar=ejecutarAuditoriaFinanciera,ahora=()=>new Date(),maxCuentas=20}={}){
 if(!CuentaTesoreria||!Number.isInteger(maxCuentas)||maxCuentas<1||maxCuentas>100)throw Error("CONFIGURACION_INVALIDA");
 const filtrar=crearFiltroAlertas();
 let ocupado=false,cursor=null;
 return async function ciclo(){
  if(ocupado)return {estado:"OCUPADO",informes:[]};
  ocupado=true;
  try{
   const hasta=ahora(),desde=new Date(+hasta-86400000);
   const filtro={deletedAt:null,estado:"activa",moneda:"COP",sedeId:{$ne:null},...(cursor?{_id:{$gt:cursor}}:{})};
   const cuentas=await CuentaTesoreria.find(filtro).select("_id empresaId sedeId moneda").sort({_id:1}).limit(maxCuentas).maxTimeMS(5000).lean().exec();
   const informes=[],sedes=new Set();
   for(const c of cuentas){
    try{
     const claveSede=JSON.stringify([String(c.empresaId),String(c.sedeId)]);
     const incluirMulticuenta=!sedes.has(claveSede);
     const informe=await ejecutar({incluirMulticuenta,scope:{empresaId:String(c.empresaId),sedeId:String(c.sedeId),cuentaId:String(c._id),moneda:c.moneda},desde,hasta});
     if(informe.controles?.some(x=>x.control==="AF-C008"&&x.evidencia?.cuentas>0))sedes.add(claveSede);
     informes.push({cuentaId:String(c._id),informe});
    }catch{informes.push({cuentaId:String(c._id),estado:"ERROR"});}
   }
   cursor=cuentas.length===maxCuentas?cuentas[cuentas.length-1]._id:null;
   const alertas=filtrar(informes.flatMap(r=>generarAlertasAuditoria(r.informe)));
   return {estado:"COMPLETADO",informes,alertas,continuacion:cursor!==null};
  }finally{ocupado=false;}
 };
}
module.exports={crearCicloAuditoria};
