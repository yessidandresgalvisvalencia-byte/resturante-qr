"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),{origen}=require("./helpers/respaldoPersonalFake");
const secreto=()=>Object.assign(Error("SECRETO_URI_PASSWORD"),{code:"RESPALDO_PERSONAL_RECHAZADO",cause:Error("SECRETO_CAUSE")});
for(const fase of ["catalogo","apertura","lectura","cierre"])test("captura oculta error de "+fase+" y conserva fuentes sin control opcional",async()=>{
 const o=origen({recibos:[{_id:"sintetico"}]}),db=o.cliente.db(),clave=crypto.randomBytes(32),key=Buffer.from(clave),foto=[...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]);let cursores=0;
 if(fase==="catalogo")db.listCollections=()=>({async toArray(){throw secreto();}});
 else{const col=db.collection.bind(db);db.collection=n=>{const c=col(n);if(n!==B.COLECCIONES[0])return c;const find=c.find.bind(c);c.find=(...args)=>{if(fase==="apertura")throw secreto();const cursor=find(...args),close=cursor.close.bind(cursor);if(fase==="lectura")cursor[Symbol.asyncIterator]=async function*(){throw secreto();};cursor.close=async()=>{cursores++;await close();if(fase==="cierre")throw secreto();};return cursor;};return c;};}
 await assert.rejects(B.crearRespaldo({cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&!/SECRETO/.test(e.message+e.stack+JSON.stringify(e)));
 assert.equal(o.cierres(),fase==="catalogo"?0:1);assert.equal(cursores,["lectura","cierre"].includes(fase)?1:0);assert.deepEqual(clave,key);assert.deepEqual([...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]),foto);
});

test("capacidad conserva diagnóstico propio sin aceptar códigos externos falsificados",async()=>{
 const o=origen({}),clave=crypto.randomBytes(32),key=Buffer.from(clave),raw=Buffer.alloc(16*1024*1024+1);o.datos.set(B.COLECCIONES[0],[raw]);
 await assert.rejects(B.crearRespaldo({cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&e.message==="Respaldo supera capacidad verificable");
 assert.equal(o.cierres(),1);assert.deepEqual(clave,key);assert.equal(o.datos.get(B.COLECCIONES[0])[0],raw);assert.ok(raw.every(n=>n===0));
});
