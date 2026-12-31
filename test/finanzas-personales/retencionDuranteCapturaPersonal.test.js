"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),{origen}=require("./helpers/respaldoPersonalFake");
const inicio=Date.parse("2026-12-31T12:00:00.000Z");
function preparar(t,avance){
 t.mock.timers.enable({apis:["Date"],now:inicio});
 const o=origen({}),db=o.cliente.db(),listar=db.listCollections.bind(db);let llamadas=0;
 db.listCollections=(...args)=>{const cursor=listar(...args),leer=cursor.toArray.bind(cursor);cursor.toArray=async()=>{const rows=await leer();if(++llamadas===1)t.mock.timers.setTime(inicio+avance);return rows;};return cursor;};
 const clave=crypto.randomBytes(32),original=Buffer.from(clave),foto=[...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]);
 return{o,clave,original,foto,op:{cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(inicio+1000).toISOString()}};
}
for(const avance of [1000,1001])test("retención que vence durante lectura rechaza captura al cierre: "+avance,async t=>{
 const c=preparar(t,avance);await assert.rejects(B.crearRespaldo(c.op),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO");
 assert.equal(c.o.cierres(),1);assert.equal(c.o.leidas.length,B.COLECCIONES.length);assert.deepEqual(c.clave,c.original);
 assert.deepEqual([...c.o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]),c.foto);
});
test("retención vigente al cierre permite respaldo autenticado sin mutar fuentes ni llave",async t=>{
 const c=preparar(t,999),r=await B.crearRespaldo(c.op),p=B.descifrar(r.archivo,c.clave);
 assert.equal(p.fin,new Date(inicio+999).toISOString());assert.equal(p.retenerHasta,c.op.retenerHasta);assert.equal(r.resumen.certificaCustodiaIndependiente,false);
 assert.equal(c.o.cierres(),1);assert.deepEqual(c.clave,c.original);assert.deepEqual([...c.o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]),c.foto);
});
test("retención ya vencida rechaza antes de abrir la base o sesión",async t=>{
 t.mock.timers.enable({apis:["Date"],now:inicio});let llamadas=0;const clave=crypto.randomBytes(32),original=Buffer.from(clave);
 await assert.rejects(B.crearRespaldo({cliente:{db(){llamadas++;throw Error("No consultar");}},base:"base_sintetica",clave,retenerHasta:new Date(inicio).toISOString()}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO");
 assert.equal(llamadas,0);assert.deepEqual(clave,original);
});
