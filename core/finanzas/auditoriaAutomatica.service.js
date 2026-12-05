"use strict";
const {generarAlertasAuditoria,crearFiltroAlertas}=require("./auditoriaAlertas.service");
const {ejecutarAuditoriaFinanciera}=require("./auditoriaOrquestador.service");
// Internal scheduler only. No financial mutations, new collections or external notifications.
function crearCicloAuditoria({CuentaTesoreria,ejecutar=ejecutarAuditoriaFinanciera,ahora=()=>new Date(),maxCuentas=20,registrar=null,diferirSupresion=false,coordinar=null}={}){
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
   let bloqueado=false;
   const historial={registrados:0,existentes:0,errores:0};
   for(const c of cuentas){
    try{
     const procesar=async({protegido}={})=>{
     const claveSede=JSON.stringify([String(c.empresaId),String(c.sedeId)]);
     const incluirMulticuenta=!sedes.has(claveSede);
     const informe=await ejecutar({incluirMulticuenta,scope:{empresaId:String(c.empresaId),sedeId:String(c.sedeId),cuentaId:String(c._id),moneda:c.moneda},desde,hasta});
     if(informe.controles?.some(x=>x.control==="AF-C008"&&x.evidencia?.cuentas>0))sedes.add(claveSede);
     informes.push({cuentaId:String(c._id),informe});
     if(typeof registrar==="function"){
      for(const control of informe.controles||[]){
       if(control.estado!=="HALLAZGO")continue;
       try{
        // Control-level observation only, not an individual finding closure identity.
        const datos={scope:informe.scope,control,identidadHallazgo:"OBSERVACION_CONTROL:"+control.codigo,capturadoAt:informe.capturadoAt};
        if(datos.scope?.empresaId!==String(c.empresaId)||datos.scope?.sedeId!==String(c.sedeId)||datos.scope?.cuentaId!==String(c._id))throw Error("ALCANCE_INVALIDO");
        const r=protegido?await protegido(session=>registrar(datos,{session})):await registrar(datos);
        if(r.estado==="REGISTRADO")historial.registrados++;
        else if(r.estado==="YA_REGISTRADO")historial.existentes++;
        else historial.errores++;
       }catch{historial.errores++;}
      }
     }
     };
     if(coordinar){const r=await coordinar({empresaId:String(c.empresaId),ejecutar:procesar});if(r.estado!=="COMPLETADO"){informes.push({cuentaId:String(c._id),estado:r.estado});bloqueado=true;continue;}}
     else await procesar();
    }catch{informes.push({cuentaId:String(c._id),estado:"ERROR"});if(coordinar){bloqueado=true;}}}
   }
   // Round-robin scan revisits blocked accounts after wrapping; no unbounded retry queue.
   cursor=cuentas.length===maxCuentas?cuentas[cuentas.length-1]._id:null;
   const candidatas=informes.flatMap(r=>generarAlertasAuditoria(r.informe));
   const alertas=diferirSupresion?candidatas:filtrar(candidatas);
   return {estado:bloqueado?"REINTENTO_PENDIENTE":"COMPLETADO",informes,alertas,historial,continuacion:bloqueado||cursor!==null};
  }finally{ocupado=false;}
 };
}
module.exports={crearCicloAuditoria};
