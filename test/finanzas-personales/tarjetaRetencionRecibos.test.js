"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),Base=require("../../modules/finanzas-personales/services/operacionTarjetaRecuperablePersonal.service"),Ciclo=require("../../modules/finanzas-personales/services/cicloTarjetaPersonal.service"),R=require("../../modules/finanzas-personales/models/reciboOperacionTarjetaPersonal.model"),{entorno,body,u,fecha}=require("./helpers/tarjetaPersistenciaFake"),{entornoCiclo}=require("./helpers/cicloTarjetaFake");
const original="tarjeta_retencion_12345678",key="ciclo_tarjeta_retencion_12345678",sol=()=>({...body(),confirmacion:true,fecha:fecha.toISOString()}),ttl=valor=>({name:"caducidad_adicional_no_permitida",key:{fecha:1},expireAfterSeconds:valor}),indices=()=>R.schema.indexes().map(([key,o])=>({key,...o}));
async function catalogo(leer,fn){const previo=R.collection.indexes;R.collection.indexes=leer;try{await fn();}finally{R.collection.indexes=previo;}}
const rechazo=e=>e.statusCode===503&&/retención/.test(e.message);
test("TTL adicional bloquea alta y lecturas incluso con ambos únicos correctos, sin abrir sesión",async()=>{
 for(const valor of [0,3600,2147483647,null,"3600"])await entorno(async f=>{
  const antes=f.state();await catalogo(async()=>[...indices(),ttl(valor)],async()=>{
   for(const hacer of [()=>Base.crear(u,original,"PAGO",sol()),()=>Base.consultar(u,original,"PAGO"),()=>Base.listar(u),()=>Base.previsualizarAnulacion(u,original,"PAGO")])await assert.rejects(hacer(),rechazo);
  });assert.equal(f.opens(),0);assert.deepEqual(f.calls,[]);assert.deepEqual(f.state(),antes);
 });
});
test("índice adicional ordinario no bloquea compra/pago ni duplica replay; TTL posterior sí los bloquea",async()=>{
 for(const tipo of ["COMPRA","PAGO"])await entorno(async f=>{
  const adicional={name:"fecha_consulta",key:{fecha:1}};
  await catalogo(async()=>[...indices(),adicional],async()=>{
   const r=await Base.crear(u,original,tipo,sol());assert.equal(r.duplicado,false);
   assert.deepEqual(await Base.consultar(u,original,tipo),r.recibo);
   assert.equal((await Base.crear(u,original,tipo,sol())).duplicado,true);
  });
  const antes=f.state(),abiertas=f.opens(),llamadas=f.calls.length;
  await catalogo(async()=>[...indices(),ttl(3600)],async()=>{
   await assert.rejects(Base.crear(u,original,tipo,sol()),rechazo);
   await assert.rejects(Base.consultar(u,original,tipo),rechazo);
   await assert.rejects(Base.listar(u),rechazo);
  });assert.deepEqual(f.state(),antes);assert.equal(f.opens(),abiertas);assert.equal(f.calls.length,llamadas);
  // Simula catálogo seguro posteriormente observado, sin ejecutar DDL ni reparación.
  assert.deepEqual(await Base.consultar(u,original,tipo),Base.resumen(f.recibos()[0]));
  assert.deepEqual(f.state(),antes);
 });
});
test("catálogo inválido o lectura fallida rechazan antes de fuentes con error seguro",async()=>entorno(async f=>{
 for(const xs of [null,{},[...indices(),null],[...indices(),17],[]])await catalogo(async()=>xs,async()=>{await assert.rejects(Base.listar(u),e=>e.statusCode===503);});
 await catalogo(async()=>{throw Error("mongodb://USUARIO:SECRETO");},async()=>{await assert.rejects(Base.consultar(u,original,"PAGO"),e=>e.statusCode===503&&!/mongodb|SECRETO/.test(e.message));});
 assert.equal(f.opens(),0);assert.deepEqual(f.calls,[]);
}));
test("estado, historial, aplicación y replay de ciclo heredan rechazo sin cambiar cadena, caja ni recibos",async()=>{
 for(const tipo of ["COMPRA","PAGO"])await entornoCiclo(async f=>{
  await Base.crear(u,original,tipo,sol());const estado=await Ciclo.estado(u,original,tipo),s={confirmacion:true,motivo:"Revisión explícita del registro",versionContexto:estado.versionContexto},d={usuarioId:u,originalSolicitudId:original,tipoOperacion:tipo,tipo:"ANULACION",solicitudId:key,solicitud:s};
  const aplicado=await Ciclo.aplicar(d),antes=f.foto(),abiertas=f.opens(),llamadas=f.calls.length;
  await catalogo(async()=>[...indices(),ttl(3600)],async()=>{
   for(const hacer of [()=>Ciclo.estado(u,original,tipo),()=>Ciclo.listar(u,original,tipo),()=>Ciclo.consultar(u,original,tipo,key),()=>Ciclo.aplicar(d),()=>Ciclo.aplicar({...d,solicitudId:key+"_otro"})])await assert.rejects(hacer(),rechazo);
  });assert.deepEqual(f.foto(),antes);assert.equal(f.opens(),abiertas);assert.equal(f.calls.length,llamadas);
  assert.deepEqual(await Ciclo.consultar(u,original,tipo,key),aplicado.recibo);assert.deepEqual(f.foto(),antes);
 });
});
test("rutas HTTP de tarjetas devuelven 503 sin recibo, cifras ni decisión parcial",async()=>entorno(async f=>{
 const router=require("../../modules/finanzas-personales/routes"),paths=[
  ["/tarjetas/pagos","post"],["/tarjetas/recibos","get"],["/tarjetas/pagos/confirmacion/:solicitudId","get"],["/tarjetas/pagos/previsualizar-anulacion/:solicitudId","get"],["/tarjetas/pagos/ciclo/:originalSolicitudId","get"],["/tarjetas/pagos/ciclo/:originalSolicitudId/historial","get"],["/tarjetas/pagos/ciclo/:originalSolicitudId/confirmacion/:solicitudId","get"]];
 await catalogo(async()=>[...indices(),ttl(3600)],async()=>{for(const [path,method]of paths){
  const h=router.stack.find(x=>x.route?.path===path&&x.route.methods[method]).route.stack.at(-1).handle,r={code:200,status(n){this.code=n;return this;},json(v){this.body=v;return this;}};
  await h({personalAuth:{userId:u},params:{solicitudId:path.includes("/ciclo/")?key:original,originalSolicitudId:original},query:{},body:sol(),get:()=>original},r);
  assert.equal(r.code,503,path);assert.deepEqual(Object.keys(r.body).sort(),["error","ok"]);assert.equal(r.body.ok,false);assert.match(r.body.error,/retención/);
 }});assert.equal(f.opens(),0);assert.deepEqual(f.calls,[]);
}));
