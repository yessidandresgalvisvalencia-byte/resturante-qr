"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const admin=fs.readFileSync(path.resolve(__dirname,"../../public/admin.js"),"utf8");
const inicio=admin.slice(admin.indexOf('document.addEventListener("DOMContentLoaded", async () => {'));
function fixture(context,opts={}){
 const store=new Map([["grukAuthToken","token"],["adminRestaurantId","old"]]);
 const root={textContent:"",appendChild(){}},tenant={textContent:""};
 let ready=false,called=0,init;
 const env={URLSearchParams,window:{location:{search:opts.search||"",href:""},inicializarAvisosOperativosGRUK(){}},localStorage:{getItem:k=>store.get(k)||null},document:{addEventListener:(name,fn)=>init=fn,getElementById:id=>id==="gruk-tenant"?tenant:root,querySelectorAll:()=>[],createElement:()=>({})},cargarContextoEmpresaGRUK:async()=>{if(context instanceof Error)throw context;return context;},contextoEmpresaGRUK:null,adminReadyGRUK:false,cargarModuloGRUK:async()=>{called++;}};
 vm.createContext(env);vm.runInContext(inicio,env);
 return {env,root,tenant,run:async()=>{await init();return called;}};
}
test("admin loads enterprise context even without sessionStorage flag",async()=>{
 const context={empresaId:"A",sedeId:"1",empresaNombre:"Empresa",rol:"DUEÑO",restaurantId:null};
 const f=fixture(context);assert.equal(await f.run(),1);assert.equal(f.env.adminReadyGRUK,true);assert.equal(f.env.contextoEmpresaGRUK,context);
});
test("admin rejects local restaurant fallback when server rejects scope",async()=>{
 const f=fixture(Error("unauthorized"));assert.equal(await f.run(),0);assert.equal(f.env.adminReadyGRUK,false);assert.match(f.root.textContent,/validar una empresa/);
});
test("admin refuses conflicting URL and employee roles",async()=>{
 const context={empresaId:"A",sedeId:"1",empresaNombre:"Empresa",rol:"DUEÑO",restaurantId:"restA"};
 const f=fixture(context,{search:"?restaurantId=restB"});assert.equal(await f.run(),0);
 const g=fixture({...context,rol:"EMPLEADO"});assert.equal(await g.run(),0);
});
