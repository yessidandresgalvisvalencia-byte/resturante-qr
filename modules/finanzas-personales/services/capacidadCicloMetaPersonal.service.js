"use strict";
const mongoose=require("mongoose"),L=require("./lecturaFuentesMetaPersonal.service");
const MARGEN_RESTAURACION=16*1024,canon=v=>require("./cicloMetaPersonal.service").canon(v),falla=()=>Object.assign(Error("Capacidad de ciclo de metas insuficiente; conserva originales y espacio para restaurar"),{statusCode:409});
function reserva(original,estado){if(!original||!estado||String(original._id)!==String(estado._id))throw falla();return mongoose.mongo.BSON.calculateObjectSize({original:canon(original),antes:canon(estado)})+MARGEN_RESTAURACION;}
function reservadas(originales,metas){return metas.filter(p=>p.retirada).reduce((n,p)=>n+reserva(originales.find(o=>String(o._id)===String(p._id)),p),0);}
function exigir({originales,antes,despues,eventos,evento,bytesPersistidos}){
 const anteriores=L.bytesCiclo(eventos),tamano=mongoose.mongo.BSON.calculateObjectSize(evento),nuevos=bytesPersistidos??anteriores+tamano;if(![anteriores,tamano,nuevos].every(n=>Number.isSafeInteger(n)&&n>=0))throw falla();
 const previa=reservadas(originales,antes),posterior=reservadas(originales,despues);let limite=L.MAX_CICLO_BYTES;
 if(evento.tipo==="RESTAURACION"){
  const p=antes.find(p=>String(p._id)===String(evento.metaId));if(!p?.retirada||tamano>reserva(originales.find(o=>String(o._id)===String(p._id)),p))throw falla();
  // Anterior a este control puede existir déficit de capacidad reservada. Restaurar
  // puede consumir su reserva, pero no aumentar ese déficit ni exceder bytes legibles.
  limite=Math.max(limite,anteriores+previa);
 }
 if(nuevos>L.MAX_CICLO_BYTES||nuevos+posterior>limite)throw falla();return{bytes:nuevos,reservados:posterior};
}
module.exports={reserva,reservadas,exigir,MARGEN_RESTAURACION};
