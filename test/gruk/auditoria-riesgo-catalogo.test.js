"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {clasificarControl}=require("../../core/finanzas/auditoriaRiesgo.service");
test("all twenty controls have specific risk and action",()=>{for(let i=1;i<=20;i++){const r=clasificarControl({control:"AF-C"+String(i).padStart(3,"0"),estado:"HALLAZGO"});assert.ok(r.riesgo);assert.notEqual(r.prioridad,"NO_DETERMINADA");assert.equal(r.fraude,"NO_DETERMINADO");}});
test("statistical signal requires investigation without fraud attribution",()=>{const r=clasificarControl({control:"AF-C018",estado:"NO_EVALUABLE",evidencia:{senales:[{id:"v"}]}});assert.equal(r.prioridad,"INVESTIGAR_ANOMALIA");assert.equal(r.fraude,"NO_DETERMINADO");});
