"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path"),{spawn}=require("node:child_process");
const {crearCierreEnsayo,cerrarSocket,cerrarServidor}=require("./helpers/cierreEnsayoBrowser");
test("cierre de ensayo es concurrente, idempotente y no cambia señal normal",async()=>{
 const abort=new AbortController(),g=crearCierreEnsayo(abort.signal,{plazoMs:100});let liberar,veces=0;const listo=new Promise(r=>liberar=r);
 await g.adquirir("a",()=>({}),()=>{veces++;liberar();});await g.adquirir("b",()=>({}),async()=>{await listo;veces++;});
 await assert.rejects(g.adquirir("no-creado",()=>Promise.reject(Error("ABRIR_FALLIDO")),()=>{throw Error("NO_RECURSO");}),/ABRIR_FALLIDO/);
 const uno=g.cerrar(),dos=g.cerrar();assert.equal(uno,dos);await uno;assert.equal(veces,2);assert.equal(abort.signal.aborted,false);await assert.rejects(g.adquirir("tardio",()=>{throw Error("NO_ABRIR");},()=>{}),/no abrir/);
});
test("un cierre rechazado o sin respuesta no impide cerrar otros recursos ni oculta fallo",async()=>{
 for(const modo of ["rechazo","colgado"]){const g=crearCierreEnsayo(new AbortController().signal,{plazoMs:30});let cerrado=false;
  await g.adquirir("sano",()=>1,()=>{cerrado=true;});await g.adquirir("fallido",()=>1,()=>modo==="rechazo"?Promise.reject(Error("DETALLE_PRIVADO")):new Promise(()=>{}));
  await assert.rejects(g.cerrar(),e=>e instanceof AggregateError&&e.errors.length===1&&!JSON.stringify(e.errors).includes("DETALLE_PRIVADO"));assert.equal(cerrado,true);
 }
});
test("abortado no abre y recurso adquirido tarde se cierra antes de rechazar",async()=>{
 const a=new AbortController();a.abort();const g=crearCierreEnsayo(a.signal,{plazoMs:100});let abrio=false;await assert.rejects(g.adquirir("prohibido",()=>{abrio=true;},()=>{}),/no abrir/);assert.equal(abrio,false);
 const b=new AbortController(),h=crearCierreEnsayo(b.signal,{plazoMs:100});let entregar,cerrado=0;const abriendo=h.adquirir("tardio",()=>new Promise(r=>entregar=r),()=>{cerrado++;});b.abort();entregar({});await assert.rejects(abriendo,/tardío cerrado/);assert.equal(cerrado,1);await h.cerrar();
});
test("timeout real de node:test sale con error sin dejar servidor HTTP esperando",async()=>{
 const inicio=performance.now();const resultado=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,["--test","--test-reporter=tap",path.join(__dirname,"helpers/cierreEnsayoTimeoutFixture.cjs")],{stdio:["ignore","pipe","pipe"],env:Object.fromEntries(Object.entries(process.env).filter(([k])=>k!=="NODE_TEST_CONTEXT"))});let salida="",vigilante=false;
  const timer=setTimeout(()=>{vigilante=true;child.kill("SIGKILL");},5000);child.stdout.on("data",b=>salida+=b);child.stderr.on("data",b=>salida+=b);child.on("error",e=>{clearTimeout(timer);reject(e);});child.on("close",(code,signal)=>{clearTimeout(timer);resolve({code,signal,salida,vigilante});});
 });
 assert.equal(resultado.vigilante,false,resultado.salida);assert.equal(resultado.signal,null);assert.equal(resultado.code,1);assert.match(resultado.salida,/CI_HTTP_ACTIVO/);assert.match(resultado.salida,/test timed out after 100ms/);assert.match(resultado.salida,/CI_CIERRE_TIMEOUT_CONFIRMADO/);assert.doesNotMatch(resultado.salida,/CI_CIERRE_TIMEOUT_FALLIDO/);assert.ok(performance.now()-inicio<5000);
});

test("adaptadores cierran conexiones y distinguen ya cerrado de un fallo real",async()=>{
 for(const code of [null,"ERR_SERVER_NOT_RUNNING","OTRO_ERROR"]){let desconecto=false,activas=0,ociosas=0;const error=code?Object.assign(Error("DETALLE"),{code}):null;
  const io={disconnectSockets(force){assert.equal(force,true);desconecto=true;},close(cb){assert.equal(desconecto,true);cb(error);}};
  const server={close(cb){cb(error);},closeAllConnections(){activas++;},closeIdleConnections(){ociosas++;}};
  if(code==="OTRO_ERROR"){await assert.rejects(cerrarSocket(io),e=>e.code===code);await assert.rejects(cerrarServidor(server),e=>e.code===code);}else{await cerrarSocket(io);await cerrarServidor(server);}
  assert.equal(activas,1);assert.equal(ociosas,1);
 }
});
