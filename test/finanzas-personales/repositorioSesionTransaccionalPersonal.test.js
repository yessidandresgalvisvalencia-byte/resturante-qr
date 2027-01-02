"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {ObjectId}=require("bson");
const {crearRepositorio}=require("../../modules/finanzas-personales/services/repositorioSesionTransaccionalPersonal.service");
const u="a".repeat(24),id="cs_00000000-0000-4000-8000-000000000001",auth={userId:u,verificado:true};
function fixture(){
 const s={inTransaction:()=>true},reads=[],writes=[];
 const apertura={usuarioId:new ObjectId(u),sesionId:id,solicitudId:"sesion_clave001",creadoEn:new Date("2026-01-01"),tipo:"APERTURA"};
 const indices=[{key:{usuarioId:1,sesionId:1},unique:true},{key:{usuarioId:1,solicitudId:1},unique:true},{key:{usuarioId:1,cierreDe:1},unique:true,partialFilterExpression:{cierreDe:{$type:"string"}}}];
 const c={collectionName:"fin_sesiones_conversacionales_personales",
  indexes:async()=>indices,
  findOne:async(f,o)=>{assert.equal(o.session,s);assert.equal(o.maxTimeMS,5000);assert.ok(f.usuarioId instanceof ObjectId);reads.push(f);return f.sesionId===id?apertura:null;},
  insertOne:async(d,o)=>{assert.equal(o.session,s);assert.ok(d.usuarioId instanceof ObjectId);writes.push(d);return{acknowledged:true,insertedId:new ObjectId()};}
 };
 return{s,c,reads,writes,apertura,repo:()=>crearRepositorio({coleccion:c,sesionMongo:s})};
}
test("autorizar y cerrar usan sesión explícita en toda lectura/INSERT y conservan apertura",async()=>{
 const f=fixture(),antes=JSON.stringify(f.apertura),r=f.repo();
 assert.equal((await r.autorizar(auth,id)).sesionId,id);
 assert.equal((await r.cerrar(auth,id,"cierre_clave001",{confirmacion:"CERRAR_SESION"})).cerrada,true);
 assert.equal(f.reads.length,5);assert.equal(f.writes.length,1);assert.equal(f.writes[0].tipo,"CIERRE");
 assert.equal(f.writes[0].cierreDe,id);assert.equal(JSON.stringify(f.apertura),antes);assert.equal(r.emitir,undefined);
});
test("colección ajena o transacción inactiva fallan antes de IO",async()=>{
 assert.throws(()=>crearRepositorio(),{statusCode:503});const f=fixture();
 f.c.collectionName="otra";assert.throws(f.repo,{statusCode:503});f.c.collectionName="fin_sesiones_conversacionales_personales";
 const r=f.repo();f.s.inTransaction=()=>false;await assert.rejects(r.autorizar(auth,id),{statusCode:503});
 assert.equal(f.reads.length,0);assert.equal(f.writes.length,0);
});
test("errores driver conservan identidad y etiqueta sin releer ganador en transacción abortada",async()=>{
 for(const metodo of ["indexes","findOne","insertOne"]){
  const f=fixture(),e=Object.assign(Error("conflicto sintético"),{code:11000,errorLabels:["TransientTransactionError"]});
  f.c[metodo]=async()=>{throw e;};
  await assert.rejects(f.repo().cerrar(auth,id,"cierre_clave001",{confirmacion:"CERRAR_SESION"}),x=>x===e);
  assert.equal(f.reads.length,metodo==="insertOne"?3:0);
 }
});
test("escritura no reconocida no devuelve cierre confirmado",async()=>{
 const f=fixture();f.c.insertOne=async()=>({acknowledged:false});
 await assert.rejects(f.repo().cerrar(auth,id,"cierre_clave001",{confirmacion:"CERRAR_SESION"}),{statusCode:503});
});
test("fallo de autenticación/confirmación no consulta almacenamiento",async()=>{
 const f=fixture(),r=f.repo();await assert.rejects(r.autorizar({userId:u},id),{statusCode:401});
 await assert.rejects(r.cerrar(auth,id,"cierre_clave001",{}),{statusCode:400});assert.deepEqual(f.reads,[]);
});

test("índice incompleto conserva fallo controlado incluso en modo transaccional",async()=>{
 const f=fixture();f.c.indexes=async()=>[];
 await assert.rejects(f.repo().autorizar(auth,id),{statusCode:503});
 assert.deepEqual(f.reads,[]);
});
