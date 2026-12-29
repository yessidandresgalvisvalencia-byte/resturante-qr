"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
if(process.env.NODE_ENV!=="test"||process.env.FP_BROWSER_TRANSPORTE_PRUEBA!=="SOLO_LOOPBACK_SINTETICO")throw Error("Ensayo cross-tab requiere opt-in sintético");
const {chromium}=require(process.env.FP_PLAYWRIGHT_MODULE||"playwright");
test("Web Locks real: dos pestañas, POST único, recarga y GET después de socket perdido",{timeout:20000},async()=>{
 const u="a".repeat(24),id="cs_00000000-0000-4000-8000-000000000001",clave="cierre_original001",recibo={usuarioId:u,sesionId:id,cierreId:"cs_00000000-0000-4000-8000-000000000002",cerrada:true,creadoEn:"2026-12-29T00:00:00Z"};
 const fuente=fs.readFileSync(path.join(__dirname,"../../../public/finanzas-personales-cierre-sesion-recuperacion.js"));
 let posts=0,gets=0,browser,context;
 const ruta="/conversaciones/sesiones/"+id+"/cierres";
 const server=http.createServer((req,res)=>{
  if(req.url==="/"&&req.method==="GET"){res.setHeader("Content-Type","text/html");res.end("<!doctype html><title>Ensayo sintético de sesión</title>");return;}
  if(req.url==="/cliente.js"&&req.method==="GET"){res.setHeader("Content-Type","text/javascript");res.end(fuente);return;}
  if(req.url===ruta&&req.method==="POST"){posts++;req.resume();req.on("end",()=>req.socket.destroy());return;}
  if(req.url===ruta+"/recibos/"+clave&&req.method==="GET"){gets++;res.setHeader("Content-Type","application/json");res.end(JSON.stringify({ok:true,recibo}));return;}
  res.writeHead(404);res.end();
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origen="http://127.0.0.1:"+server.address().port;
 async function instalar(page){
  await page.goto(origen);await page.addScriptTag({url:origen+"/cliente.js"});
  await page.evaluate(({u})=>{
   window.identidad={usuario:u,token:"sintetico-local",revision:1};
   window.c=window.crearRecuperacionCierreSesionPersonal({almacenamiento:localStorage,sesion:()=>window.identidad,api:async(p,o,ctx)=>{
    if(ctx.token!==window.identidad.token||ctx.revision!==window.identidad.revision)throw Error("Contexto cambió");
    return await(await fetch(p,{...o,headers:{"Content-Type":"application/json"}})).json();
   }});
  },{u});
 }
 try{
  browser=await chromium.launch({headless:true,...(process.env.FP_BROWSER_EXECUTABLE?{executablePath:process.env.FP_BROWSER_EXECUTABLE}:{})});
  context=await browser.newContext({serviceWorkers:"block"});const a=await context.newPage(),b=await context.newPage();
  await instalar(a);await instalar(b);
  assert.equal(await a.evaluate(()=>typeof navigator.locks?.request),"function");
  await a.evaluate(({id,clave})=>window.c.preparar(id,clave),{id,clave});
  assert.equal(await b.evaluate(()=>window.c.leer().clave),clave);
  const resultados=await Promise.all([a,b].map(page=>page.evaluate(async()=>{try{await window.c.enviar();return"confirmado";}catch{return"incierto";}})));
  assert.deepEqual(resultados,["incierto","incierto"]);assert.equal(posts,1);
  await instalar(a);assert.equal(await a.evaluate(()=>window.c.leer().enviado),true);
  assert.equal(await a.evaluate(async()=>{try{await window.c.enviar();return false;}catch{return true;}}),true);assert.equal(posts,1);
  assert.deepEqual(await a.evaluate(()=>window.c.recuperar()),recibo);assert.equal(gets,1);assert.equal(posts,1);
  assert.equal(await b.evaluate(async()=>{const c=window.crearRecuperacionCierreSesionPersonal({almacenamiento:localStorage,sesion:()=>window.identidad,locks:null,api:()=>{throw Error("No enviar");}});try{await c.enviar();return false;}catch{return true;}}),true);assert.equal(posts,1);
  console.log("FP_WEB_LOCKS_CIERRE_DOS_PESTANAS_R426",JSON.stringify({locksReales:true,localStorageReal:true,pestanas:2,POSTUnico:posts,recargaConserva:true,recuperacionSoloGET:true,sinLocksNoPOST:true,datos:"sinteticos",habilitaProduccion:false}));
 }finally{if(context)await context.close();if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
