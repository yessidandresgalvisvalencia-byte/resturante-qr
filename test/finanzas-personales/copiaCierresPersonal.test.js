"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{webcrypto}=require("node:crypto"),{crear}=require("../../public/finanzas-personales-copia-cierres"),{crear:controlador}=require("../../public/finanzas-personales-cierre-sesion-recuperacion");
const u="a".repeat(24),id="cs_00000000-0000-4000-8000-000000000001",key="cierre_cifrado001",frase="Frase sintética de ensayo no productiva";
function fixture(){const map=new Map(),s={usuario:u,token:"token-sintetico",revision:1},http=[],storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},c=controlador({almacenamiento:storage,sesion:()=>s,locks:{request:async(k,o,fn)=>fn()},api:async(p,o)=>{http.push(o.method);return{ok:true,recibo:{usuarioId:u,sesionId:id,cierreId:"cs_00000000-0000-4000-8000-000000000002",cerrada:true,creadoEn:"2026-12-29T00:00:00.000Z"}};}});return{map,s,http,storage,c,cp:crear({cierres:c,sesion:()=>s,crypto:webcrypto})};}
async function fuente(){const f=fixture();await f.c.preparar(id,key);await f.c.enviar();await f.c.archivar(id,key,"ARCHIVAR_CIERRE_VERIFICADO");f.http.length=0;return f;}
test("AES-GCM real transfiere literales, no expone frase/token y recupera idempotente sin HTTP",async()=>{
 const a=await fuente(),original=[...a.map],archivo=await a.cp.exportar(frase),b=fixture(),vista=await b.cp.abrir(archivo,frase);
 assert.deepEqual(vista,{usuarioId:u,archivos:1,soloReferencias:true});assert.equal(b.map.size,0);assert.equal(archivo.includes(frase),false);assert.equal(archivo.includes(a.s.token),false);assert.equal(archivo.includes(id),false);
 assert.equal(JSON.parse(archivo).iteraciones,600000);
 await b.cp.recuperar(vista,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");await b.cp.recuperar(vista,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");
 assert.deepEqual([...b.map].sort(),original.sort());assert.deepEqual(a.http,[]);assert.deepEqual(b.http,[]);assert.deepEqual([...a.map].sort(),original.sort());
 await assert.rejects(b.cp.recuperar({...vista},"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));await assert.rejects(b.cp.recuperar(vista,true));
});
test("frase incorrecta, ciphertext alterado y otro usuario no producen escrituras",async()=>{
 const a=await fuente(),archivo=await a.cp.exportar(frase),b=fixture();
 await assert.rejects(b.cp.abrir(archivo,"Otra frase suficientemente larga"));
 const x=JSON.parse(archivo);x.datos=(x.datos[0]==="A"?"B":"A")+x.datos.slice(1);await assert.rejects(b.cp.abrir(JSON.stringify(x),frase));
 b.s.usuario="b".repeat(24);await assert.rejects(b.cp.abrir(archivo,frase));assert.equal(b.map.size,0);assert.deepEqual(b.http,[]);
});
test("cambio de sesión invalida preparación; conflicto conserva destino",async()=>{
 const a=await fuente(),archivo=await a.cp.exportar(frase),b=fixture(),v=await b.cp.abrir(archivo,frase);
 b.s.revision++;await assert.rejects(b.cp.recuperar(v,"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));assert.equal(b.map.size,0);
 const v2=await b.cp.abrir(archivo,frase);await b.c.preparar(id,"cierre_otro00001");const antes=[...b.map];await assert.rejects(b.cp.recuperar(v2,"RECUPERAR_ARCHIVOS_SIN_REENVIAR"));assert.deepEqual([...b.map],antes);
});
test("contexto cambia durante derivación; no entrega copia ni escribe",async()=>{
 const a=await fuente();let cambio=false;
 const crypto={getRandomValues:v=>webcrypto.getRandomValues(v),subtle:new Proxy(webcrypto.subtle,{get(t,k){if(k==="deriveKey")return async(...args)=>{const r=await t.deriveKey(...args);a.s.revision++;cambio=true;return r;};const v=t[k];return typeof v==="function"?v.bind(t):v;}})};
 const cp=crear({cierres:a.c,sesion:()=>a.s,crypto}),antes=[...a.map];await assert.rejects(cp.exportar(frase));assert.equal(cambio,true);assert.deepEqual([...a.map],antes);assert.deepEqual(a.http,[]);
});
test("sin Web Crypto o frase corta no exporta ni toca HTTP",async()=>{
 const a=await fuente();await assert.rejects(a.cp.exportar("corta"));const cp=crear({cierres:a.c,sesion:()=>a.s,crypto:{}});await assert.rejects(cp.exportar(frase));assert.deepEqual(a.http,[]);
});
