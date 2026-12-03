const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const root=path.resolve(__dirname,"../../public");
const html=fs.readFileSync(path.join(root,"admin.html"),"utf8");
const js=fs.readFileSync(path.join(root,"admin.js"),"utf8");
for(const [,name] of html.matchAll(/onclick="cargarModuloGRUK\('([^']+)'\)"/g)){
 test("Admin navigation: "+name,async()=>{
 const panel={dataset:{},innerHTML:"",querySelector:()=>null};
 const ctx=vm.createContext({console,io:()=>({on(){}}),document:{addEventListener(){},getElementById:id=>id==="contenidoPrincipalGRUK"?panel:null},window:{addEventListener(){}},localStorage:{getItem(){return null}},sessionStorage:{getItem(){return null}},GRUKModuleRegistry:{enabled:()=>true},grukFetch:async url=>({ok:true,text:async()=>fs.readFileSync(path.join(root,url),"utf8")})});
 const source=js.slice(0,js.indexOf('document.addEventListener("DOMContentLoaded"'));
 vm.runInContext(source,ctx);
 vm.runInContext("adminReadyGRUK=true; cargarCSSModuloGRUK=()=>{}; cargarScriptModuloGRUK=async()=>{}; inicializarModuloGRUK=async()=>{};",ctx);
 await ctx.cargarModuloGRUK(name);
 assert.equal(panel.dataset.moduloActual,name);
 assert.equal(panel.innerHTML,fs.readFileSync(path.join(root,"modulos",name+".html"),"utf8"));
 });
}
