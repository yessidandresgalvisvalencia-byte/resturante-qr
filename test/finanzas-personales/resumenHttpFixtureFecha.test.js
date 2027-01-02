"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{vencimientoHoyBogota}=require("./helpers/resumenHttpAutorizado");
for(const [corte,esperada] of [
 ["2026-12-31T05:00:00.000Z","2027-01-01T04:59:59.999Z"],
 ["2027-01-01T04:59:59.998Z","2027-01-01T04:59:59.999Z"],
 ["2027-01-01T05:00:00.000Z","2027-01-02T04:59:59.999Z"],
 ["2028-02-29T12:00:00.000Z","2028-03-01T04:59:59.999Z"]
])test("cuotas del ensayo vencen hoy en Colombia sin cruzar periodo: "+corte,()=>{const now=new Date(corte),fecha=vencimientoHoyBogota(now);assert.equal(fecha.toISOString(),esperada);assert.ok(fecha>now);assert.equal(now.toISOString(),corte);});
