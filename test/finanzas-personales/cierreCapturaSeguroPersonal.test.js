"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),{origen}=require("./helpers/respaldoPersonalFake");
for(const lectura of [false,true])test("cierre de captura fallido oculta detalle del driver; fallo de lectura="+lectura,async()=>{
 const o=origen({recibos:[{_id:"recibo_sintetico"}]}, {lectura}),start=o.cliente.startSession.bind(o.cliente),clave=crypto.randomBytes(32),antes=Buffer.from(clave),foto=[...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]);let cierres=0;
 o.cliente.startSession=()=>{const s=start(),cerrar=s.endSession.bind(s);s.endSession=async()=>{cierres++;await cerrar();throw Object.assign(Error("SECRETO_URI_PASSWORD"),{code:"DRIVER_SECRETO",cause:Error("SECRETO_CAUSE")});};return s;};
 await assert.rejects(B.crearRespaldo({cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&!/SECRETO/.test(e.message+e.stack+JSON.stringify(e)));
 assert.equal(cierres,1);assert.deepEqual(clave,antes);assert.deepEqual([...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]),foto);
});
