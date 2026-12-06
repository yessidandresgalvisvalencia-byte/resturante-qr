"use strict";
const {ejecutarAuditoriaOperativa}=require("./auditoriaOperativaLectura.service");
const {registrarAlertas}=require("./auditoriaOperativaOutbox.service");
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
// In-process hints only, not durable change capture. Never trust event facts as audit evidence.
function crearVigilanciaOperativa({coordinar,Outbox,auditar=ejecutarAuditoriaOperativa,entregar,seguir,indicesValidos,clock=()=>new Date()}={}){
 if(typeof coordinar!=="function"||!Outbox||typeof indicesValidos!=="function")throw Error("CONFIGURACION_INVALIDA");
 const pendientes=new Map();let activo=false;
 function avisar(event){
  const p=event?.payload;
  if(event?.eventName!=="OPERATIVA_PEDIDO_CONFIRMADO"||!oid(p?.empresaId)||!oid(p?.sedeId))return false;
  const k=p.empresaId+":"+p.sedeId;
  if(!pendientes.has(k)&&pendientes.size>=200)return false;
  pendientes.set(k,{empresaId:p.empresaId,sedeId:p.sedeId});return true;
 }
 async function revisar(){
  if(activo)return;activo=true;
  try{
   if(!await indicesValidos())return;
   for(const [k,s] of [...pendientes].slice(0,5)){
    pendientes.delete(k);
    try{
     const hasta=clock(),desde=new Date(+hasta-86400000);
     const result=await coordinar(s.empresaId,async({protegido})=>{
      const informe=await auditar({auth:{...s,rol:"DUEÑO",identityType:"ADMIN"},desde,hasta});
      if(informe?.scope?.empresaId!==s.empresaId||informe.scope.sedeId!==s.sedeId)return false;
      // At most one notification per control and Colombia calendar day.
      const bucket=new Date(Math.floor((+hasta-5*3600000)/86400000)*86400000+5*3600000+86400000);
      await protegido(session=>seguir?seguir(informe,{session}):registrarAlertas(informe,Outbox,{session,bucket}));
      if(entregar)await entregar(s.empresaId,protegido);
      return true;
     });
     if(result.estado!=="COMPLETADO"||result.resultado!==true)avisar({eventName:"OPERATIVA_PEDIDO_CONFIRMADO",payload:s});
    }catch{avisar({eventName:"OPERATIVA_PEDIDO_CONFIRMADO",payload:s});}
   }
  }finally{activo=false;}
 }
 return {avisar,revisar};
}
module.exports={crearVigilanciaOperativa};
