"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {leerEvidenciaFinanciera}=require("../../core/finanzas/auditoriaLectura.service");
test("audit admission bounds active sessions and queue, releases capacity after failures",async()=>{
 let abiertas=0,pico=0,inicios=0;
 const liberar=[];
 const connection={startSession:async()=>{
  abiertas++;inicios++;pico=Math.max(pico,abiertas);
  await new Promise(resolve=>liberar.push(resolve));
  abiertas--;throw new Error("simulated connection failure");
 }};
 const modelo={db:connection};
 const deps={connection,Venta:modelo,Gasto:modelo,MovimientoCaja:modelo,CuentaTesoreria:modelo};
 const args={scope:{empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP"},desde:new Date("2026-11-01"),hasta:new Date("2026-11-02")};
 const solicitudes=Array.from({length:110},()=>leerEvidenciaFinanciera(args,deps));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(inicios,10);
 assert.equal((await leerEvidenciaFinanciera(args,deps)).codigo,"CAPACIDAD_AUDITORIA_AGOTADA");
 for(let i=0;i<11;i++){
  assert.equal(liberar.length,10);
  liberar.splice(0).forEach(fn=>fn());
  await new Promise(resolve=>setImmediate(resolve));
 }
 const resultados=await Promise.all(solicitudes);
 assert.equal(inicios,110);assert.equal(pico,10);assert.equal(abiertas,0);
 assert.ok(resultados.every(r=>r.codigo==="LECTURA_CONSISTENTE_NO_DISPONIBLE"));
 const siguiente=leerEvidenciaFinanciera(args,deps);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(liberar.length,1);liberar.shift()();
 assert.equal((await siguiente).codigo,"LECTURA_CONSISTENTE_NO_DISPONIBLE");
});
