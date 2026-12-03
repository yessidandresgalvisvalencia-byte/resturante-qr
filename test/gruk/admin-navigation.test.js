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

test("All 18 main buttons accounted for",()=>{
 assert.equal([...html.matchAll(/<button\b/g)].length,18);
 assert.equal([...html.matchAll(/onclick="cargarModuloGRUK\('([^']+)'\)"/g)].length,13);
});
test("Menu toggles open and closed",()=>{
 let open=false;
 const ctx=vm.createContext({io:()=>({on(){}}),document:{getElementById:()=>({classList:{toggle(){open=!open}}})}});
 vm.runInContext(js.slice(0,js.indexOf("function cargarCSSModuloGRUK")),ctx);
 ctx.toggleMenuGRUK();assert.equal(open,true);
 ctx.toggleMenuGRUK();assert.equal(open,false);
});
for(const [,action,target] of html.matchAll(/onclick="((?:if \(adminReadyGRUK\) )?window.location.href='([^']+)')"/g)){
 test("Navigation destination "+target,()=>{
 const ctx=vm.createContext({window:{location:{href:""}},adminReadyGRUK:true});
 vm.runInContext(action,ctx);
 assert.equal(ctx.window.location.href,target);
 assert.ok(fs.existsSync(path.join(root,target)));
 if(action.startsWith("if")){ctx.adminReadyGRUK=false;ctx.window.location.href="";vm.runInContext(action,ctx);assert.equal(ctx.window.location.href,"");}
 });
}
test("Logout clears session credentials and redirects",()=>{
 const removed=[],session=[],location={replace(v){this.target=v}};
 const match=html.match(/document\.getElementById\("gruk-logout"\)\.onclick=(\(\)=>\{[^}]+\})/);
 assert.ok(match);
 const ctx=vm.createContext({localStorage:{removeItem:k=>removed.push(k)},sessionStorage:{removeItem:k=>session.push(k)},location});
 vm.runInContext("("+match[1]+")()",ctx);
 assert.deepEqual(removed,["grukAuthToken","adminRestaurantId","adminUsuario"]);
 assert.deepEqual(session,["grukEnterpriseToken","grukEnterpriseIdentity"]);
 assert.equal(location.target,"/login-empresa.html");
});
