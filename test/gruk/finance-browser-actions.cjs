const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"../../public");
(async()=>{
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage();
 await page.route("https://gruk-test.invalid/**",r=>r.fulfill({contentType:"text/html",body:fs.readFileSync(path.join(root,"modulos/finanzas.html"),"utf8")}));
 await page.goto("https://gruk-test.invalid/");
 await page.evaluate(()=>{window.getRestaurantId=()=>"audit";window.formatoCOP=v=>String(v);window.mostrarToast=()=>{};});
 await page.addScriptTag({path:path.join(root,"finanzas.js")});
 await page.evaluate(()=>{window.calcularFinanzasGRUK=async()=>({ingresosTotales:1000,costosMateriaPrima:300,gastosOperativosRegistrados:200,gastoNomina:100});document.querySelectorAll("[hidden]").forEach(e=>e.hidden=false);});
 async function click(action){const b=page.locator('button[onclick="'+action+'"]');await b.evaluate(e=>{for(let p=e;p;p=p.parentElement){p.hidden=false;p.style.display="block";}});await b.click();}
 await page.fill("#presupuestoVentas","1000");
 await page.fill("#presupuestoUtilidad","400");
 await click("guardarPresupuestoGRUK()");
 assert.equal(await page.evaluate(()=>localStorage.getItem("presupuestoVentas_audit")),"1000");
 assert.equal(await page.evaluate(()=>localStorage.getItem("presupuestoUtilidad_audit")),"400");
 await page.fill("#presupuestoVentasGerencial","2000");
 await page.fill("#presupuestoUtilidadGerencial","800");
 await click("guardarPresupuestoGerencial()");
 assert.equal(await page.evaluate(()=>localStorage.getItem("presupuestoVentas_audit")),"2000");
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("inteligenciaGRUK_audit")).metaUtilidadMensual),800);
 await page.evaluate(()=>{document.getElementById("simVentas").value="0";document.getElementById("simMateriaPrima").value="0";document.getElementById("simGastos").value="0";document.getElementById("simNomina").value="0";});
 await click("simularFinanzasGRUK()");
 await page.waitForFunction(()=>document.getElementById("resultadoSimuladorFinanciero").textContent.includes("40.00%"));
 console.log("PASS: two budget buttons and financial simulation");
 await page.evaluate(()=>{
 window.auditCalls=[];
 window.cargarTesoreriaGRUK=async()=>{};
 window.cargarObligacionesRecurrentesGRUK=async()=>{};
 window.grukFetch=async(url,opts)=>{
 const body=JSON.parse(opts.body);
 auditCalls.push({url,method:opts.method,body});
 return {ok:true,json:async()=>({ok:true,politica:body})};
 };
 const s=document.getElementById("politicaPagosCategorias");s.selectedIndex=1;
 });
 const order=()=>page.evaluate(()=>Array.from(document.getElementById("politicaPagosCategorias").options,o=>o.value));
 const original=await order();
 await click("moverCategoriaPoliticaGRUK(-1)");
 assert.deepEqual(await order(),[original[1],original[0],...original.slice(2)]);
 await click("moverCategoriaPoliticaGRUK(1)");
 assert.deepEqual(await order(),original);
 await page.evaluate(()=>document.getElementById("politicaPagosActiva").checked=true);
 await click("guardarPoliticaPagosGRUK()");
 await page.waitForFunction(()=>document.getElementById("estadoPoliticaPagosGRUK").textContent.includes("Política guardada"));
 assert.deepEqual(await page.evaluate(()=>auditCalls[0].body.precedencia_categorias),original);
 await page.evaluate(()=>{
 document.getElementById("tesoreriaNombreCuenta").value="Cuenta prueba";
 document.getElementById("tesoreriaSaldoInicial").value="1000";
 document.getElementById("tesoreriaSaldoInicialAt").value="2026-12-03T10:00";
 const s=document.getElementById("tesoreriaTipoCuenta");if(!s.value)s.selectedIndex=1;
 for(const id of ["tesoreriaCuentaOrigen","tesoreriaCuentaDestino"]){const el=document.getElementById(id);el.replaceChildren(new Option("A","a"),new Option("B","b"));el.value="a";}
 document.getElementById("tesoreriaTransferenciaMonto").value="100";
 });
 await click("crearCuentaTesoreriaGRUK()");
 await page.waitForFunction(()=>document.getElementById("estadoCuentaTesoreriaGRUK").textContent.includes("Cuenta creada"));
 await click("transferirTesoreriaGRUK()");
 await page.waitForFunction(()=>document.getElementById("estadoTransferenciaTesoreriaGRUK").textContent.includes("cuentas diferentes"));
 assert.equal(await page.evaluate(()=>auditCalls.length),2);
 await page.evaluate(()=>document.getElementById("tesoreriaCuentaDestino").value="b");
 await click("transferirTesoreriaGRUK()");
 await page.waitForFunction(()=>document.getElementById("estadoTransferenciaTesoreriaGRUK").textContent.includes("completada"));
 const calls=await page.evaluate(()=>auditCalls);
 assert.equal(calls[1].url,"/api/tesoreria/cuentas");
 assert.equal(calls[1].body.saldoInicial,1000);
 assert.equal(calls[2].url,"/api/tesoreria/transferencias");
 assert.equal(calls[2].body.monto,100);
 assert.equal(calls[2].body.cuentaDestinoId,"b");
 console.log("PASS: priority up/down, save policy, create account, transfer and invalid transfer rejection");
 await page.evaluate(()=>{
 window.cargarDistribucionDuenoGRUK=async()=>{};
 window.cargarHistorialRetirosDuenoGRUK=async()=>{};
 document.getElementById("distribucionDuenoActiva").checked=true;
 document.getElementById("distribucionDuenoPorcentaje").value="20";
 document.getElementById("distribucionDuenoReservaMinima").value="1000";
 document.getElementById("distribucionDuenoPeriodo").value="2026-11";
 document.getElementById("recurrenteNombre").value="Arriendo prueba";
 document.getElementById("recurrenteMonto").value="500";
 document.getElementById("recurrenteProximoVencimiento").value="2026-12-15";
 for(const id of ["recurrenteCategoria","recurrenteFrecuencia","recurrenteFuenteMonto"]){const s=document.getElementById(id);if(!s.value)s.selectedIndex=1;}
 });
 await click("guardarPoliticaDistribucionDuenoGRUK()");
 await page.waitForFunction(()=>document.getElementById("estadoPoliticaDistribucionDuenoGRUK").textContent.includes("guardada"));
 await click("cerrarPeriodoDistribucionDuenoGRUK()");
 await page.waitForFunction(()=>document.getElementById("resultadoDistribucionDuenoGRUK").textContent.includes("2026-11"));
 await click("crearObligacionRecurrenteGRUK()");
 await page.waitForFunction(()=>document.getElementById("estadoObligacionRecurrenteGRUK").textContent.includes("creada"));
 const last=await page.evaluate(()=>auditCalls.slice(-3));
 assert.equal(last[0].url,"/api/tesoreria/distribucion-dueno/politica");
 assert.equal(last[0].body.porcentaje_utilidad,20);
 assert.equal(last[1].url,"/api/tesoreria/distribucion-dueno/cierres");
 assert.equal(last[1].body.periodo,"2026-11");
 assert.equal(last[2].url,"/api/tesoreria/obligaciones-recurrentes");
 assert.equal(last[2].body.monto,500);
 console.log("PASS: owner distribution policy, monthly distribution close and recurring obligation");
 const nav=await browser.newPage();
 await nav.setContent('<main id="contenidoPrincipalGRUK"></main>');
 await nav.evaluate(html=>{window.io=()=>({on(){}});window.grukFetch=async()=>({ok:true,text:async()=>html});},fs.readFileSync(path.join(root,"modulos/finanzas.html"),"utf8"));
 const admin=fs.readFileSync(path.join(root,"admin.js"),"utf8");
 await nav.addScriptTag({content:admin.slice(0,admin.indexOf('document.addEventListener("DOMContentLoaded"'))});
 await nav.evaluate(async()=>{adminReadyGRUK=true;cargarCSSModuloGRUK=()=>{};cargarScriptModuloGRUK=async()=>{};inicializarModuloGRUK=async()=>{};await cargarModuloGRUK("finanzas");});
 for(const key of ["obligaciones","movimientos","proyecciones","configuracion","resumen"]){
 await nav.locator('[data-finance-tab="'+key+'"]').click();
 const state=await nav.evaluate(()=>({active:Array.from(document.querySelectorAll('[data-finance-tab][aria-pressed="true"]'),e=>e.dataset.financeTab),visible:Array.from(document.querySelectorAll("[data-finance-group]")).filter(e=>!e.hidden).map(e=>e.dataset.financeGroup)}));
 assert.deepEqual(state.active,[key]);
 assert.ok(state.visible.length>0);
 assert.ok(state.visible.every(v=>v===key));
 }
 await nav.close();
 console.log("PASS: all five finance navigation tabs");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
