"use strict";
const mongoose=require("mongoose"),E=require("../models/eventoV81.model"),H=require("../models/cabezaV81.model"),Cad=require("./cadenaEventosV81.service"),P=require("./proyeccionLedgerV81.service"),F=require("./formatoLedgerV81.service");
const MAX_EVENTOS=2000,MAX_BYTES=8*1024*1024;
const ANTERIORES=Object.freeze(["BASE","RESTITUCION","CONTEXTO_RESTITUCION","CIERRE_RESTITUCION","CONTEXTO_CIERRE","CONTEXTO_BASE"]);
const CAPACIDADES=Object.freeze([...ANTERIORES,"CIERRE_BASE"]);
// Perfiles de CONTRATO, no certificaciones de binarios/SHAs antiguos ni permisos de despliegue.
const PERFILES=Object.freeze({BASE_V1:Object.freeze(CAPACIDADES.slice(0,1)),RESTITUCION_V1:Object.freeze(CAPACIDADES.slice(0,2)),RESTITUCION_CTX_V1:Object.freeze(CAPACIDADES.slice(0,3)),CIERRE_RESTITUCION_V1:Object.freeze(CAPACIDADES.slice(0,5)),ACTUAL_CTX_BASE_V1:ANTERIORES,ACTUAL_CIERRE_BASE_V1:CAPACIDADES});
const ACTUAL="ACTUAL_CIERRE_BASE_V1",fallo=(statusCode,codigo)=>Object.assign(Error(statusCode===422?"Diagnóstico V81 fuera de capacidad; conserva originales y no uses un informe parcial":"No se pudo verificar compatibilidad del ledger V81; conserva originales"),{statusCode,codigo});
function perfilValido(p){if(typeof p!=="string"||!Object.hasOwn(PERFILES,p))throw fallo(400,"PERFIL_V81_INVALIDO");return p;}
function diagnosticar({usuarioId,cabeza,eventos},perfil=ACTUAL){
 perfilValido(perfil);if(typeof usuarioId!=="string"||!/^[a-f0-9]{24}$/.test(usuarioId)||!Array.isArray(eventos))throw fallo(400,"ENTRADA_V81_INVALIDA");
 if(eventos.length>MAX_EVENTOS)throw fallo(422,"CAPACIDAD_V81_NO_VERIFICADA");
 const validar=()=>{
  let bytes;try{bytes=Buffer.byteLength(JSON.stringify({cabeza,eventos}),"utf8");}catch{throw fallo(409,"FORMATO_V81_NO_VERIFICADO");}if(bytes>MAX_BYTES)throw fallo(422,"CAPACIDAD_V81_NO_VERIFICADA");
  if(cabeza){F.exigirCabeza(cabeza);if(String(cabeza.usuarioId)!==usuarioId||!Number.isSafeInteger(cabeza.version)||cabeza.version<0||cabeza.version!==eventos.length)throw fallo(409,"INTEGRIDAD_V81_NO_VERIFICADA");}
  if(!eventos.length){if(cabeza&&(cabeza.version!==0||cabeza.hashActual!==Cad.GENESIS))throw fallo(409,"INTEGRIDAD_V81_NO_VERIFICADA");return[];}
  if(!cabeza)throw fallo(409,"INTEGRIDAD_V81_NO_VERIFICADA");
  const es=eventos.map(Cad.eventoDesdeDocumentoV81);if(es.some(e=>e.userId!==usuarioId)||!Cad.verificarCadena(es,cabeza.hashActual))throw fallo(409,"INTEGRIDAD_V81_NO_VERIFICADA");
  P.proyectarLedger(es,usuarioId);return es;
 };
 let es;try{es=validar();}catch(e){if(e?.statusCode===422)throw e;throw fallo(409,"LECTURA_V81_NO_VERIFICADA");}
 const requeridas=new Set(),porTipo=Object.fromEntries(["INGRESO","GASTO","CORRECCION","ANULACION","RESTAURACION","CIERRE_RESTITUCION","CIERRE_BASE"].map(t=>[t,0]));let contextuales=0;
 for(const e of es){porTipo[e.tipo]++;const contexto=e.auditoriaContexto!==undefined;if(contexto)contextuales++;if(e.tipo==="CIERRE_BASE"){requeridas.add("BASE");requeridas.add("CONTEXTO_BASE");requeridas.add("CIERRE_BASE");}else if(e.tipo==="CIERRE_RESTITUCION"){requeridas.add("RESTITUCION");requeridas.add("CIERRE_RESTITUCION");requeridas.add("CONTEXTO_CIERRE");}else if(e.tipo==="RESTAURACION"){requeridas.add("RESTITUCION");if(contexto)requeridas.add("CONTEXTO_RESTITUCION");}else{requeridas.add("BASE");if(contexto)requeridas.add("CONTEXTO_BASE");}}
 const requiere=CAPACIDADES.filter(c=>requeridas.has(c)),faltantes=requiere.filter(c=>!PERFILES[perfil].includes(c)),matriz=Object.keys(PERFILES).map(p=>({perfil:p,estado:!es.length?"SIN_EVIDENCIA":requiere.every(c=>PERFILES[p].includes(c))?"COMPATIBLE_CONTRATO":"INCOMPATIBLE_CONTRATO",faltantes:requiere.filter(c=>!PERFILES[p].includes(c))}));
 return{version:1,lectorContrato:perfil,integridad:es.length?"VERIFICADA":cabeza?"SIN_MOVIMIENTOS":"SIN_INICIALIZAR",cantidad:es.length,contextuales,legadosSinContexto:es.length-contextuales,porTipo,requiere,faltantes,compatibilidad:!es.length?"SIN_EVIDENCIA":faltantes.length?"INCOMPATIBLE_CONTRATO":"COMPATIBLE_CONTRATO",matriz,cabezaObservada:cabeza?{version:cabeza.version,hashActual:cabeza.hashActual}:null,modificaCaja:false,autorizaMigracion:false,autorizaDespliegue:false,certificaBinarioAnterior:false,certificaEstadoProductivo:false};
}
async function inspeccionar(usuarioId,{perfil=ACTUAL}={}){
 perfilValido(perfil);if(typeof usuarioId!=="string"||!mongoose.isObjectIdOrHexString(usuarioId))throw fallo(400,"PROPIETARIO_V81_INVALIDO");const u=String(new mongoose.Types.ObjectId(usuarioId)),session=await mongoose.startSession();
 try{return await session.withTransaction(async()=>{
  const cantidad=await E.countDocuments({usuarioId:u}).session(session);if(!Number.isSafeInteger(cantidad)||cantidad<0)throw fallo(409,"LECTURA_V81_NO_VERIFICADA");if(cantidad>MAX_EVENTOS)throw fallo(422,"CAPACIDAD_V81_NO_VERIFICADA");
  const tamano=await E.aggregate([{$match:{usuarioId:new mongoose.Types.ObjectId(u)}},{$group:{_id:null,bytes:{$sum:{$bsonSize:"$$ROOT"}}}}]).session(session);
  const bytes=tamano.length===0?0:tamano.length===1?tamano[0].bytes:NaN;if(!Number.isSafeInteger(bytes)||bytes<0)throw fallo(409,"LECTURA_V81_NO_VERIFICADA");if(bytes>MAX_BYTES)throw fallo(422,"CAPACIDAD_V81_NO_VERIFICADA");
  const cabeza=await H.findOne({usuarioId:u}).session(session).lean(),eventos=await E.find({usuarioId:u}).sort({version:1}).limit(MAX_EVENTOS+1).session(session).lean();
  if(eventos.length!==cantidad)throw fallo(409,"LECTURA_V81_NO_VERIFICADA");return diagnosticar({usuarioId:u,cabeza,eventos},perfil);
 },{readConcern:{level:"snapshot"},readPreference:"primary"});}finally{await session.endSession();}
}
module.exports={diagnosticar,inspeccionar,PERFILES,ACTUAL,MAX_EVENTOS,MAX_BYTES};
