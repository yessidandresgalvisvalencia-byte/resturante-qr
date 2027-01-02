"use strict";
// Política de recuperación del módulo personal. No habilita una base restaurada.
const EXCLUIDAS=Object.freeze([Object.freeze({modelo:"FinResetTokenPersonal",coleccion:"fin_reset_tokens_personales",motivo:"Token efímero de recuperación: debe emitirse de nuevo, nunca revivirse desde un respaldo."})]);
const CUARENTENA=Object.freeze(["fin_identidades_personales","fin_suscripciones","fin_entitlement_sync","fin_outbox_personal"]);
const CUARENTENA_ACTUAL=Object.freeze([...CUARENTENA,"fin_sesiones_conversacionales_personales"]);
const nombreDestino=(version,nombre)=>Number.isSafeInteger(version)&&version>=1&&(CUARENTENA.includes(nombre)||version>=39&&nombre==="fin_sesiones_conversacionales_personales")?"__gruk_cuarentena_"+nombre:nombre;
function verificarClasificacion({colecciones,modelos=require("../security/provisionMongoPersonal.service").modelosPersonales()}={}){
 const falla=()=>{throw Object.assign(Error("Alcance de recuperación no clasificado; conserva originales y revisa el manifiesto"),{code:"RESPALDO_PERSONAL_RECHAZADO"});};
 if(!Array.isArray(colecciones)||!colecciones.length||new Set(colecciones).size!==colecciones.length||!Array.isArray(modelos)||!modelos.length)falla();
 const vistos=new Set();for(const m of modelos){const n=m?.collection?.collectionName;if(typeof n!=="string"||!n||vistos.has(n))falla();vistos.add(n);const excepcion=EXCLUIDAS.find(e=>e.coleccion===n);if(excepcion){if(m.modelName!==excepcion.modelo||colecciones.includes(n)||typeof m.schema?.indexes!=="function"||!m.schema.indexes().some(([k,o])=>Object.keys(k).join(",")==="expiraEn"&&k.expiraEn===1&&o.expireAfterSeconds===0))falla();}else if(!colecciones.includes(n))falla();}
 if(colecciones.some(n=>!vistos.has(n))||EXCLUIDAS.some(e=>!vistos.has(e.coleccion))||CUARENTENA.some(n=>!colecciones.includes(n))||new Set(colecciones.map(n=>nombreDestino(39,n))).size!==colecciones.length)falla();
 return{version:1,modelos:vistos.size,colecciones:colecciones.length,excluidas:EXCLUIDAS.map(e=>({...e})),cuarentena:CUARENTENA_ACTUAL.map(origen=>({origen,destino:nombreDestino(39,origen)})),habilitaProduccion:false,certificaCoberturaCompletaBase:false};
}
module.exports={EXCLUIDAS,CUARENTENA,CUARENTENA_ACTUAL,nombreDestino,verificarClasificacion};
