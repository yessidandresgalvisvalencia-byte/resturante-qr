"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {prepararEventoHallazgo}=require("../../core/finanzas/auditoriaHistorial.service");
const {hashEslabon,verificarCadenaHallazgos,ZERO_HASH}=require("../../core/finanzas/auditoriaCadena.service");
test("authenticated audit chain detects deletion, duplication, reordering and tampering",()=>{
 const vars=["GRUK_AUDITORIA_HMAC_KEY","GRUK_AUDITORIA_HMAC_KEYRING"],prev=vars.map(k=>process.env[k]);
 try{
 process.env[vars[0]]="ab".repeat(32);delete process.env[vars[1]];
 const empresaId="a".repeat(24),registros=[];let lastHash=ZERO_HASH;
 for(let i=1;i<=3;i++){
 const e=prepararEventoHallazgo({scope:{empresaId,sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP",periodo:"2026-11-01/2026-11-02"},control:{control:"AF-C003",version:"1",codigo:"DUPLICADO",estado:"HALLAZGO"},identidadHallazgo:"prueba"+i,capturadoAt:"2026-11-02T00:00:00Z"});
 const m=e.metadata;e._id=m.eventoId.slice(0,24);m.secuenciaCadena=i;m.hashAnteriorCadena=lastHash;
 m.hashCadena=hashEslabon({empresaId,secuencia:i,hashAnterior:lastHash,eventoId:m.eventoId,huella:m.huellaV1,firma:m.firmaHmacV1});lastHash=m.hashCadena;registros.push(e);
 }
 const head={empresaId,secuencia:3,lastHash};
 assert.equal(verificarCadenaHallazgos({registros,head}).valida,true);
 const verificar=r=>verificarCadenaHallazgos({registros:r,head});
 assert.throws(()=>verificar([registros[0],registros[2]]),/CADENA_SECUENCIA_INVALIDA/);
 assert.throws(()=>verificar(registros.slice(0,2)),/CADENA_CABECERA_INCONSISTENTE/);
 assert.throws(()=>verificar([registros[0],registros[0],registros[2]]),/CADENA_EVENTO_DUPLICADO/);
 assert.throws(()=>verificar([...registros].reverse()),/CADENA_SECUENCIA_INVALIDA/);
 for(const [campo,valor,error] of [["codigo","ALTERADO",/CADENA_EVIDENCIA_NO_AUTENTICADA/],["firmaHmacV1","0".repeat(64),/CADENA_EVIDENCIA_NO_AUTENTICADA/],["hashAnteriorCadena","f".repeat(64),/CADENA_SECUENCIA_INVALIDA/],["hashCadena","f".repeat(64),/CADENA_HASH_INVALIDO/]]){
 const r=structuredClone(registros);r[1].metadata[campo]=valor;assert.throws(()=>verificar(r),error);
 }
 const extranjero=structuredClone(registros);extranjero[1].empresaId="d".repeat(24);assert.throws(()=>verificar(extranjero),/CADENA_SCOPE_INVALIDO/);
 }finally{vars.forEach((k,i)=>{if(prev[i]===undefined)delete process.env[k];else process.env[k]=prev[i];});}
});
