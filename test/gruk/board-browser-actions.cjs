const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path=require("node:path");
const fs=require("node:fs");
const root=path.resolve(__dirname,"../../public");
(async()=>{
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage();
 await page.setContent(fs.readFileSync(path.join(root,"modulos/junta-directiva.html"),"utf8"));
 await page.evaluate(()=>{
 window.calls=[];window.session=null;
 window.confirm=()=>true;
 window.grukFetch=async(url,opts={})=>{
 calls.push({url,method:opts.method||"GET",body:opts.body});
 let data={ok:true};
 if(url==="/api/configuracion-inteligencia")data.configuracion={completo:true};
 else if(url==="/api/junta/viva")data.estado={};
 else if(url==="/api/cerebro/ultima-decision")data.decision={_id:"decision-test"};
 else if(url.endsWith("/abrir"))window.session={_id:"session-test",decisionId:"decision-test",estado:"ABIERTA",intervenciones:[]};
 else if(url.endsWith("/intervenciones"))session.intervenciones.push({_id:"question-test",tipo:"HUMANO",departamento:"FINANZAS",mensaje:JSON.parse(opts.body).mensaje});
 else if(url.endsWith("/responder"))session.intervenciones.push({_id:"answer-test",tipo:"EXPERTO_GRUK",departamento:"FINANZAS",mensaje:"Respuesta de prueba",respuestaAId:"question-test"});
 else if(url.endsWith("/cerrar"))session.estado="CERRADA";
 else if(url!=="/api/junta/decisiones/decision-test")throw Error("Unexpected endpoint "+url);
 data.sesion=window.session;
 return {ok:true,json:async()=>JSON.parse(JSON.stringify(data))};
 };
 });
 await page.addScriptTag({path:path.join(root,"js/junta-directiva.js")});
 await page.evaluate(async()=>{await inicializarJuntaDirectivaGRUK();await inicializarJuntaDirectivaGRUK()});
 await page.click("#juntaAbrirGRUK");
 await page.waitForFunction(()=>document.querySelector("#juntaEstadoGRUK").textContent.includes("ABIERTA"));
 await page.selectOption("#juntaDepartamentoGRUK","FINANZAS");
 await page.fill("#juntaMensajeGRUK","Pregunta de prueba");
 await page.click("#juntaEnviarGRUK");
 await page.waitForSelector("[data-junta-reintentar]");
 await page.click("[data-junta-reintentar]");
 await page.waitForFunction(()=>document.querySelector("#juntaIntervencionesGRUK").textContent.includes("Respuesta de prueba"));
 await page.click("#juntaCerrarGRUK");
 await page.waitForFunction(()=>document.querySelector("#juntaEstadoGRUK").textContent.includes("CERRADA"));
 const calls=await page.evaluate(()=>window.calls.filter(c=>c.method==="POST"));
 assert.equal(calls.length,4);
 assert.deepEqual(calls.map(c=>c.url),["/api/junta/decisiones/decision-test/abrir","/api/junta/sesiones/session-test/intervenciones","/api/junta/sesiones/session-test/intervenciones/question-test/responder","/api/junta/sesiones/session-test/cerrar"]);
 assert.equal(await page.locator("#juntaEnviarGRUK").isDisabled(),true);
 console.log("PASS: board open, question, retry, close; one request each");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
