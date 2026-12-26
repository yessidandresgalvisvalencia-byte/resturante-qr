"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),{crearControlRutas,observarBrowser}=require('../helpers/rutasObservadasBrowserPersonal');
if(process.env.NODE_ENV!=='test'||process.env.FP_BROWSER_TRANSPORTE_PRUEBA!=='SOLO_LOOPBACK_SINTETICO')throw Error('Ensayo transporte requiere opt-in sintético');
const {chromium}=require(process.env.FP_PLAYWRIGHT_MODULE||'playwright');
test('Chromium: transporte observado sin reenvíos ni éxito fabricado',{timeout:20000},async t=>{
 const browser=observarBrowser(await chromium.launch({headless:true,...(process.env.FP_BROWSER_EXECUTABLE?{executablePath:process.env.FP_BROWSER_EXECUTABLE}:{})}));
 try{for(const modo of ['NORMAL','ANTES_EFECTO','DESPUES_EFECTO'])await t.test(modo,async()=>{
  let posts=0,efectos=0n;const server=http.createServer((req,res)=>{
   if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Transporte sintético</title>');return;}
   if(req.url==='/operacion'&&req.method==='POST'){posts++;req.resume();req.on('end',()=>{if(modo==='ANTES_EFECTO'){req.socket.destroy();return;}efectos++;if(modo==='DESPUES_EFECTO'){req.socket.destroy();return;}res.setHeader('Content-Type','application/json');res.end('{"ok":true}');});return;}
   res.writeHead(404);res.end();
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port,control=crearControlRutas();let context,fallo;
  try{
   const ejecutar=()=>control.ejecutar(async()=>{
    context=await browser.newContext({serviceWorkers:'block'});const page=await context.newPage();
    await context.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(req.method()==='POST'){const response=await route.fetch();assert.equal(response.status(),200);return route.fulfill({response});}return route.continue();});
    try{await page.goto(origin+'/');const resultado=await page.evaluate(async()=>{try{const r=await fetch('/operacion',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"solicitud":"sintetica"}'});return{ok:r.ok};}catch{return{incierto:true};}});assert.deepEqual(resultado,modo==='NORMAL'?{ok:true}:{incierto:true});}finally{await context.close();}
   });
   if(modo==='NORMAL'){await ejecutar();assert.equal(control.exigirSinFallos(),true);}else{await assert.rejects(ejecutar(),e=>{fallo=e;return /ECONNRESET|socket hang up/i.test(e.message);});assert.throws(control.exigirSinFallos);}
   assert.equal(posts,1,'Nunca reintentar POST para ocultar reset');assert.equal(efectos,modo==='ANTES_EFECTO'?0n:1n);
   console.log('FP_TRANSPORTE_CONTROLADO',JSON.stringify({modo,POST:posts,efectosSinteticos:String(efectos),errorObservado:!!fallo,reintento:false,red:'loopback',datos:'sinteticos',certificaCausaIncidenteR360:false,autorizaProduccion:false}));
  }finally{await context?.close();await new Promise((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeAllConnections();});}
 });}finally{await browser.close();}
});
