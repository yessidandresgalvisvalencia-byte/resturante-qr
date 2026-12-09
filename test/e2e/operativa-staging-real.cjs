"use strict";
// Full application staging on a disposable, loopback-only replica set.
// No Render credentials, external services, or production data are used.
const assert=require("node:assert/strict");
const mongoose=require("mongoose"),jwt=require("jsonwebtoken"),{io}=require("socket.io-client");
const {spawn}=require("node:child_process"),{randomUUID,randomBytes}=require("node:crypto");
const net=require("node:net"),fs=require("node:fs");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
if(process.env.CI!=="true"||process.env.GRUK_OPERATIVA_STAGING_DISPOSABLE!=="1"||process.env.TEST_MONGO_URI!==URI||fs.existsSync(".env"))throw Error("STAGING_DISPOSABLE_REQUIRED");
const dbName="gruk_operativa_staging_"+randomUUID().replace(/-/g,""),secret=randomBytes(48).toString("hex");
const Empresa=require("../../models/Empresa"),Sede=require("../../models/sede"),Usuario=require("../../models/usuario"),Movimiento=require("../../models/MovimientoInventario"),Outbox=require("../../models/AuditoriaOperativaOutbox"),Seguimiento=require("../../models/AuditoriaOperativaSeguimiento"),Checkpoint=require("../../models/AuditoriaOperativaReconciliacion"),Historico=require("../../models/AuditoriaOperativaHistorico");
let child,client,logs=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=180000,phase="UNKNOWN"){const end=Date.now()+ms;while(Date.now()<end){const r=await fn();if(r)return r;await sleep(500);}throw Error("STAGING_TIMEOUT_"+phase);}
async function portLibre(){const s=net.createServer();await new Promise(r=>s.listen(0,"127.0.0.1",r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function arrancar(politica={}){
 const port=await portLibre(),base="http://127.0.0.1:"+port;
 logs=[];
 child=spawn(process.execPath,["app.js"],{env:{PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:"test",PORT:String(port),MONGO_URI:URI,MONGO_DB:dbName,JWT_SECRET:secret,GRUK_AUDITORIA_OPERATIVA_AUTO:"true",GRUK_AUDITORIA_OPERATIVA_API:"true",GRUK_AUDITORIA_FINANCIERA_AUTO:"false",...politica},stdio:["ignore","pipe","pipe"]});
 for(const stream of [child.stdout,child.stderr])stream.on("data",v=>{logs.push(String(v).slice(0,2000));if(logs.length>60)logs.shift();});
 await until(async()=>{if(child.exitCode!==null)throw Error("APP_EXIT_"+child.exitCode);try{const r=await fetch(base+"/ready");return r.ok&&(await r.json()).ready===true;}catch{return false;}},60000,"APPLICATION_READINESS");
 return base;
}
async function parar(){if(client){client.disconnect();client=null;}if(child&&child.exitCode===null){const c=child;const exited=new Promise(r=>c.once("exit",r));c.kill("SIGTERM");await Promise.race([exited,sleep(3000)]);if(c.exitCode===null&&c.signalCode===null){c.kill("SIGKILL");await exited;}}child=null;}
async function main(){
 await mongoose.connect(URI,{dbName,serverSelectionTimeoutMS:5000});
 assert.equal(mongoose.connection.name,dbName);
 await Promise.all([Empresa,Sede,Usuario,Movimiento,Outbox,Seguimiento,Checkpoint,Historico].map(m=>m.init()));
 const e=await Empresa.create({empresaId:"staging-"+randomUUID(),nombre:"Empresa sintética",correo:"staging@example.invalid",estado:"activa"});
 const s=await Sede.create({empresaId:e._id,nombreSede:"Sede sintética",codigoSede:randomUUID()}),s2=await Sede.create({empresaId:e._id,nombreSede:"Sede aislada",codigoSede:randomUUID()});
 const u=await Usuario.create({empresaId:e._id,sedeId:s._id,nombre:"Administrador sintético",usuario:randomUUID(),password:"fixture-not-a-real-password",rol:"admin_sede",estado:"activo"});
 const u2=await Usuario.create({empresaId:e._id,sedeId:s2._id,nombre:"Otro administrador",usuario:randomUUID(),password:"fixture-not-a-real-password",rol:"admin_sede",estado:"activo"});
 const firmar=(user,sede,rol="ADMIN_SEDE")=>jwt.sign({sub:String(user._id),empresaId:String(e._id),sedeId:String(sede._id),rol,identityType:"USUARIO",tokenVersion:0},secret,{algorithm:"HS256",expiresIn:1200});
 const token=firmar(u,s),otro=firmar(u2,s2),empleado=firmar(u,s,"EMPLEADO");
 const externa=await Empresa.create({empresaId:"staging-"+randomUUID(),nombre:"Empresa excluida",correo:"excluida@example.invalid",estado:"activa"});
 const sedeExterna=await Sede.create({empresaId:externa._id,nombreSede:"Sede excluida",codigoSede:randomUUID()});
 const userExterno=await Usuario.create({empresaId:externa._id,sedeId:sedeExterna._id,nombre:"Administrador excluido",usuario:randomUUID(),password:"fixture-not-a-real-password",rol:"admin_sede",estado:"activo"});
 const tokenExterno=jwt.sign({sub:String(userExterno._id),empresaId:String(externa._id),sedeId:String(sedeExterna._id),rol:"ADMIN_SEDE",identityType:"USUARIO",tokenVersion:0},secret,{algorithm:"HS256",expiresIn:1200});
 const piloto={NODE_ENV:"production",GRUK_OPERATIVA_RELEASE:"true",GRUK_OPERATIVA_EMPRESAS:String(e._id),GRUK_OPERATIVE_EVENTS_ENABLED:"true"};
 const scope={empresaId:e._id,sedeId:s._id};
 let base=await arrancar(piloto);
 const inbox=(tok)=>fetch(base+"/api/cerebro/auditoria/operativa/alertas",{headers:{Authorization:"Bearer "+tok}});
 assert.equal((await inbox(token)).status,200);
 assert.equal((await inbox(tokenExterno)).status,404);
 assert.equal((await inbox(empleado)).status,403);
 assert.equal((await fetch(base+"/api/cerebro/auditoria/operativa/alertas")).status,401);
 let recibido=null;
 client=io(base,{auth:{token},forceNew:true,reconnection:false});
 client.on("gruk:auditoria:operativa:alerta",(a,ack)=>{if(a.control==="AO-C034")recibido=a;ack({recibida:true,clave:a.clave});});
 await until(()=>client.connected,15000,"SOCKET_CONNECTION");
 await Movimiento.create({...scope,tipo:"salida",motivo:"desperdicio",cantidad:2,stockAnterior:5,stockNuevo:3,costoUnitario:1000,fecha:new Date()});
 await Movimiento.create({empresaId:externa._id,sedeId:sedeExterna._id,tipo:"salida",motivo:"desperdicio",cantidad:2,stockAnterior:5,stockNuevo:3,costoUnitario:1000,fecha:new Date()});
 // No invocation of the audit service from the test. Real cron/change streams drive it.
 await until(async()=>Outbox.exists({...scope,control:"AO-C034"}),180000,"ALERT_CREATION");
 const historial=await inbox(token);assert.equal(historial.status,200);
 const alerta=(await historial.json()).alertas.find(a=>a.control==="AO-C034");
 assert.ok(alerta);assert.match(alerta.mensaje,/1 de 1/);assert.match(alerta.recomendacion,/Plan de solución/);
 assert.equal((await (await inbox(otro)).json()).alertas.length,0);
 await until(()=>recibido,330000,"SOCKET_DELIVERY");assert.equal(recibido.clave,alerta.clave);
 await until(()=>Outbox.exists({...scope,clave:alerta.clave,estado:"RECIBIDA"}),20000,"RECEIPT_PERSISTENCE");
 await parar();base=await arrancar(piloto);
 const despues=(await (await inbox(token)).json()).alertas.filter(a=>a.clave===alerta.clave);
 assert.equal(despues.length,1);assert.equal(despues[0].estado,"RECIBIDA");
 // Sustain 120 requests/minute from one IP, below the actual 180/minute
 // security budget. Then deliberately exceed the budget and require 429.
 const latencias=[];let exitos=0;
 const inicioCarga=Date.now();
 for(let lote=0;lote<30;lote++){
  const inicioLote=Date.now();
  await Promise.all(Array.from({length:4},async(_,i)=>{
   const inicio=performance.now(),tok=i<2?token:i===2?otro:empleado;
   const res=await fetch(base+"/api/cerebro/auditoria/operativa/alertas",{headers:{Authorization:"Bearer "+tok},signal:AbortSignal.timeout(5000)});
   assert.equal(res.status,i===3?403:200);
   if(i<3){
    const body=await res.json();assert.equal(body.ok,true);
    if(i<2){const match=body.alertas.filter(a=>a.clave===alerta.clave);assert.equal(match.length,1);assert.equal(match[0].estado,"RECIBIDA");}
    else assert.equal(body.alertas.length,0);
   }else await res.text();
   latencias.push(performance.now()-inicio);exitos++;
  }));
  const restante=2000-(Date.now()-inicioLote);if(restante>0)await sleep(restante);
 }
 latencias.sort((a,b)=>a-b);
 const percentile=p=>latencias[Math.ceil(latencias.length*p)-1];
 const carga={solicitudes:exitos,duracionMs:Date.now()-inicioCarga,p50Ms:Math.round(percentile(.5)),p95Ms:Math.round(percentile(.95)),p99Ms:Math.round(percentile(.99)),maxMs:Math.round(latencias.at(-1))};
 assert.equal(exitos,120);assert.ok(carga.p95Ms<=2000,"STAGING_LOAD_P95_BUDGET");
 assert.equal(await Outbox.countDocuments({...scope,clave:alerta.clave}),1);
 console.log("PASS operational sustained load "+JSON.stringify(carga));
 // Use the real limiter: no spoofed proxy IPs or configuration overrides.
 let limitados=0,retry=0,aceptados=0;
 for(let lote=0;lote<22;lote++){
  await Promise.all(Array.from({length:10},async()=>{
   const res=await inbox(token);
   if(res.status===429){limitados++;const n=Number(res.headers.get("retry-after"));assert.ok(Number.isInteger(n)&&n>=1&&n<=60);retry=Math.max(retry,n);await res.text();}
   else{assert.equal(res.status,200);aceptados++;const data=await res.json();assert.equal(data.alertas.filter(a=>a.clave===alerta.clave).length,1);}
  }));
 }
 assert.ok(limitados>0,"RATE_LIMIT_NOT_ENFORCED");
 console.log("PASS operational overload protection "+JSON.stringify({aceptados,limitados,retryAfter:retry}));
 await sleep((retry+1)*1000);
 assert.equal((await inbox(token)).status,200);
 assert.equal(await Outbox.countDocuments({empresaId:externa._id}),0);
 assert.equal(await Seguimiento.countDocuments({empresaId:externa._id}),0);
 assert.equal(await Checkpoint.countDocuments({empresaId:externa._id}),0);
 await parar();base=await arrancar({...piloto,GRUK_OPERATIVA_EMERGENCIA:"true"});
 assert.equal((await inbox(token)).status,404);
 assert.equal((await inbox(tokenExterno)).status,404);
 assert.equal((await fetch(base+"/ready")).status,200);
 assert.equal(await Outbox.countDocuments({...scope,clave:alerta.clave}),1);
 await parar();base=await arrancar({...piloto,GRUK_OPERATIVA_RELEASE:"false"});
 assert.equal((await inbox(token)).status,404);
 await parar();base=await arrancar(piloto);
 assert.equal((await inbox(token)).status,200);
 console.log("PASS production-mode pilot scope, emergency stop, release disabled, readiness and retained alert history on isolated MongoDB");
 await Usuario.updateOne({_id:u._id},{$inc:{tokenVersion:1}});
 assert.equal((await inbox(token)).status,401);
 console.log("PASS isolated staging: actual app.js, real Mongo replica set, automatic audit scheduler, authenticated HTTP and Socket.IO, receipt, restart and session revocation");
}
main().catch(e=>{console.error(e.message);console.error(logs.join("").replaceAll(secret,"[redacted]"));process.exitCode=1;}).finally(async()=>{await parar();try{if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();}finally{await mongoose.disconnect();}});
