"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {prepararEventoHallazgo,verificarHuellaHallazgo,verificarAutenticidadHallazgo}=require("../../core/finanzas/auditoriaHistorial.service");
test("HMAC rejects forged checksum and distinguishes removed signatures",()=>{
 const previo=process.env.GRUK_AUDITORIA_HMAC_KEY;
 try{
 process.env.GRUK_AUDITORIA_HMAC_KEY="ab".repeat(32);
 const e=prepararEventoHallazgo({scope:{empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP",periodo:"2026-11-01/2026-11-02"},control:{control:"AF-C003",version:"1",codigo:"DUPLICADO",estado:"HALLAZGO"},identidadHallazgo:"prueba",capturadoAt:"2026-11-02T00:00:00Z"});
 e._id=e.metadata.eventoId.slice(0,24);
 assert.equal(verificarAutenticidadHallazgo(e),"FIRMA_VALIDA");
 const f=structuredClone(e),m=f.metadata;m.codigo="FALSIFICADO";
 m.huellaV1=createHash("sha256").update(JSON.stringify(["GRUK_HALLAZGO_V1",f.empresaId,f.sedeId,m.eventoId,m.identidad,m.cuentaId,m.periodo,m.moneda,m.control,m.version,m.codigo,m.capturadoAt])).digest("hex");
 assert.equal(verificarHuellaHallazgo(f),"HUELLA_COINCIDE");
 assert.equal(verificarAutenticidadHallazgo(f),"FIRMA_INVALIDA");
 delete f.metadata.firmaHmacV1;assert.equal(verificarAutenticidadHallazgo(f),"SIN_FIRMA");
 process.env.GRUK_AUDITORIA_HMAC_KEY="cd".repeat(32);assert.equal(verificarAutenticidadHallazgo(e),"FIRMA_INVALIDA");
 delete process.env.GRUK_AUDITORIA_HMAC_KEY;assert.equal(verificarAutenticidadHallazgo(e),"CLAVE_NO_DISPONIBLE");
 }finally{if(previo===undefined)delete process.env.GRUK_AUDITORIA_HMAC_KEY;else process.env.GRUK_AUDITORIA_HMAC_KEY=previo;}
});
