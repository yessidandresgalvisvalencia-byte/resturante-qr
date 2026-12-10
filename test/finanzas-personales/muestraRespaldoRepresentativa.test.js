"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{BSON}=require("mongoose").mongo,{verificarBsonMuestra}=require("./helpers/muestraRespaldoRepresentativa");
const raw=v=>BSON.serialize(v).toString("base64"),originales=()=>[{nombre:"cuentas",documentos:[raw({_id:new BSON.ObjectId("a".repeat(24)),saldoMinor:BSON.Long.fromNumber(100),fecha:new Date("2026-01-01T00:00:00Z")})]},{nombre:"historial",documentos:[]}],cop=x=>structuredClone(x);
test("muestra exige BSON exacto y catálogo completo, incluidas colecciones vacías",()=>{
 const o=originales();assert.deepEqual(verificarBsonMuestra({colecciones:[...cop(o)].reverse()},o),{colecciones:2,documentos:1});
});
test("muestra rechaza fuentes ausentes, duplicadas, agregadas o recortadas",()=>{
 const o=originales();for(const rows of [[o[0]],[...o,o[0]],[...o,{nombre:"extra",documentos:[]}],[{...o[0],documentos:[]},o[1]]])assert.throws(()=>verificarBsonMuestra({colecciones:rows},o));
 assert.throws(()=>verificarBsonMuestra({colecciones:o},[o[0],o[0]]));
});
test("muestra no acepta reescritura de importe, tipo BSON ni orden de campos originales",()=>{
 const o=originales(),id=new BSON.ObjectId("a".repeat(24)),fecha=new Date("2026-01-01T00:00:00Z");for(const doc of [{_id:id,saldoMinor:BSON.Long.fromNumber(101),fecha},{_id:id,saldoMinor:100,fecha},{fecha,saldoMinor:BSON.Long.fromNumber(100),_id:id}]){const p=cop(o);p[0].documentos=[raw(doc)];assert.throws(()=>verificarBsonMuestra({colecciones:p},o));}
});
