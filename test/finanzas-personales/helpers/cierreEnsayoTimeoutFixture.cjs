"use strict";
const test=require("node:test"),http=require("node:http");
const {crearCierreEnsayo,cerrarServidor}=require("./cierreEnsayoBrowser");
test("timeout deliberado conserva fallo y cierra recursos reales",{timeout:100},async t=>{
 const cierre=crearCierreEnsayo(t.signal,{plazoMs:400});
 t.signal.addEventListener("abort",()=>{void cierre.cerrar().then(()=>console.log("CI_CIERRE_TIMEOUT_CONFIRMADO"),()=>console.error("CI_CIERRE_TIMEOUT_FALLIDO"));},{once:true});
 const server=await cierre.adquirir("http",()=>new Promise(resolve=>{const s=http.createServer(()=>{});s.listen(0,"127.0.0.1",()=>resolve(s));}),cerrarServidor);
 await cierre.adquirir("cliente",()=>new Promise((resolve,reject)=>{const r=http.get("http://127.0.0.1:"+server.address().port);r.on("error",()=>{});r.on("socket",s=>{s.once("error",reject);s.once("connect",()=>resolve(r));});}),r=>r.destroy());
 console.log("CI_HTTP_ACTIVO");
 await new Promise(()=>{});// La señal debe cerrar recursos aunque este callback no llegue a finally.
});
