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
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
