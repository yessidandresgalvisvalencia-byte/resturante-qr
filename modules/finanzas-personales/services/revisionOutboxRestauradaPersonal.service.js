"use strict";
const {BSON}=require("mongoose").mongo,{Types}=require("mongoose"),{preparar}=require("../events/consumidorRecuperablePersonal"),tipos=require("../events/tiposEventoPersonal");
const error=()=>Object.assign(Error("Revisión de Outbox restaurada no verificable; conservar originales"),{code:"REVISION_OUTBOX_RESTAURADA_NO_VERIFICABLE"});
const texto=v=>typeof v==="string"&&v.length>0&&v.length<=120&&v===v.trim()&&!/[\x00-\x1f\x7f]/.test(v),oid=v=>v instanceof Types.ObjectId?v.toHexString():typeof v==="string"&&/^[a-f0-9]{24}$/.test(v)?v:null;
function diagnosticar(payload){
 try{
  if(!payload||!Number.isSafeInteger(payload.version)||payload.version<1||payload.version>38||!Array.isArray(payload.colecciones)||typeof payload.fin!=="string"||!Number.isFinite(Date.parse(payload.fin)))throw error();
  let bytes=0;
  function leer(nombre,obligatoria){
   const xs=payload.colecciones.filter(c=>c?.nombre===nombre);if(xs.length>1||obligatoria&&xs.length!==1)throw error();if(!xs.length)return null;
   const raws=xs[0].documentos;if(!Array.isArray(raws)||raws.length>5000)throw error();
   return raws.map(raw=>{if(typeof raw!=="string"||!raw)throw error();const b=Buffer.from(raw,"base64");if(b.toString("base64")!==raw||(bytes+=b.length)>16*1024*1024)throw error();return BSON.deserialize(b);});
  }
  const eventos=leer("fin_outbox_personal",true),marcas=leer("fin_eventos_procesados_personal",false),corte=Date.parse(payload.fin),porId=new Map(),porMarca=new Map();
  for(const e of eventos)if(texto(e.eventId)){if(!porId.has(e.eventId))porId.set(e.eventId,[]);porId.get(e.eventId).push(e);}
  if(marcas)for(const m of marcas)if(texto(m.consumidor)&&texto(m.eventId)){const k=JSON.stringify([m.consumidor,m.eventId]);porMarca.set(k,(porMarca.get(k)||0)+1);}
  const validos=new Map();let eventosInvalidos=0,eventosDuplicados=0;
  for(const e of eventos){
   if((porId.get(e.eventId)?.length??0)>1){eventosDuplicados++;continue;}
   try{
    if(!oid(e.usuarioId)||!oid(e.aggregateId)||!texto(e.eventId)||!Object.hasOwn(tipos,e.eventName)||!["PENDIENTE","PUBLICANDO","PUBLICADO","ERROR"].includes(e.estado)||!Object.hasOwn(e,"payload"))throw error();
    const evento={eventId:e.eventId,usuarioId:oid(e.usuarioId),aggregateId:oid(e.aggregateId),payload:e.payload,eventName:e.eventName};
    validos.set(e.eventId,{e,hash:preparar("REVISION_RESPALDO",evento,()=>{}).hash,usuarioId:evento.usuarioId});
   }catch{eventosInvalidos++;}
  }
  const clasificacion=marcas?{invalidas:0,duplicadas:0,sinEventoOutboxIncluido:0,eventoAmbiguoOInvalido:0,vinculoIncompatible:0,legacyOSinVersion:0,hashIncompatible:0,incompletas:0,compatiblesCompletadas:0}:null,conMarca=new Set(),conCompleta=new Set();
  if(marcas)for(const m of marcas){
   if(porId.has(m.eventId))conMarca.add(m.eventId);
   if(!texto(m.consumidor)||!texto(m.eventId)||!texto(m.eventName)||!oid(m.usuarioId)){clasificacion.invalidas++;continue;}
   if(porMarca.get(JSON.stringify([m.consumidor,m.eventId]))>1){clasificacion.duplicadas++;continue;}
   if(!porId.has(m.eventId)){clasificacion.sinEventoOutboxIncluido++;continue;}
   const x=validos.get(m.eventId);if(!x){clasificacion.eventoAmbiguoOInvalido++;continue;}
   if(oid(m.usuarioId)!==x.usuarioId||m.eventName!==x.e.eventName){clasificacion.vinculoIncompatible++;continue;}
   if(!["FP_CONSUMO_RECUPERABLE_V1","FP_CONSUMO_MONGO_V1"].includes(m.versionConsumo)){clasificacion.legacyOSinVersion++;continue;}
   if(m.contenidoHash!==x.hash){clasificacion.hashIncompatible++;continue;}
   if(m.estadoConsumo!=="COMPLETADO"||!(m.completadoEn instanceof Date)||!Number.isFinite(+m.completadoEn)||+m.completadoEn>corte||m.leaseId!==null||m.reclamadoEn!==null){clasificacion.incompletas++;continue;}
   clasificacion.compatiblesCompletadas++;conCompleta.add(m.eventId);
  }
  const publicados=eventos.filter(e=>e.estado==="PUBLICADO").length;
  return{version:"FP_REVISION_OUTBOX_RESTAURADA_V1",alcance:"VINCULOS_OBSERVADOS_EN_DATOS_DEL_RESPALDO",corteRespaldo:payload.fin,versionRespaldo:payload.version,eventos:eventos.length,eventosInvalidos,eventosDuplicados,publicados,marcasIncluidas:marcas!==null,marcas:marcas?.length??null,clasificacion,eventosSinMarcaIncluida:marcas?eventos.filter(e=>!conMarca.has(e.eventId)).length:null,eventosConAlgunaMarcaCompatibleCompleta:marcas?conCompleta.size:null,publicadosSinMarcaCompatibleCompleta:marcas?eventos.filter(e=>e.estado==="PUBLICADO"&&!conCompleta.has(e.eventId)).length:null,requiereRevisionOperativa:true,consumidoresEsperadosVerificados:false,autorizaRepublicar:false,habilitaProduccion:false,certificaEntrega:false,certificaEstadoActual:false};
 }catch{throw error();}
}
module.exports={diagnosticar};
