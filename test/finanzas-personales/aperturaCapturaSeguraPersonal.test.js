"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),{origen}=require("./helpers/respaldoPersonalFake");
const secreto=()=>Object.assign(Error("SECRETO_URI_PASSWORD"),{code:"RESPALDO_PERSONAL_RECHAZADO",cause:Error("SECRETO_CAUSE")});
for(const fase of ["base","sesion","transaccion","confirmacion"])test("captura rechaza error externo en "+fase+" sin filtrar detalle ni alterar fuentes",async()=>{
 const o=origen({}),clave=crypto.randomBytes(32),key=Buffer.from(clave),foto=[...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]);
 if(fase==="base")o.cliente.db=()=>{throw secreto();};
 else if(fase==="sesion")o.cliente.startSession=()=>{throw secreto();};
 else{const start=o.cliente.startSession.bind(o.cliente);o.cliente.startSession=()=>{const s=start(),tx=s.withTransaction.bind(s);s.withTransaction=async(...args)=>{if(fase==="confirmacion")await tx(...args);throw secreto();};return s;};}
 await assert.rejects(B.crearRespaldo({cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&!/SECRETO/.test(e.message+e.stack+JSON.stringify(e)));
 assert.equal(o.cierres(),["base","sesion"].includes(fase)?0:1);assert.deepEqual(clave,key);assert.deepEqual([...o.datos].map(([n,bs])=>[n,bs.map(b=>b.toString("hex"))]),foto);
});
