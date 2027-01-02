"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),{crearAgendaRecuperable}=require("../../public/finanzas-personales-calendario");
const u="a".repeat(24),key="gruk.fp.calendario.v81:"+u,hash=x=>crypto.createHash("sha256").update(x).digest("hex");
function entorno(digerir=async x=>hash(x),map=new Map()){return{map,c:crearAgendaRecuperable({almacenamiento:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},usuarioDeToken:()=>u,digerir,nuevaId:()=>"copilot_original_123"})};}
async function paquete(){const f=entorno();f.c.formulario("token",{ciConcepto:"Formulario original sin enviar"});return f.c.extraer("token");}
function pausa(){let iniciar,liberar;return{iniciada:new Promise(r=>iniciar=r),libre:new Promise(r=>liberar=r),iniciar:()=>iniciar(),liberar:()=>liberar()};}
test("recuperación conserva paquete y plan admitidos durante verificación asíncrona",async()=>{
 const p=await paquete(),original=p.raiz,base=entorno(),plan=await base.c.planRecuperacion("token",p),g=pausa();
 const f=entorno(async x=>{g.iniciar();await g.libre;return hash(x);});
 const pendiente=f.c.recuperar("token",p,plan,true);await g.iniciada;
 p.raiz=JSON.stringify({formulario:{ciConcepto:"Sustitución no revisada"},entradas:[]});g.liberar();
 assert.deepEqual(await pendiente,{yaRecuperada:false});assert.equal(f.map.get(key),original);assert.equal(f.c.leer("token").formulario.ciConcepto,"Formulario original sin enviar");
});
test("plan no adopta páginas agregadas por el llamador durante el digest",async()=>{
 const p=await paquete(),g=pausa(),f=entorno(async x=>{g.iniciar();await g.libre;return hash(x);});
 const pendiente=f.c.planRecuperacion("token",p);await g.iniciada;p.archivos=[{huella:"f".repeat(64),original:"no revisado"}];g.liberar();
 const plan=await pendiente;assert.equal(plan.archivos,undefined);assert.equal(plan.entradas,0);assert.equal(f.map.size,0);
});
