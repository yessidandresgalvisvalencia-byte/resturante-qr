"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const fs=require("node:fs");
const http=require("node:http");
const path=require("node:path");
const empresa="507f1f77bcf86cd799439001",sede="507f1f77bcf86cd799439002";
const cuenta="507f1f77bcf86cd799439003",banco="507f1f77bcf86cd799439004";
const venta="507f1f77bcf86cd799439005",parte="507f1f77bcf86cd799439006",parte2="507f1f77bcf86cd799439007";
const root=path.resolve(__dirname,"../../public");
test("Caja mixta: controles de registro, reintento, asignación y devolución en Chromium",async()=>{
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,"http://localhost").pathname;
  if(p==="/js/gruk-api.js"){res.setHeader("Content-Type","application/javascript");return res.end("window.grukFetch=(...args)=>fetch(...args);");}
  if(["/caja.html","/caja.js","/style.css"].includes(p)){res.setHeader("Content-Type",p.endsWith(".js")?"application/javascript":p.endsWith(".css")?"text/css":"text/html");return res.end(fs.readFileSync(path.join(root,p.slice(1))));}
  res.writeHead(404);res.end();
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem("grukAuthToken","test-only"));
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
  const recibos=[],devoluciones=[];let asignaciones=0,registrado=false,asignado=false,devuelto=0,habilitado=true;
  const pago=()=>({id:venta,cliente:"Prueba",descripcion:"Venta mixta",fecha:"2026-12-06T12:00:00Z",total:100000,metodo:"mixto",estado:"pagada",tipoVenta:"manual",asignacion:asignado?"ASIGNADA":"SIN_ASIGNAR",totalDevuelto:devuelto,saldoPorDevolver:100000-devuelto,componentes:[{id:parte,metodo:"efectivo",monto:30000,cuentaId:asignado?cuenta:null,asignacion:asignado?"ASIGNADA":"SIN_ASIGNAR",totalDevuelto:devuelto,saldoPorDevolver:30000-devuelto},{id:parte2,metodo:"nequi",monto:70000,cuentaId:banco,asignacion:"ASIGNADA",totalDevuelto:0,saldoPorDevolver:70000}]});
  await page.route("**/api/**",async route=>{
   const req=route.request(),p=new URL(req.url()).pathname;
   const send=(data,status=200)=>route.fulfill({status,json:{ok:status<400,...data}});
   if(p.endsWith("/contexto"))return send({empresaId:empresa,sedeId:sede,pagosMixtosHabilitados:habilitado});
   if(p.endsWith("/tesoreria/cuentas"))return send({cuentas:[{_id:cuenta,sedeId:sede,nombre:"Caja",metodosPagoAsociados:["efectivo"]},{_id:banco,sedeId:sede,nombre:"Nequi",metodosPagoAsociados:["nequi"]}]});
   if(p.endsWith("/pagos"))return send({pagos:registrado?[pago()]:[]});
   if(p.endsWith("/pagos-mixtos")){recibos.push(req.postDataJSON());if(recibos.length===1)return send({error:"Fallo simulado"},503);registrado=true;return send({pago:pago()},201);}
   if(p.endsWith("/asignar")){asignaciones++;asignado=true;return send({componente:{id:parte,asignacion:"ASIGNADA"}});}
   if(p.endsWith("/devolver")){devoluciones.push(req.postDataJSON());if(devoluciones.length===1)return send({error:"Fallo simulado"},503);devuelto=10000;return send({pago:pago()});}
   return send({error:"Ruta inesperada"},404);
  });
  await page.goto("http://127.0.0.1:"+server.address().port+"/caja.html");
  await page.locator("#metodoPagoCaja option[value=mixto]").waitFor({state:"attached"});
  await page.selectOption("#metodoPagoCaja","mixto");
  await page.getByRole("button",{name:"Agregar método de pago"}).click();
  assert.equal(await page.locator("#filasMixtasCaja > div").count(),3);
  await page.getByRole("button",{name:"Quitar componente"}).last().click();
  assert.equal(await page.locator("#filasMixtasCaja > div").count(),2);
  await page.fill("#descripcionCaja","Venta mixta");
  await page.fill("#totalCaja","100000");
  await page.locator('[data-campo="metodo"]').nth(1).selectOption("nequi");
  await page.locator('[data-campo="monto"]').nth(0).fill("30000");
  await page.locator('[data-campo="monto"]').nth(1).fill("60000");
  await page.locator("#guardarCaja").click();
  assert.equal(recibos.length,0);
  await page.locator('[data-campo="monto"]').nth(1).fill("70000");
  await page.locator("#guardarCaja").click();
  await page.getByText("Reintenta el mismo pago.",{exact:false}).waitFor();
  await page.reload();
  await page.getByRole("button",{name:"Reintentar el mismo pago"}).click();
  await page.getByRole("button",{name:"Asignar componente"}).waitFor();
  assert.equal(recibos.length,2);assert.deepEqual(recibos[0],recibos[1]);
  await page.getByLabel("Cuenta del componente",{exact:true}).last().selectOption(cuenta);
  await page.getByRole("button",{name:"Asignar componente"}).click();
  await page.getByText("Componente asignado.",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Registrar devolución del componente"}).first().waitFor();
  await page.getByLabel("Importe de devolución del componente").first().fill("10000");
  await page.getByLabel("Motivo de devolución del componente").first().fill("Devolución de prueba");
  await page.getByRole("button",{name:"Registrar devolución del componente"}).first().click();
  await page.getByRole("button",{name:"Reintentar devolución del componente"}).waitFor();
  await page.reload();
  await page.getByRole("button",{name:"Reintentar devolución del componente"}).click();
  await page.getByText("Devolución confirmada.",{exact:true}).waitFor();
  assert.equal(asignaciones,1);assert.equal(devoluciones.length,2);assert.deepEqual(devoluciones[0],devoluciones[1]);
  habilitado=false;await page.reload();await page.locator("#historialCaja article").waitFor();
  assert.equal(await page.locator("#metodoPagoCaja option[value=mixto]").count(),0);
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
