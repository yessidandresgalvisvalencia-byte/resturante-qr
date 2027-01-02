"use strict";
const crypto=require("node:crypto"),mongoose=require("mongoose");
const Evento=require("../models/EventoCompensatorioPersonal");
const {validarDocumento}=require("./eventoCompensatorioPersonal.service");
const Cursor=require("../models/CursorCompensacionPersonal");
const {DOMINIO,verificarAnclaCompensaciones}=require("../security/anclaCompensacionesPersonal.service");
const {leerCadenaBson}=require("./bytesCompensacionPersonal.service");
const fallo=codigo=>({valida:false,codigo,certificaCustodiaIndependiente:false});
// Solo para llamadores del servidor con clave pública y adaptador confiables.
// No recibe referencias desde HTTP ni configura un custodio de producción.
async function auditarAnclaCompensaciones({usuarioId,clavePublica,custodio}={}){
 if(!mongoose.isObjectIdOrHexString(usuarioId))return fallo("USUARIO_INVALIDO");
 if(!(clavePublica instanceof crypto.KeyObject)||clavePublica.type!=="public"||clavePublica.asymmetricKeyType!=="ed25519")
  return fallo("CLAVE_PUBLICA_NO_CONFIGURADA");
 if(!custodio||typeof custodio.obtenerUltimaAncla!=="function")return fallo("CUSTODIO_EXTERNO_NO_CONFIGURADO");
 const usuario=new mongoose.Types.ObjectId(String(usuarioId)).toHexString();
 const controlador=new AbortController();let timer,ancla;
 try{
  ancla=await Promise.race([
   Promise.resolve().then(()=>custodio.obtenerUltimaAncla(usuario,{dominio:DOMINIO,signal:controlador.signal})),
   new Promise((_,rechazar)=>{timer=setTimeout(()=>{controlador.abort();rechazar(Error("TIMEOUT"));},5000);})
  ]);
  if(!ancla||typeof ancla!=="object"||Array.isArray(ancla))return fallo("ANCLA_EXTERNA_NO_DISPONIBLE");
  ancla=structuredClone(ancla);
 }catch{return fallo("CUSTODIO_EXTERNO_NO_DISPONIBLE");}
 finally{clearTimeout(timer);}
 // Evitar el buffer de conexión de startSession cuando MongoDB no está listo.
 if(mongoose.connection.readyState!==1)return fallo("LECTURA_LEDGER_NO_DISPONIBLE");
 let session,resultado;
 try{
  session=await mongoose.startSession();
  await session.withTransaction(async()=>{
   let eventos;
   try{eventos=await leerCadenaBson(Evento,usuario,session);}
   catch(e){resultado=fallo(e.statusCode===422?"LIMITE_VERIFICABLE_EXCEDIDO":"LECTURA_LEDGER_NO_DISPONIBLE");return;}
   for(const e of eventos)validarDocumento(e,usuario);
   const cursor=await Cursor.findById(usuario).maxTimeMS(5000).session(session).lean();
   resultado=verificarAnclaCompensaciones({ancla,clavePublica,eventos,cursor,usuarioId:usuario});
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
 }catch{resultado=fallo("LECTURA_LEDGER_NO_DISPONIBLE");}
 finally{
  if(session)try{await session.endSession();}
  catch{resultado=fallo("LECTURA_LEDGER_NO_DISPONIBLE");}
 }
 return resultado;
}
module.exports={auditarAnclaCompensaciones};
