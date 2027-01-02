"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
if(process.env.NODE_ENV!=="test"||process.env.FP_BROWSER_TRANSPORTE_PRUEBA!=="SOLO_LOOPBACK_SINTETICO")throw Error("Ensayo cross-tab requiere opt-in sintético");
const {chromium}=require(process.env.FP_PLAYWRIGHT_MODULE||"playwright");
for(const fallo of ["sin-cabeceras","cuerpo-interrumpido","respuesta-completa"]){
 test("Web Locks real: exclusión entre pestañas y recuperación — "+fallo,{timeout:20000},async()=>{
  const u="a".repeat(24),id="cs_00000000-0000-4000-8000-000000000001",clave="cierre_original001",recibo={usuarioId:u,sesionId:id,cierreId:"cs_00000000-0000-4000-8000-000000000002",cerrada:true,creadoEn:"2026-12-29T00:00:00Z"};
  const fuente=fs.readFileSync(path.join(__dirname,"../../../public/finanzas-personales-cierre-sesion-recuperacion.js"));
  let gets=0,browser,context,contextDestino,contextCifrado;const cuerpos=[];
  const ruta="/conversaciones/sesiones/"+id+"/cierres";
  const server=http.createServer((req,res)=>{
   if(req.url==="/"&&req.method==="GET"){res.setHeader("Content-Type","text/html");res.end("<!doctype html><title>Ensayo sintético de sesión</title>");return;}
   if(req.url==="/portable.js"||req.url==="/copia.js"){res.setHeader("Content-Type","text/javascript");res.end(fs.readFileSync(path.join(__dirname,"../../../public/",req.url==="/portable.js"?"finanzas-personales-diario-portable.js":"finanzas-personales-copia-cierres.js")));return;}
   if(req.url==="/cliente.js"&&req.method==="GET"){res.setHeader("Content-Type","text/javascript");res.end(fuente);return;}
   if(req.url===ruta&&req.method==="POST"){
    let cuerpo="";req.setEncoding("utf8");req.on("data",x=>{cuerpo+=x;});req.on("end",()=>{
     cuerpos.push(cuerpo);
     if(fallo==="sin-cabeceras"){req.socket.destroy();return;}
     const completo=JSON.stringify({ok:true,recibo});res.setHeader("Content-Type","application/json");
     if(fallo==="cuerpo-interrumpido"){
      res.setHeader("Content-Length",Buffer.byteLength(completo));
      // El callback acredita que se enviaron cabeceras y parte del cuerpo antes del corte.
      res.write('{"ok":',()=>req.socket.destroy());return;
     }
     res.end(completo);
    });return;
   }
   if(req.url===ruta+"/recibos/"+clave&&req.method==="GET"){gets++;res.setHeader("Content-Type","application/json");res.end(JSON.stringify({ok:true,recibo}));return;}
   res.writeHead(404);res.end();
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const origen="http://127.0.0.1:"+server.address().port;
  async function instalar(page){
   await page.goto(origen);await page.addScriptTag({url:origen+"/cliente.js"});await page.addScriptTag({url:origen+"/portable.js"});await page.addScriptTag({url:origen+"/copia.js"});
   await page.evaluate(({u})=>{
    window.identidad={usuario:u,token:"sintetico-local",revision:1};window.enviosApi=0;
    window.c=window.crearRecuperacionCierreSesionPersonal({almacenamiento:localStorage,sesion:()=>window.identidad,api:async(p,o,ctx)=>{
     if(ctx.token!==window.identidad.token||ctx.revision!==window.identidad.revision)throw Error("Contexto cambió");
     if(o.method==="POST")window.enviosApi++;
     return await(await fetch(p,{...o,headers:{"Content-Type":"application/json"}})).json();
    }});
    window.cc=window.CopiaCierresPersonal.crear({cierres:window.c,sesion:()=>window.identidad});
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
   if(fallo==="respuesta-completa")assert.deepEqual(resultados.sort(),["confirmado","incierto"]);
   else assert.deepEqual(resultados,["incierto","incierto"]);
   const llamadas=await Promise.all([a,b].map(page=>page.evaluate(()=>window.enviosApi)));
   assert.equal(llamadas[0]+llamadas[1],1,"El controlador sólo puede invocar un POST entre ambas pestañas");
   const posts=cuerpos.length;assert.ok(posts>=1);
   // Sin ninguna cabecera, el navegador puede retransmitir la misma solicitud.
   // No confundir invocación de aplicación con intentos de transporte.
   if(fallo!=="sin-cabeceras")assert.equal(posts,1,"Sin retransmisión tras respuesta HTTP reconocida");
   for(const cuerpo of cuerpos)assert.deepEqual(JSON.parse(cuerpo),{confirmacion:"CERRAR_SESION",solicitudId:clave});
   await instalar(a);assert.equal(await a.evaluate(()=>window.c.leer().enviado),true);
   assert.equal(await a.evaluate(async()=>{try{await window.c.enviar();return false;}catch{return true;}}),true);assert.equal(cuerpos.length,posts);
   assert.deepEqual(await a.evaluate(()=>window.c.recuperar()),recibo);assert.equal(gets,1);assert.equal(cuerpos.length,posts);
   assert.equal(await a.evaluate(()=>window.enviosApi),0,"Recarga y recuperación no vuelven a invocar POST");
   assert.deepEqual(await b.evaluate(async()=>{let invocaciones=0;const c=window.crearRecuperacionCierreSesionPersonal({almacenamiento:localStorage,sesion:()=>window.identidad,locks:null,api:()=>{invocaciones++;throw Error("No enviar");}});let rechazado=false;try{await c.enviar();}catch{rechazado=true;}return{rechazado,invocaciones};}),{rechazado:true,invocaciones:0});assert.equal(cuerpos.length,posts);
   const original=await a.evaluate(({u})=>localStorage.getItem("gruk.fp.cierreSesion.v1:"+u),{u});
   const acuses=await Promise.all([a,b].map(page=>page.evaluate(({id,clave})=>window.c.archivar(id,clave,"ARCHIVAR_CIERRE_VERIFICADO"),{id,clave})));
   assert.deepEqual(acuses[0],{archivada:true,sesionId:id,clave});assert.deepEqual(acuses[0],acuses[1]);
   assert.equal(gets,2,"Dos archivadores comparten un solo GET bajo Web Locks");assert.equal(cuerpos.length,posts);
   assert.equal(await a.evaluate(()=>window.c.leer()),null);
   assert.equal(await b.evaluate(({clave})=>window.c.archivo(clave).raizOriginal,{clave}),original);
   const paqueteArchivos=await a.evaluate(()=>window.c.extraerArchivos());
   const siguienteId="cs_00000000-0000-4000-8000-000000000003",siguienteClave="cierre_siguiente001";
   await a.evaluate(({siguienteId,siguienteClave})=>window.c.preparar(siguienteId,siguienteClave),{siguienteId,siguienteClave});
   const raizNueva=await a.evaluate(({u})=>localStorage.getItem("gruk.fp.cierreSesion.v1:"+u),{u});
   await b.evaluate(({id,clave})=>window.c.archivar(id,clave,"ARCHIVAR_CIERRE_VERIFICADO"),{id,clave});
   assert.equal(await b.evaluate(({u})=>localStorage.getItem("gruk.fp.cierreSesion.v1:"+u),{u}),raizNueva,"Repetir archivo no elimina intención posterior");
   await instalar(a);
   assert.equal(await a.evaluate(()=>window.c.leer().clave),siguienteClave);
   assert.deepEqual(await a.evaluate(()=>window.c.archivos()),[{sesionId:id,clave}]);
   assert.equal(await a.evaluate(({clave})=>window.c.archivo(clave).raizOriginal,{clave}),original);
   assert.deepEqual(await a.evaluate(({clave})=>window.c.recuperarArchivo(clave),{clave}),recibo);
   assert.equal(gets,3);assert.equal(cuerpos.length,posts);assert.equal(await a.evaluate(()=>window.enviosApi),0);
   contextDestino=await browser.newContext({serviceWorkers:"block"});const destino=await contextDestino.newPage();await instalar(destino);
   assert.deepEqual(await destino.evaluate(async p=>{const plan=window.c.planRecuperacionArchivos(p);return window.c.recuperarArchivos(p,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");},paqueteArchivos),{recuperados:1,soloReferencias:true});
   assert.equal(gets,3);assert.equal(cuerpos.length,posts);
   assert.equal(await destino.evaluate(()=>window.c.leer()),null);
   assert.equal(await destino.evaluate(k=>window.c.archivo(k).raizOriginal,clave),original);
   assert.deepEqual(await destino.evaluate(k=>window.c.recuperarArchivo(k),clave),recibo);assert.equal(gets,4);assert.equal(cuerpos.length,posts);
   assert.equal(await a.evaluate(({u})=>localStorage.getItem("gruk.fp.cierreSesion.v1:"+u),{u}),raizNueva);
   console.log("FP_TRANSFERENCIA_ARCHIVOS_CIERRE_R429",JSON.stringify({fallo,perfilesAislados:true,originalLiteral:true,origenIntacto:true,restaurarSinRed:true,consultaPosteriorSoloGET:true,sinPOSTAdicional:true,datos:"sinteticos",habilitaProduccion:false}));
   const frase="Frase sintética de ensayo no productiva",cifrado=await destino.evaluate(p=>window.cc.exportar(p),frase);
   assert.equal(cifrado.includes(id),false);
   contextCifrado=await browser.newContext({serviceWorkers:"block"});const recuperado=await contextCifrado.newPage();await instalar(recuperado);
   await recuperado.evaluate(async({cifrado,frase})=>{window.preparado=await window.cc.abrir(cifrado,frase);await window.cc.recuperar(window.preparado,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");},{cifrado,frase});
   assert.equal(gets,4);assert.equal(cuerpos.length,posts);
   assert.equal(await recuperado.evaluate(k=>window.c.archivo(k).raizOriginal,clave),original);
   assert.deepEqual(await recuperado.evaluate(k=>window.c.recuperarArchivo(k),clave),recibo);assert.equal(gets,5);assert.equal(cuerpos.length,posts);
   console.log("FP_COPIA_CIERRES_CIFRADA_R430",JSON.stringify({fallo,WebCryptoReal:true,perfilAislado:true,literalIntacto:true,recuperarSinHTTP:true,consultaSoloGET:true,sinPOSTAdicional:true,datos:"sinteticos",habilitaProduccion:false}));
   console.log("FP_ARCHIVO_CIERRE_DOS_PESTANAS_R428",JSON.stringify({fallo,archivadoresConcurrentes:2,copiaLiteral:true,unGETParaArchivar:true,recargaConservaArchivo:true,nuevaIntencionConservada:true,archivoAnteriorSoloGET:true,sinPOSTAdicional:true,datos:"sinteticos",habilitaProduccion:false}));
   console.log("FP_WEB_LOCKS_CIERRE_DOS_PESTANAS_R427",JSON.stringify({fallo,locksReales:true,localStorageReal:true,pestanas:2,invocacionesPOST:llamadas[0]+llamadas[1],intentosHTTP:posts,mismaClave:true,recargaConserva:true,recuperacionSoloGET:true,sinLocksNoPOST:true,datos:"sinteticos",habilitaProduccion:false}));
  }finally{if(contextCifrado)await contextCifrado.close();if(contextDestino)await contextDestino.close();if(context)await context.close();if(browser)await browser.close();await new Promise(r=>server.close(r));}
 });
}
