"use strict";
const {createHash}=require("node:crypto");
const {verificarHuellaHallazgo,verificarAutenticidadHallazgo}=require("./auditoriaHistorial.service");
const ZERO_HASH="0".repeat(64);
const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const id=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function hashEslabon({empresaId,secuencia,hashAnterior,eventoId,huella,firma}){
 if(!id(empresaId)||!Number.isSafeInteger(secuencia)||secuencia<1||![hashAnterior,eventoId,huella,firma].every(hex))throw Error("ESLABON_INVALIDO");
 return createHash("sha256").update(JSON.stringify(["GRUK_AUDIT_CHAIN_V1",empresaId,secuencia,hashAnterior,eventoId,huella,firma])).digest("hex");
}
// Pure verifier: caller must supply a trusted head and a complete ordered snapshot.
function verificarCadenaHallazgos({registros,head}={}){
 if(!Array.isArray(registros)||!head||!id(head.empresaId)||!Number.isSafeInteger(head.secuencia)||head.secuencia<0||!hex(head.lastHash))throw Error("CADENA_ENTRADA_INVALIDA");
 let secuencia=0,lastHash=ZERO_HASH;const vistos=new Set();
 for(const e of registros){
  if(!e||String(e.empresaId)!==head.empresaId)throw Error("CADENA_SCOPE_INVALIDO");
  const m=e.metadata||{};
  if(vistos.has(m.eventoId))throw Error("CADENA_EVENTO_DUPLICADO");
  if(verificarHuellaHallazgo(e)!=="HUELLA_COINCIDE"||verificarAutenticidadHallazgo(e)!=="FIRMA_VALIDA")throw Error("CADENA_EVIDENCIA_NO_AUTENTICADA");
  if(m.secuenciaCadena!==++secuencia||m.hashAnteriorCadena!==lastHash)throw Error("CADENA_SECUENCIA_INVALIDA");
  const hash=hashEslabon({empresaId:head.empresaId,secuencia,hashAnterior:lastHash,eventoId:m.eventoId,huella:m.huellaV1,firma:m.firmaHmacV2||m.firmaHmacV1});
  if(m.hashCadena!==hash)throw Error("CADENA_HASH_INVALIDO");
  vistos.add(m.eventoId);lastHash=hash;
 }
 if(head.secuencia!==secuencia||head.lastHash!==lastHash)throw Error("CADENA_CABECERA_INCONSISTENTE");
 return Object.freeze({valida:true,secuencia,lastHash,alcance:"CONSISTENCIA_CON_CABECERA_SUMINISTRADA"});
}
// Must be called inside the existing fenced transaction. The head is internal,
 // not an independent anchor against privileged database tampering.
