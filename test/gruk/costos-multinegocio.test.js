"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.resolve(__dirname,"../../public/js/costos.js"),"utf8");
const registry=require("../../public/js/gruk-module-registry.js");
function fixture(ctx,storage=new Map()){
 const context={contextoEmpresaGRUK:ctx,getRestaurantId:()=>{throw Error("restaurantId not available");},sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},document:{getElementById:()=>null}};
 vm.createContext(context);vm.runInContext(source,context);
 return {context,storage};
}
test("Costos is available and initializes for non-restaurant businesses",async()=>{
 for(const tipoNegocio of ["comercio","servicios","distribuidor","industria","otro"]){
  const ctx={empresaId:"empresaA",sedeId:"sedeA",tipoNegocio};
  assert.equal(registry.enabled("costos",ctx),true);
  const {context}=fixture(ctx);
  await context.inicializarCostosGRUK();
  assert.equal(context.getRestaurantIdCostosGRUK(),"empresa_empresaA_sede_sedeA");
  assert.equal(context.identidadCostoGRUK().restaurantId,undefined);
  assert.equal(context.centrosInicialesCostosGRUK()[0].nombre,"Operaciones");
 }
});
test("Costos isolates local data per company and branch",async()=>{
 const storage=new Map();
 const a=fixture({empresaId:"A",sedeId:"1",tipoNegocio:"comercio"},storage);
 await a.context.inicializarCostosGRUK();
 vm.runInContext('costosGRUK.push({concepto:"Costo A",valor:100}); guardarCostosLocalGRUK()',a.context);
 for(const [empresaId,sedeId] of [["B","1"],["A","2"]]){
  const b=fixture({empresaId,sedeId,tipoNegocio:"comercio"},storage);
  await b.context.inicializarCostosGRUK();
  assert.equal(vm.runInContext("costosGRUK.length",b.context),0);
 }
 assert.equal(JSON.parse(storage.get("costos_GRUK_empresa_A_sede_1"))[0].concepto,"Costo A");
});
test("Costos preserves existing restaurant records",async()=>{
 const storage=new Map([["costos_GRUK_rest1",JSON.stringify([{concepto:"Anterior",valor:1000}])]]);
 const {context}=fixture({empresaId:"A",sedeId:"1",tipoNegocio:"restaurante",restaurantId:"rest1"},storage);
 await context.inicializarCostosGRUK();
 assert.equal(vm.runInContext("costosGRUK[0].concepto",context),"Anterior");
 assert.equal(context.identidadCostoGRUK().restaurantId,"rest1");
});
test("Costos rejects missing enterprise scope",()=>{
 const {context}=fixture({empresaId:"A",tipoNegocio:"servicios"});
 assert.throws(()=>context.getRestaurantIdCostosGRUK(),/sede autenticada/);
});
