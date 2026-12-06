"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const registry=require("../../public/js/gruk-module-registry");
const source=fs.readFileSync(path.join(__dirname,"../../public/admin.js"),"utf8");
async function boot({enterprise=true,legacy=null,query="",denied=false}={}){
 const ctx={empresaId:"507f1f77bcf86cd799439011",sedeId:"507f1f77bcf86cd799439012",empresaNombre:"Comercio",rol:"DUEÑO",tipoNegocio:legacy?"restaurante":"retail",restaurantId:legacy,modulos:{restaurante:Boolean(legacy),inteligencia:true,inventario:true,finanzas:true}};
 const button={style:{},getAttribute:()=>"cargarModuloGRUK('restaurante')"},tenant={},content={appendChild(){}};
 let ready;const loaded=[];
 const sandbox={URLSearchParams,window:{location:{search:query,href:"/admin.html"}},localStorage:{getItem:k=>k==="grukAuthToken"?"token":legacy},sessionStorage:{getItem:()=>enterprise?"token":null},io:()=>({on(){}}),GRUKModuleRegistry:registry,cargarContextoEmpresaGRUK:async()=>{if(denied)throw Error("denied");return ctx},document:{addEventListener:(name,fn)=>{ready=fn},getElementById:id=>id==="gruk-tenant"?tenant:content,querySelectorAll:()=>[button],createElement:()=>({})}};
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 sandbox.cargarModuloGRUK=async name=>loaded.push(name);
 await ready();return {sandbox,loaded,button,tenant,content};
}
test("retail enters original admin without restaurant and hides gastronomy",async()=>{const r=await boot();assert.deepEqual(r.loaded,["centro-control"]);assert.equal(r.button.style.display,"none");assert.equal(r.tenant.textContent,"Comercio");assert.throws(()=>r.sandbox.getRestaurantId());});
test("foreign restaurant query and denied context block entry",async()=>{for(const opts of [{query:"?restaurantId=foreign"},{denied:true}]){const r=await boot(opts);assert.deepEqual(r.loaded,[]);assert.match(r.content.textContent,/validar/);}});
test("server verified legacy restaurant retains original entry",async()=>{const r=await boot({enterprise:false,legacy:"restaurant-1"});assert.deepEqual(r.loaded,["centro-control"]);assert.equal(r.sandbox.getRestaurantId(),"restaurant-1");});

test("legacy local identity cannot bypass denied server context",async()=>{const r=await boot({enterprise:false,legacy:"restaurant-1",denied:true});assert.deepEqual(r.loaded,[]);assert.match(r.content.textContent,/validar/);});