async function anexarHallazgoCadena(evento,{session,Empresa,Auditoria}={}){
 if(!session?.inTransaction()||!Empresa||!Auditoria||Empresa.db!==Auditoria.db)throw Error("CADENA_TRANSACCION_REQUERIDA");
 const empresaId=String(evento.empresaId),m=evento.metadata;
 if(!id(empresaId)||verificarHuellaHallazgo(evento)!=="HUELLA_COINCIDE"||verificarAutenticidadHallazgo(evento)!=="FIRMA_VALIDA")throw Error("CADENA_EVIDENCIA_NO_AUTENTICADA");
 const oid=new (require("mongoose").Types.ObjectId)(empresaId);
 const campo="auditoriaCadenaHead";
 const doc=await Empresa.collection.findOne({_id:oid,estado:"activa"},{session,projection:{[campo]:1}});
 if(!doc)throw Error("CADENA_EMPRESA_NO_DISPONIBLE");
 const previo=doc[campo];
 // A missing head must not silently restart an existing chain.
 if(previo===undefined&&await Auditoria.exists({empresaId,tipoRegistro:"AUDITORIA_FINANCIERA","metadata.secuenciaCadena":{$exists:true}}).session(session))throw Error("CADENA_CABECERA_AUSENTE");
 const head=previo===undefined?{secuencia:0,lastHash:ZERO_HASH}:previo;
 if(!Number.isSafeInteger(head?.secuencia)||head.secuencia<0||head.secuencia>=Number.MAX_SAFE_INTEGER||!hex(head.lastHash))throw Error("CADENA_CABECERA_INVALIDA");
 const secuencia=head.secuencia+1,hashAnterior=head.lastHash;
 const hash=hashEslabon({empresaId,secuencia,hashAnterior,eventoId:m.eventoId,huella:m.huellaV1,firma:m.firmaHmacV2||m.firmaHmacV1});
 const filtro={_id:oid,estado:"activa",...(previo===undefined?{[campo]:{$exists:false}}:{[campo+".secuencia"]:head.secuencia,[campo+".lastHash"]:head.lastHash})};
 const r=await Empresa.collection.updateOne(filtro,{$set:{[campo]:{secuencia,lastHash:hash}}},{session});
 if(r.matchedCount!==1)throw Error("CADENA_CONFLICTO_CABECERA");
 await Auditoria.create([{...evento,metadata:{...m,secuenciaCadena:secuencia,hashAnteriorCadena:hashAnterior,hashCadena:hash}}],{session});
 return {secuencia,lastHash:hash};
}
// Bounded, read-only snapshot. Never certify a truncated chain.
async function auditarCadenaEmpresa({empresaId,limite=5000}={}, {Empresa=require("../../models/Empresa"),Auditoria=require("../../intelligence/models/CerebroAuditoria")}={}){
 if(!id(empresaId)||!Number.isSafeInteger(limite)||limite<1||limite>10000||Empresa.db!==Auditoria.db)throw Error("CADENA_ENTRADA_INVALIDA");
 const session=await Empresa.db.startSession();
 try{return await session.withTransaction(async()=>{
 const doc=await Empresa.collection.findOne({_id:new (require("mongoose").Types.ObjectId)(empresaId),estado:"activa"},{session,projection:{auditoriaCadenaHead:1},maxTimeMS:5000});
 if(!doc)return {estado:"NO_EVALUABLE",codigo:"CADENA_EMPRESA_NO_DISPONIBLE"};
 const head=doc.auditoriaCadenaHead;
 const registros=await Auditoria.find({empresaId,tipoRegistro:"AUDITORIA_FINANCIERA",accion:"HALLAZGO_DETECTADO","metadata.secuenciaCadena":{$exists:true}}).sort({"metadata.secuenciaCadena":1}).limit(limite+1).maxTimeMS(5000).session(session).lean().exec();
 if(!head)return {estado:registros.length?"HALLAZGO":"NO_EVALUABLE",codigo:registros.length?"CADENA_CABECERA_AUSENTE":"CADENA_NO_INICIADA"};
 if(registros.length>limite||head.secuencia>limite)return {estado:"NO_EVALUABLE",codigo:"CADENA_SUPERA_LIMITE"};
 if(registros.some(r=>r.deletedAt!=null))return {estado:"HALLAZGO",codigo:"CADENA_REGISTRO_ELIMINADO"};
 try{const resultado=verificarCadenaHallazgos({registros,head:{...head,empresaId}});return {estado:"SATISFACTORIO",...resultado};}
 catch(e){return {estado:"HALLAZGO",codigo:/^CADENA_[A-Z_]+$/.test(e.message)?e.message:"CADENA_VERIFICACION_FALLIDA"};}
 },{readPreference:"primary",readConcern:{level:"snapshot"}});}
 finally{await session.endSession();}
}
// Native deterministic incident classification; never infer fraud or repair accounting data.
function clasificarIncidenteCadena(resultado){
 const estado=resultado?.estado,codigo=resultado?.codigo;
 if(estado==="SATISFACTORIO"&&resultado.valida===true)return Object.freeze({nivel:"INFORMATIVO",usarEvidencia:true,accion:"CONTINUAR_MONITOREO"});
 const acciones={
 CADENA_REGISTRO_ELIMINADO:"PRESERVAR_EVIDENCIA_Y_REVISAR_RESPALDOS",
 CADENA_CABECERA_AUSENTE:"PRESERVAR_EVIDENCIA_Y_REVISAR_CABECERA",
 CADENA_CABECERA_INCONSISTENTE:"CONTRASTAR_CABECERA_CON_RESPALDO_CONFIABLE",
 CADENA_EVIDENCIA_NO_AUTENTICADA:"REVISAR_FIRMAS_Y_DISPONIBILIDAD_DE_CLAVES",
 CADENA_SUPERA_LIMITE:"VERIFICAR_MEDIANTE_SEGMENTOS",
 CADENA_NO_INICIADA:"VERIFICAR_CONFIGURACION_DE_CADENA"
 };
 return Object.freeze({nivel:estado==="HALLAZGO"?"CRITICO":"ALTO",usarEvidencia:false,accion:Object.hasOwn(acciones,codigo)?acciones[codigo]:"PRESERVAR_EVIDENCIA_Y_REVISAR_INTEGRIDAD",requiereRevision:true});
}
// Pure incident lifecycle. Recovery is observed, not a certified closure.
function evolucionarIncidenteCadena(previo,resultado,fecha){
 if(typeof fecha!=="string"||!Number.isFinite(Date.parse(fecha)))throw Error("FECHA_INCIDENTE_INVALIDA");
 const at=new Date(fecha).toISOString();
 if(previo&&(!Number.isFinite(Date.parse(previo.ultimaRevision))||Date.parse(at)<=Date.parse(previo.ultimaRevision)))throw Error("REVISION_NO_POSTERIOR");
 const d=clasificarIncidenteCadena(resultado);
 if(d.usarEvidencia){
  if(!previo)return null;
  return Object.freeze({...previo,estado:"RECUPERACION_OBSERVADA",ultimaRevision:at,recuperacionObservadaAt:previo.estado==="RECUPERACION_OBSERVADA"?previo.recuperacionObservadaAt:at,cierreCertificado:false,notificar:false});
 }
 const codigo=typeof resultado?.codigo==="string"&&/^CADENA_[A-Z_]{1,80}$/.test(resultado.codigo)?resultado.codigo:"CADENA_VERIFICACION_FALLIDA";
 const recurrente=previo?.estado==="ABIERTO"&&previo.codigo===codigo;
 const observaciones=recurrente?previo.observaciones+1:1;
 if(!Number.isSafeInteger(observaciones)||observaciones<1)throw Error("CONTADOR_INCIDENTE_INVALIDO");
 return Object.freeze({estado:"ABIERTO",codigo,nivel:d.nivel,accion:d.accion,primeraDeteccion:recurrente?previo.primeraDeteccion:at,ultimaRevision:at,observaciones,cierreCertificado:false,notificar:!recurrente||previo.nivel!==d.nivel});
}
// Called within existing company fencing transaction. Latest state only, not an immutable incident log.
async function persistirIncidenteCadena({empresaId,resultado,fecha},{session,Empresa=require("../../models/Empresa")}={}){
 if(!id(empresaId)||!session?.inTransaction())throw Error("INCIDENTE_TRANSACCION_REQUERIDA");
 const filtro={_id:new (require("mongoose").Types.ObjectId)(empresaId),estado:"activa"};
 const campo="auditoriaIncidenteCadena";
 const doc=await Empresa.collection.findOne(filtro,{session,projection:{[campo]:1}});
 if(!doc)throw Error("CADENA_EMPRESA_NO_DISPONIBLE");
 const previo=doc[campo];
 const siguiente=evolucionarIncidenteCadena(previo,resultado,fecha);
 if(!siguiente)return null;
 const cas=previo===undefined?{[campo]:{$exists:false}}:{[campo+".ultimaRevision"]:previo.ultimaRevision};
 const {notificar,...estado}=siguiente;
 // Stable pending notification survives restart; a changed incident supersedes the previous pending notification.
 estado.alertaPendiente=notificar?{clave:createHash("sha256").update(JSON.stringify(["GRUK_INCIDENTE_V1",empresaId,estado.codigo,estado.nivel,estado.ultimaRevision])).digest("hex"),creadaAt:estado.ultimaRevision}:estado.estado==="ABIERTO"?previo?.alertaPendiente||null:null;
 const r=await Empresa.collection.updateOne({...filtro,...cas},{$set:{[campo]:estado}},{session});
 if(r.matchedCount!==1)throw Error("INCIDENTE_CONFLICTO_ESTADO");
 return Object.freeze({...siguiente,alertaPendiente:estado.alertaPendiente});
}
async function confirmarAlertaIncidente({empresaId,clave},{session,Empresa=require("../../models/Empresa")}={}){
 if(!id(empresaId)||!hex(clave)||!session?.inTransaction())throw Error("INCIDENTE_CONFIRMACION_INVALIDA");
 const campo="auditoriaIncidenteCadena";
 const r=await Empresa.collection.updateOne({_id:new (require("mongoose").Types.ObjectId)(empresaId),estado:"activa",[campo+".alertaPendiente.clave"]:clave},{$set:{[campo+".alertaPendiente"]:null,[campo+".ultimaAlertaConfirmada"]:clave}},{session});
 return r.matchedCount===1;
}
module.exports={hashEslabon,verificarCadenaHallazgos,ZERO_HASH,anexarHallazgoCadena,auditarCadenaEmpresa,clasificarIncidenteCadena,evolucionarIncidenteCadena,persistirIncidenteCadena,confirmarAlertaIncidente};
