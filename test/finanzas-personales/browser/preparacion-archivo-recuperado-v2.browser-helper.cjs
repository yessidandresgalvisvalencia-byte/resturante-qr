"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path"),crypto=require("node:crypto"),{entorno}=require("../helpers/conservacionRecuperadaV2Fixture.cjs");
module.exports=async function({browser,ancho,ROOT,assets,token,u}){
 const x=await entorno(11),origin="http://127.0.0.1:43816",errores=[],rs=new Map(x.f.datos.map(d=>[d.b.id,d.r]));let gets=0,posts=0;
 const c=await browser.newContext({viewport:{width:ancho,height:1000},serviceWorkers:"block"}),p=await c.newPage();p.on("pageerror",e=>errores.push(e.message));p.on("dialog",d=>d.accept());
 await c.addInitScript(({rows,t})=>{sessionStorage.setItem("grukPersonalToken",t);if(!sessionStorage.getItem("PREPARACION_V2_SEED")){for(const [k,v]of rows)sessionStorage.setItem(k,v);sessionStorage.setItem("PREPARACION_V2_SEED","1");}},{rows:[...x.m],t:token(u)});
 await c.route("**/*",async route=>{const req=route.request(),url=new URL(req.url());assert.equal(url.origin,origin);
  if(url.pathname==="/socket.io/socket.io.js")return route.fulfill({contentType:"application/javascript",body:"window.io=()=>({on(){},disconnect(){}});"});
  if(url.pathname.startsWith("/api/v81/movimientos/cierres/")){gets++;assert.equal(req.method(),"GET");const id=url.pathname.split("/").at(-1);assert.ok(rs.has(id));return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,recibo:rs.get(id)})});}
  if(url.pathname.startsWith("/api/")){if(req.method()!=="GET"){posts++;assert.fail("Preparar copia no registra dinero");}return route.fulfill({status:422,contentType:"application/json",body:'{"ok":false,"error":"Fuera de ensayo"}'});}
  const name=url.pathname.slice(1);if(!assets.has(name))return route.fulfill({status:404,body:"Fuera de ensayo"});return route.fulfill({contentType:name.endsWith(".js")?"application/javascript":name.endsWith(".css")?"text/css":"text/html",body:await fs.readFile(path.join(ROOT,"public",name))});
 });
 try{
  const storage=()=>p.evaluate(()=>Object.entries(sessionStorage).filter(([k])=>k.startsWith("gruk.fp.")).sort()),estado=texto=>p.waitForFunction(texto=>document.getElementById("cierreCopiaEstado").textContent.includes(texto)&&!document.getElementById("cierrePreparacionV2Conservar").disabled,texto);
  await p.goto(origin+"/finanzas-personales.html");await p.locator('[data-tab="inicio"]').click();const antes=await storage();
  await p.locator("#cierrePreparacionV2Conservar").click();await estado("No se pudo");assert.deepEqual(await storage(),antes);assert.equal(gets,0);
  await p.locator("#baseCuarentenaConsultar").click();await p.waitForFunction(()=>document.getElementById("baseCuarentenaVista").children.length===11&&!document.getElementById("baseCuarentenaConsultar").disabled);
  for(const d of x.f.datos){await p.getByRole("button",{name:"Volver a consultar recibo propio "+d.b.id,exact:true}).click();await p.waitForFunction(()=>!document.getElementById("baseCuarentenaConsultar").disabled);}
  await p.locator("#baseCuarentenaActivar").click();await p.waitForFunction(()=>document.getElementById("baseCuarentenaEstado").textContent.includes("Activación local verificada"));assert.equal(gets,11);
  await p.locator("#cierrePreparacionV2Conservar").click();await estado("Preparación conservada");const preparados=await storage(),map=new Map(preparados);for(const [k,v]of antes)assert.equal(map.get(k),v,k);assert.equal(preparados.length,antes.length+3);
  await p.locator("#cierrePreparacionV2Conservar").click();await estado("Preparación ya conservada");assert.deepEqual(await storage(),preparados);
  const frase="Frase independiente para cierres 2026",boton=p.getByRole("button",{name:"Descargar esta revisión cifrada",exact:true});await p.locator("#cierreCopiaFrase").fill(frase);const [d]=await Promise.all([p.waitForEvent("download"),boton.click()]);const raw=await fs.readFile(await d.path(),"utf8"),abierto=await x.cp.abrir(u,raw,frase);assert.equal(abierto.filas.length,11);assert.match(d.suggestedFilename(),/gruk-revision-cierres-/);
  await p.reload();await p.locator('[data-tab="inicio"]').click();await p.locator("#cierrePreparacionV2Retomar").click();await estado("1 preparación(es)");assert.equal(gets,11);assert.deepEqual(await storage(),preparados);
  await p.locator("#cierrePreparacionV2Conservar").click();await estado("No se pudo");assert.deepEqual(await storage(),preparados);await p.locator("#cierreCopiaArchivarCatalogo").click();await estado("No se pudo");assert.deepEqual(await storage(),preparados);
  await p.locator("#cierrePreparacionV2Retomar").click();await estado("1 preparación(es)");const layout=await p.locator("#cierreCopiaVista").evaluate(el=>({a:el.clientWidth,c:el.scrollWidth,p:document.documentElement.scrollWidth,v:innerWidth}));assert.ok(layout.c<=layout.a+1&&layout.p<=layout.v+1);
  if(process.env.FP_BROWSER_EVIDENCE_DIR){const file="preparacion-archivo-recuperado-v2-"+ancho+".png",b=await p.locator("#cierreCopiaEstado").screenshot({path:path.join(process.env.FP_BROWSER_EVIDENCE_DIR,file)});console.log("FP_BROWSER_PREPARACION_ARCHIVO_V2_CAPTURA",JSON.stringify({file,sha256:crypto.createHash("sha256").update(b).digest("hex")}));}
  await p.locator("#logout").click();assert.equal(await p.locator("#cierreCopiaVista").innerText(),"");assert.deepEqual(await storage(),preparados);assert.equal(posts,0);assert.deepEqual(errores,[]);
  console.log("FP_BROWSER_PREPARACION_ARCHIVO_V2_V81",JSON.stringify({ancho,referencias:11,GETPropios:gets,POST:posts,sinActivarNoPrepara:true,preparacionDurable:true,replaySinDuplicacion:true,recargaRetomaSinActivar:true,revisionCifradaDescargadaYAbierta:true,fuentesLiterales:true,catalogoNoRotado:true,entradaArchivoAnteriorV2Bloqueada:true,logoutConservaOriginales:true,overflow:false,redInterceptada:true,dispositivoFisico:false}));
 }finally{await c.close();}
};
