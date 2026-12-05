"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {prepararEventoHallazgo,verificarAutenticidadHallazgo}=require("../../core/finanzas/auditoriaHistorial.service");
test("audit key rotation preserves authorized history and rejects removed keys",()=>{
 const vars=["GRUK_AUDITORIA_HMAC_KEYRING","GRUK_AUDITORIA_HMAC_ACTIVE_ID","GRUK_AUDITORIA_HMAC_KEY"];
 const prev=vars.map(k=>process.env[k]);
 const a="ab".repeat(32),b="cd".repeat(32);
 const configurar=(ring,id)=>{process.env[vars[0]]=JSON.stringify(ring);process.env[vars[1]]=id;};
 const crear=()=>prepararEventoHallazgo({scope:{empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP",periodo:"2026-11-01/2026-11-02"},control:{control:"AF-C003",version:"1",codigo:"DUPLICADO",estado:"HALLAZGO"},identidadHallazgo:"prueba",capturadoAt:"2026-11-02T00:00:00Z"});
 try{
 delete process.env[vars[0]];process.env[vars[2]]=a;
 const legacy=crear();
 configurar({k1:a},"k1");const primero=crear();
 assert.equal(primero.metadata.claveHmacId,"k1");
 configurar({k1:a,k2:b},"k2");const segundo=crear();
 assert.equal(segundo.metadata.claveHmacId,"k2");
 for(const e of [legacy,primero,segundo])assert.equal(verificarAutenticidadHallazgo(e),"FIRMA_VALIDA");
 const alterado=structuredClone(primero);alterado.metadata.claveHmacId="k2";assert.equal(verificarAutenticidadHallazgo(alterado),"FIRMA_INVALIDA");
 delete alterado.metadata.firmaHmacV2;assert.equal(verificarAutenticidadHallazgo(alterado),"FIRMA_INVALIDA");
 configurar({k2:b},"k2");assert.equal(verificarAutenticidadHallazgo(primero),"CLAVE_NO_DISPONIBLE");assert.equal(verificarAutenticidadHallazgo(segundo),"FIRMA_VALIDA");
 configurar({k2:b},"inexistente");assert.throws(crear,/CLAVE_ACTIVA_INVALIDA/);
 configurar({k2:"invalid"},"k2");assert.throws(crear,/ANILLO_INVALIDO/);
 }finally{vars.forEach((k,i)=>{if(prev[i]===undefined)delete process.env[k];else process.env[k]=prev[i];});}
});
