"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),{crearDiarioOrigenPortablePersonal:crear}=require("../../public/finanzas-personales-origen-portable");
const u="a".repeat(24),pref="gruk.fp.confirmacionesOrigen.v1:"+u,hash=x=>crypto.createHash("sha256").update(x).digest("hex");
function entorno(digerir=async x=>hash(x)){const map=new Map(),d=crear({almacenamiento:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},usuarioDeToken:()=>u,digerir});return{map,d};}
function pausa(){let entrar,soltar;return{iniciada:new Promise(r=>entrar=r),libre:new Promise(r=>soltar=r),entrar:()=>entrar(),soltar:()=>soltar()};}
test("recuperación no sustituye original archivado durante cálculo de su huella",async()=>{
 const fuente=entorno();await fuente.d.preparar("t","origen_cobro_prueba_123","/prestamos/"+"b".repeat(24)+"/confirmar-origen",{confirmacion:true,origenCuentaPorCobrar:"TRABAJO",versionOrigen:"c".repeat(64)});
 const p=await fuente.d.extraer("t"),original=p.raiz,plan=await fuente.d.planRecuperacion("t",p),g=pausa();let pausada=false;
 const f=entorno(async x=>{if(x===original&&!pausada){pausada=true;g.entrar();await g.libre;}return hash(x);});
 const pendiente=f.d.recuperar("t",p,plan,true);await g.iniciada;p.raiz=JSON.stringify({version:"FP_ORIGEN_DIARIO_LOCAL_V1",usuarioId:u,entradas:[],porVerificar:[],copias:[]});g.soltar();
 await pendiente;assert.equal(f.map.get(pref+":original:"+hash(original)),original);assert.equal((await f.d.verificar("t")).entradas.length,1);
});
test("plan conserva número de originales verificados pese a cambios posteriores del paquete",async()=>{
 const fuente=entorno(),p=await fuente.d.extraer("t"),g=pausa(),f=entorno(async x=>{g.entrar();await g.libre;return hash(x);});
 const pendiente=f.d.planRecuperacion("t",p);await g.iniciada;p.archivos.push({huella:"f".repeat(64),original:"No revisado"});g.soltar();const plan=await pendiente;assert.equal(plan.originales,1);assert.equal(f.map.size,0);
});
