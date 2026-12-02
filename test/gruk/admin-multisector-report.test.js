"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
test("enterprise report renders exact server amounts without restaurant",async()=>{
 const lines=[];const body={textContent:"",replaceChildren(){lines.length=0},appendChild(p){lines.push(p.textContent)}};
 const ctx={empresaId:"507f1f77bcf86cd799439011",sedeId:"507f1f77bcf86cd799439012",restaurantId:null};
 const sandbox={contextoEmpresaGRUK:ctx,URLSearchParams,window:{open:()=>({document:{body,createElement:()=>({})}})},grukFetch:async url=>{assert.match(url,/sedeId=507f1f77bcf86cd799439012/);assert.match(url,/precision=exact/);return {ok:true,json:async()=>({ok:true,resumenExacto:{unidad:"COP",ingresos:"123.45",gastos:"20.01"}})}}};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,"../../public/js/reportes.js"),"utf8"),sandbox);
 await sandbox.generarReporteEjecutivo();
 assert.ok(lines.includes("Ingresos registrados: COP 123.45"));assert.ok(lines.includes("Gastos registrados: COP 20.01"));
 assert.equal(sandbox.getRestaurantIdManual(),"empresa_"+ctx.empresaId+"_sede_"+ctx.sedeId);
});
