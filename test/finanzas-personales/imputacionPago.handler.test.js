"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{crearHandler}=require("../../modules/finanzas-personales/services/imputacionPagoPersonal.handler");
function res(){return{statusCode:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(c){this.statusCode=c;return this;},json(b){this.body=b;return this;}};}
test("handler usa propietario autenticado, clave y respuesta sin caché",async()=>{let llamada;const req={personalAuth:{userId:"propietario"},params:{id:"a".repeat(24)},body:{usuarioId:"ajeno"},get:k=>k==="Idempotency-Key"?"clave":undefined},r=res();await crearHandler("APLICAR",{servicio:{aplicar:async(...args)=>{llamada=args;return{deltaCajaMinor:0};}}})(req,r);assert.deepEqual(llamada.slice(0,4),["propietario",req.params.id,req.body,"clave"]);assert.equal(typeof llamada[4].capturarContexto,"function");assert.equal(llamada[4].cerrarRechazo,undefined);assert.match(r.headers["Cache-Control"],/no-store/);assert.equal(r.body.resultado.deltaCajaMinor,0);});
test("handler bloquea sin JWT o id válido y no filtra fallos internos",async()=>{let n=0;const servicio={consultar:async()=>{n++;throw Error("clave privada");}};for(const [req,status] of [[{params:{id:"a".repeat(24)}},401],[{personalAuth:{userId:"u"},params:{id:"incorrecto"}},400],[{personalAuth:{userId:"u"},params:{id:"a".repeat(24)}},500]]){const r=res();await crearHandler("CONSULTAR",{servicio})(req,r);assert.equal(r.statusCode,status);assert.doesNotMatch(r.body.error,/clave privada/);}assert.equal(n,1);});

test("rutas de imputación mantienen autenticación previa y límite seleccionado de escritura",()=>{const src=require("node:fs").readFileSync(require.resolve("../../modules/finanzas-personales/routes"),"utf8"),ruta=src.indexOf('router.get("/prestamos/:id/imputaciones"');assert.ok(ruta>src.indexOf("router.use(auth,entitlement)"));assert.ok(src.includes('router.post("/prestamos/:id/imputaciones",limiteCalendarioIngreso,require("./services/imputacionPagoPersonal.handler").crearHandler("APLICAR"))'));});

test("modo inválido no selecciona escritura y las lecturas conservan su servicio",async()=>{
 let escrituras=0,consultas=0,recibos=0;const servicio={aplicar:async()=>{escrituras++;},consultar:async()=>{consultas++;return{};},consultarRecibo:async()=>{recibos++;return{};}};
 for(const modo of [undefined,null,"","aplicar","RESTAURAR",true,{},["APLICAR"]])assert.throws(()=>crearHandler(modo,{servicio}),TypeError);
 for(const modo of ["CONSULTAR","RECIBO"]){const r=res();await crearHandler(modo,{servicio})({personalAuth:{userId:"u"},params:{id:"a".repeat(24),clave:"recibo"},get(){throw Error("Una lectura no solicita cabecera de cierre");}},r);assert.equal(r.statusCode,200);}
 assert.equal(escrituras,0);assert.equal(consultas,1);assert.equal(recibos,1);
});
test("cierre de imputación sólo admite cabecera explícita1 o ausencia",async()=>{
 for(const valor of [undefined,"1","0","true","",1,["1"]]){let args;const r=res();await crearHandler("APLICAR",{servicio:{aplicar:async(...a)=>{args=a;return{};}}})({personalAuth:{userId:"u"},params:{id:"a".repeat(24)},body:{},get:k=>k==="Idempotency-Key"?"clave":valor},r);
 const valido=valor===undefined||valor==="1";assert.equal(r.statusCode,valido?200:422);if(valido)assert.equal(args[4].cerrarRechazo,valor==="1"?true:undefined);else assert.equal(args,undefined);
 }
});
