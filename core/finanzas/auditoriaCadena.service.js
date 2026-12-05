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
module.exports={hashEslabon,verificarCadenaHallazgos,ZERO_HASH};
