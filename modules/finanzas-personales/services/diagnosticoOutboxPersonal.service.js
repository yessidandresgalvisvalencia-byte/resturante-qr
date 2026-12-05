"use strict";
const {validarLectura}=require("../tools/respaldoPersonal");
const {exigirBaseOperativa}=require("../security/baseOperativaPersonal.service");
const {LEASE_MS,REINTENTO_VERSION}=require("./publicadorOutboxPersonal.service");
const COLECCION="fin_outbox_personal",MAX_FILAS=5000;
const error=()=>Object.assign(Error("Diagnóstico Outbox no verificable; conservar originales"),{code:"DIAGNOSTICO_OUTBOX_NO_VERIFICABLE"});
const cuarentena=()=>Object.assign(Error("Diagnóstico Outbox bloqueado por cuarentena de recuperación; conservar originales"),{code:"DIAGNOSTICO_OUTBOX_EN_CUARENTENA"});
async function verificarBase(db){try{await exigirBaseOperativa(db);}catch(e){if(e?.code==="BASE_RESTAURADA_EN_CUARENTENA")throw cuarentena();throw e;}}
const fecha=v=>v instanceof Date&&Number.isFinite(+v);
async function diagnosticar({cliente,base,ahora=new Date()}={}){
 let session;
 try{
  if(!cliente||typeof cliente.db!=="function"||typeof cliente.startSession!=="function"||typeof base!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(base)||["admin","local","config"].includes(base)||!fecha(ahora))throw error();
  const corte=new Date(+ahora),db=cliente.db(base);
  validarLectura(await db.command({connectionStatus:1,showPrivileges:true}),base,[COLECCION]);
  await verificarBase(db);
  session=cliente.startSession();let informe;
  await session.withTransaction(async()=>{
   informe=undefined;
   const rows=await db.collection(COLECCION).find({estado:{$ne:"PUBLICADO"}},{session,promoteLongs:false})
    .project({_id:0,estado:1,createdAt:1,reclamadoEn:1,reintentoVersion:1,reintentarEn:1}).sort({_id:1}).limit(MAX_FILAS+1).maxTimeMS(5000).toArray();
   if(!Array.isArray(rows)||rows.length>MAX_FILAS)throw error();
   const r={version:"FP_DIAGNOSTICO_OUTBOX_V1",soloLectura:true,alcance:"NO_PUBLICADO_EN_SNAPSHOT",corte:corte.toISOString(),totalObservado:rows.length,elegibles:0,aplazados:0,enCurso:0,revisionRequerida:0,pendientes:0,erroresLegacy:0,erroresVencidos:0,leasesVencidos:0,antiguedadMaximaMs:null,fechasCreacionInvalidas:0,certificaEntrega:false,certificaSaludGlobal:false};
   for(const x of rows){
    if(!x||typeof x!=="object"||Array.isArray(x))throw error();
    if(fecha(x.createdAt)&&+x.createdAt<=+corte&&Number.isSafeInteger(+corte-+x.createdAt))r.antiguedadMaximaMs=Math.max(r.antiguedadMaximaMs??0,+corte-+x.createdAt);else r.fechasCreacionInvalidas++;
    if(x.estado==="PENDIENTE"){r.pendientes++;r.elegibles++;}
    else if(x.estado==="ERROR"){
     if(!Object.hasOwn(x,"reintentoVersion")&&!Object.hasOwn(x,"reintentarEn")){r.erroresLegacy++;r.elegibles++;}
     else if(x.reintentoVersion===REINTENTO_VERSION&&fecha(x.reintentarEn)){if(+x.reintentarEn<=+corte){r.erroresVencidos++;r.elegibles++;}else r.aplazados++;}
     else r.revisionRequerida++;
    }else if(x.estado==="PUBLICANDO"){
     if(!fecha(x.reclamadoEn)||+x.reclamadoEn>+corte)r.revisionRequerida++;
     else if(+x.reclamadoEn<=+corte-LEASE_MS){r.leasesVencidos++;r.elegibles++;}else r.enCurso++;
    }else r.revisionRequerida++;
   }
   informe=r;
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
  await session.endSession();session=null;if(!informe)throw error();await verificarBase(db);return informe;
 }catch(e){if(e?.code==="DIAGNOSTICO_OUTBOX_EN_CUARENTENA")throw cuarentena();throw error();}finally{if(session)try{await session.endSession();}catch{}}
}
module.exports={diagnosticar,MAX_FILAS};
