"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {crearBloqueo}=require("../../modules/finanzas-personales/services/bloqueoSesionPersonal.service");
const {crearCoordinador}=require("../../modules/finanzas-personales/services/coordinacionSesionPersonal.service");
const usuarioId="a".repeat(24),sesionId="cs_00000000-0000-4000-8000-000000000001";
function fixture(inicial=null){
 const llamadas=[],s={inTransaction:()=>true};
 let documento=inicial===null?null:{...inicial};
 const coleccion={
  collectionName:"fin_contexto_conversacional_personal",
  indexes:async()=>{llamadas.push("indices");return[{key:{usuarioId:1},unique:true}];},
  findOne:async(f,o)=>{llamadas.push("leer");assert.equal(f.usuarioId.toHexString(),usuarioId);assert.equal(o.session,s);assert.equal(o.maxTimeMS,5000);assert.deepEqual(o.projection,{revisionSesiones:1,_id:0});return documento===null?null:Object.hasOwn(documento,"revisionSesiones")?{revisionSesiones:documento.revisionSesiones}:{};},
  updateOne:async()=>{throw Error("fixture sin configurar");}
 };
 // Driver simulado: inspecciona CAS y preserva el resto de la proyección.
 coleccion.updateOne=async(f,u,o)=>{
  llamadas.push("escribir");assert.equal(o.session,s);assert.equal(f.usuarioId.toHexString(),usuarioId);
  assert.deepEqual(Object.keys(u),["$set"]);assert.deepEqual(Object.keys(u.$set),["revisionSesiones"]);
  const nuevo=documento===null;assert.equal(o.upsert,nuevo);
  const presente=!nuevo&&Object.hasOwn(documento,"revisionSesiones");
  assert.deepEqual(f.revisionSesiones,presente?documento.revisionSesiones:{$exists:false});
  documento={...documento,...u.$set};
  return{acknowledged:true,matchedCount:nuevo?0:1,modifiedCount:nuevo?0:1,upsertedCount:nuevo?1:0};
 };
 return{coleccion,s,llamadas,documento:()=>documento,bloquear:()=>crearBloqueo({coleccion})({usuarioId,sesionId},s)};
}
test("primera coordinación inserta sólo contador y siguientes lo incrementan",async()=>{
 const f=fixture();await f.bloquear();await f.bloquear();assert.deepEqual(f.documento(),{revisionSesiones:2});
});
test("contexto existente sin contador conserva campos y no hace upsert",async()=>{
 const original={foco:"CAJA",etiqueta:"dato original",asOf:new Date("2026-01-01")},f=fixture(original);
 await f.bloquear();assert.deepEqual(f.documento(),{...original,revisionSesiones:1});
});
test("contador existente usa CAS y conserva contexto",async()=>{
 const f=fixture({revisionSesiones:7,foco:"DEUDA"});await f.bloquear();
 assert.deepEqual(f.documento(),{revisionSesiones:8,foco:"DEUDA"});
});
test("dependencias y colección ajena se rechazan al construir",()=>{
 assert.throws(()=>crearBloqueo(),{statusCode:503});
 const f=fixture();f.coleccion.collectionName="fin_sesiones_conversacionales_personales";
 assert.throws(()=>crearBloqueo({coleccion:f.coleccion}),{statusCode:503});
});
test("entrada y transacción inválidas fallan antes de IO",async()=>{
 const f=fixture(),bloquear=crearBloqueo({coleccion:f.coleccion});
 for(const x of [{usuarioId:usuarioId.toUpperCase(),sesionId},{usuarioId,sesionId:"otro"},{usuarioId:{$ne:null},sesionId}]){
  await assert.rejects(bloquear(x,f.s),{statusCode:400});
 }
 for(const s of [null,{}, {inTransaction:()=>false}])await assert.rejects(bloquear({usuarioId,sesionId},s),{statusCode:503});
 assert.deepEqual(f.llamadas,[]);
});
test("índice único completo obligatorio, no repara ni escribe",async()=>{
 for(const index of [{key:{usuarioId:1}},{key:{usuarioId:1},unique:true,sparse:true},{key:{usuarioId:1},unique:true,expireAfterSeconds:0},{key:{usuarioId:1},unique:true,partialFilterExpression:{a:1}},{key:{usuarioId:1},unique:true,collation:{locale:"es"}},{key:{usuarioId:1,sesionId:1},unique:true}]){
  const f=fixture();f.coleccion.indexes=async()=>[index];await assert.rejects(f.bloquear(),{statusCode:503});assert.deepEqual(f.llamadas,[]);
 }
});
test("contador corrupto o agotado rechaza sin escribir",async()=>{
 for(const revisionSesiones of [null,-1,1.5,"2",NaN,Infinity,Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER+1]){
  const f=fixture({revisionSesiones});await assert.rejects(f.bloquear(),{statusCode:503});assert.ok(!f.llamadas.includes("escribir"));
 }
 const f=fixture({revisionSesiones:Number.MAX_SAFE_INTEGER-1});await f.bloquear();assert.equal(f.documento().revisionSesiones,Number.MAX_SAFE_INTEGER);
});
test("sin mutación reconocida no confirma coordinación",async()=>{
 for(const r of [{},{acknowledged:false,matchedCount:1,modifiedCount:1,upsertedCount:0},{acknowledged:true,matchedCount:1,modifiedCount:0,upsertedCount:0},{acknowledged:true,matchedCount:0,modifiedCount:0,upsertedCount:0}]){
  const f=fixture({revisionSesiones:2});f.coleccion.updateOne=async()=>r;await assert.rejects(f.bloquear(),{statusCode:503});
 }
});
test("errores de almacenamiento se propagan sin reintentos internos",async()=>{
 for(const metodo of ["indexes","findOne","updateOne"]){
  const f=fixture();let n=0;const e=Object.assign(Error("conflicto"),{code:11000});
  f.coleccion[metodo]=async()=>{n++;throw e;};
  await assert.rejects(f.bloquear(),x=>x===e);assert.equal(n,1);
 }
});
test("coordinador usa guard para uso y cierre antes de repositorio en misma sesión",async()=>{
 const f=fixture({etiqueta:"preservar"}),auth={userId:usuarioId,verificado:true};
 const c=crearCoordinador({
  transaccion:async fn=>fn(f.s),bloquear:crearBloqueo({coleccion:f.coleccion}),
  sesiones:s=>{assert.equal(s,f.s);assert.equal(f.llamadas.at(-1),"escribir");return{
   autorizar:async()=>({usuarioId,sesionId}),cerrar:async()=>({cerrada:true})
  };}
 });
 await c.usar(auth,sesionId,async({sesionMongo})=>{assert.equal(sesionMongo,f.s);return "recibo";});
 assert.deepEqual(await c.cerrar(auth,sesionId,"cierre_clave001",{}),{cerrada:true});
 assert.deepEqual(f.documento(),{etiqueta:"preservar",revisionSesiones:2});
});
