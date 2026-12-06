"use strict";
// Real Chromium + real Express, JWT middleware and Socket.IO; isolated in-memory
// repositories for this browser contract. Mongo transactions are tested separately.
const assert=require("node:assert/strict");
const http=require("node:http"),path=require("node:path");
const express=require("express"),jwt=require("jsonwebtoken"),{Server}=require("socket.io");
const {chromium}=require("playwright");
const {entregarOperativas}=require("../../core/operaciones/auditoriaOperativaSocket.service");
const {mensajeOperativo}=require("../../core/operaciones/auditoriaOperativaMensaje.service");
const secret="isolated-browser-test-only-not-production-secret";
const empresaId="a".repeat(24),sedeId="b".repeat(24),usuarioId="c".repeat(24),otraSede="d".repeat(24);
const token=(sede,rol="ADMIN_SEDE")=>jwt.sign({sub:usuarioId,empresaId,sedeId:sede,rol,identityType:"USUARIO",tokenVersion:0},secret,{algorithm:"HS256",expiresIn:600});
const t=token(sedeId),other=token(otraSede),worker=token(sedeId,"EMPLEADO");
const revoked=new Set();
function auth(raw){try{const p=jwt.verify(raw,secret,{algorithms:["HS256"]});return revoked.has(raw)?null:p;}catch{return null;}}
const pending=[];
const row={_id:"e".repeat(24),empresaId,sedeId,clave:"1".repeat(64),control:"AO-C034",prioridad:"REVISION",tipo:"NUEVO",medicion:{registros:120,observados:18},estado:"PENDIENTE"};
const chain=rows=>({select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},lean:async()=>rows});
const Model={find:f=>chain(pending.filter(r=>r.empresaId===f.empresaId&&r.estado===f.estado)),updateOne:async(f,u)=>{const r=pending.find(x=>x._id===f._id&&x.empresaId===f.empresaId&&x.sedeId===f.sedeId&&x.clave===f.clave&&x.estado===f.estado);if(r){if(u.$currentDate?.ultimoIntento)r.ultimoIntento=new Date();else if(u.$set?.estado==="RECIBIDA")r.estado="RECIBIDA";else throw Error("UNEXPECTED_WRITE");}return {matchedCount:Number(!!r),modifiedCount:Number(!!r)};}};
const Usuario={find:f=>chain(f.sedeId===sedeId?[{_id:usuarioId,empresaId,sedeId,rol:"admin_sede",estado:"activo"}]:[])};
const protectedCall=fn=>fn({inTransaction:()=>true});
async function main(){
 const app=express(),server=http.createServer(app),io=new Server(server);
 io.use((s,next)=>{const p=auth(s.handshake.auth.token);if(!p)return next(Error("Unauthorized"));s.auth={...p,usuarioId:p.sub};next();});
 app.get("/api/cerebro/auditoria/operativa/alertas",(req,res)=>{const p=auth((req.headers.authorization||"").replace(/^Bearer /,""));if(!p||!["DUEÑO","ADMIN_SEDE"].includes(p.rol))return res.sendStatus(403);res.set("Cache-Control","no-store");res.json({ok:true,alertas:pending.filter(x=>x.empresaId===p.empresaId&&x.sedeId===p.sedeId).slice().reverse().map(x=>({...x,...mensajeOperativo(x)}))});});
 app.use(express.static(path.resolve(__dirname,"../../public")));
 app.get("/operativa-test",(_req,res)=>res.send('<!doctype html><meta charset="utf-8"><button id="grukAvisosCerebro" hidden></button><button id="gruk-logout">Salir</button><section id="grukAlertasOperativas" hidden></section><script src="/socket.io/socket.io.js"></script><script src="/js/gruk-api.js"></script><script>window.toasts=[];window.mostrarToast=(m)=>window.toasts.push(m);</script><script src="/js/mensajes.js"></script>'));
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const url="http://127.0.0.1:"+server.address().port+"/operativa-test";
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  async function pageFor(tok){const context=await browser.newContext();await context.addInitScript(v=>localStorage.setItem("grukAuthToken",v),tok);const p=await context.newPage();await p.goto(url);await p.evaluate(()=>window.inicializarAvisosOperativosGRUK());return p;}
  const owner=await pageFor(t),foreign=await pageFor(other),employee=await pageFor(worker);
  await owner.waitForFunction(()=>!document.querySelector("#grukAvisosCerebro").hidden);
  await foreign.waitForFunction(()=>!document.querySelector("#grukAvisosCerebro").hidden);
  assert.equal(await employee.locator("#grukAvisosCerebro").isHidden(),true);
  await owner.waitForFunction(()=>document.querySelector("#grukAvisosCerebro").textContent.includes("(0)"));
  // Wait until actual authenticated sockets have completed handshake.
  for(let i=0;i<100&&![...io.of("/").sockets.values()].some(s=>s.auth?.sedeId===sedeId&&s.auth.rol==="ADMIN_SEDE");i++)await new Promise(r=>setTimeout(r,25));
  pending.push({...row});
  const deliver=()=>entregarOperativas({io,empresaId,Model,Usuario,protegido:protectedCall,secret,validate:async()=>true});
  const first=await deliver();assert.equal(first.confirmadas,1);
  await owner.waitForFunction(()=>document.querySelector("#grukAlertasOperativas").textContent.includes("18 de 120"));
  assert.match(await owner.locator("#grukAlertasOperativas").innerText(),/Plan de solución/);
  assert.equal(await foreign.locator("#grukAlertasOperativas article").count(),0);
  assert.equal(await employee.locator("#grukAlertasOperativas article").count(),0);
  assert.equal(await owner.evaluate(()=>window.toasts.length),1);
  pending[0].estado="PENDIENTE";assert.equal((await deliver()).confirmadas,1);
  assert.equal(await owner.evaluate(()=>window.toasts.length),1);
  assert.equal(await owner.locator("#grukAlertasOperativas article").count(),1);
  await owner.reload();await owner.evaluate(()=>window.inicializarAvisosOperativosGRUK());
  await owner.waitForFunction(()=>document.querySelector("#grukAlertasOperativas").textContent.includes("18 de 120"));
  assert.equal(await owner.locator("#grukAlertasOperativas article").count(),1);
  await owner.locator("#gruk-logout").click();
  assert.equal(await owner.locator("#grukAlertasOperativas article").count(),0);
  assert.equal(await owner.locator("#grukAvisosCerebro").isHidden(),true);
  console.log("PASS operational Chromium: JWT handshake, automatic delivery, exact ack, plan, deduplication, tenant isolation, reload and logout");
 }finally{if(browser)await browser.close();await new Promise(resolve=>io.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
