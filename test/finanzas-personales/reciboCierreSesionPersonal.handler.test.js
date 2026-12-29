"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),express=require("express"),{crear}=require("../../modules/finanzas-personales/services/reciboCierreSesionPersonal.handler");
const u="a".repeat(24),id="cs_00000000-0000-4000-8000-000000000001",clave="cierre_original001",ruta="/conversaciones/sesiones/"+id+"/cierres/recibos/"+clave;
async function entorno(fn,consulta,autenticado=true,limite){
 const app=express();app.use(express.json());
 // Identidad sintética confiable sólo en fixture. No simula verificación JWT real.
 app.use((req,res,next)=>{if(autenticado)req.personalAuth={userId:u,verificado:true};next();});
 app.get("/conversaciones/sesiones/:sesionId/cierres/recibos/:clave",...(limite?[limite]:[]),crear({consulta}));
 const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
 try{await fn("http://127.0.0.1:"+server.address().port);}finally{await new Promise(r=>server.close(r));}
}
test("GET pasa sólo identidad confiable y recibo; POST no disponible",()=>entorno(async base=>{
 const r=await fetch(base+ruta,{headers:{"X-Usuario-Id":"b".repeat(24)}});assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);assert.equal((await r.json()).recibo.cierreId,"confirmado");
 assert.equal((await fetch(base+ruta,{method:"POST"})).status,404);
},async(a,s,k)=>{assert.deepEqual(a,{userId:u,verificado:true});assert.ok(Object.isFrozen(a));assert.equal(s,id);assert.equal(k,clave);return{cierreId:"confirmado"};}));
test("sin autenticación no consulta aunque haya headers de dueño",()=>entorno(async base=>{const r=await fetch(base+ruta,{headers:{"X-Usuario-Id":u}});assert.equal(r.status,401);assert.match(r.headers.get("cache-control"),/no-store/);},()=>assert.fail("No consultar"),false));
test("query extra, clave o sesión inválida rechazan antes de servicio",()=>entorno(async base=>{for(const p of [ruta+"?usuarioId="+u,ruta.replace(clave,"invalida"),ruta.replace(id,"otra")])assert.equal((await fetch(base+p)).status,400);},()=>assert.fail("No consultar")));
test("404 y errores internos no autorizan reenvío ni revelan detalles",async()=>{for(const codigo of [404,503,500,undefined])await entorno(async base=>{const r=await fetch(base+ruta);assert.equal(r.status,codigo===404?404:503);const b=await r.json();assert.equal(b.estado,"NO_VERIFICADO");assert.ok(!JSON.stringify(b).includes("secreto"));assert.match(r.headers.get("cache-control"),/no-store/);},async()=>{throw Object.assign(Error("secreto"),{statusCode:codigo});});});
test("montaje real coloca recibo después de auth y política de no-cache antes de auth",()=>{const fs=require("node:fs"),s=fs.readFileSync(require("node:path").join(__dirname,"../../modules/finanzas-personales/routes.js"),"utf8");assert.ok(s.indexOf('router.use("/conversaciones/sesiones"')<s.indexOf("router.use(auth,entitlement)"));assert.ok(s.indexOf('router.get("/conversaciones/sesiones/:sesionId')>s.indexOf("router.use(auth,entitlement)"));});

test("GET con cuerpo JSON se rechaza antes de consultar usando transporte HTTP nativo",()=>entorno(async base=>{
 const http=require("node:http"),datos=JSON.stringify({usuarioId:u});
 const r=await new Promise((resolve,reject)=>{const req=http.request(base+ruta,{method:"GET",headers:{"Content-Type":"application/json","Content-Length":Buffer.byteLength(datos)}},res=>{res.resume();res.on("end",()=>resolve({status:res.statusCode,cache:res.headers["cache-control"]}));});req.on("error",reject);req.end(datos);});
 assert.equal(r.status,400);assert.match(r.cache,/no-store/);
},()=>assert.fail("No consultar")));

test("Redis no disponible devuelve503 sin consultar recibo",()=>entorno(async base=>{const r=await fetch(base+ruta);assert.equal(r.status,503);},()=>assert.fail("No consultar"),true,require("../../modules/finanzas-personales/security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81({modo:"redis"})));
test("cuota distribuida agotada devuelve429 sin nueva lectura",async()=>{
 let cuenta=0,consultas=0;
 const limite=require("../../modules/finanzas-personales/security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81({modo:"redis",clienteRedis:{isReady:true,eval:async()=>[++cuenta,30]}});
 await entorno(async base=>{for(let i=0;i<20;i++)assert.equal((await fetch(base+ruta)).status,200);const r=await fetch(base+ruta);assert.equal(r.status,429);assert.equal(r.headers.get("retry-after"),"30");assert.equal(consultas,20);},async()=>{consultas++;return{};},true,limite);
});
test("ruta real incluye limitador antes de handler de recibo",()=>{const s=require("node:fs").readFileSync(require("node:path").join(__dirname,"../../modules/finanzas-personales/routes.js"),"utf8"),linea=s.split("\n").find(l=>l.startsWith('router.get("/conversaciones/sesiones/:sesionId'));assert.match(linea,/crearLimiteSeleccionadoV81\(\)/);assert.ok(linea.indexOf("crearLimiteSeleccionadoV81")<linea.indexOf("reciboCierreSesionPersonal.handler"));});
