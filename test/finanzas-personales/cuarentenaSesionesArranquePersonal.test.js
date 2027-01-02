"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),P=require("../../modules/finanzas-personales/services/politicaRecuperacionPersonal.service"),B=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service"),A=require("../../modules/finanzas-personales/security/baseOperativaPersonal.service");
const sesion="fin_sesiones_conversacionales_personales",destino=P.nombreDestino(39,sesion);
test("marca aislada de sesiones V39 bloquea base operativa sin leer documentos",async()=>{
 let consultas=0;const rows=[{name:destino,type:"collection"}],foto=structuredClone(rows),db={listCollections(q,o){consultas++;assert.equal(o.nameOnly,true);return{async toArray(){return rows.filter(r=>q.name.$in.includes(r.name));}};}};
 await assert.rejects(A.exigirBaseOperativa(db),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");assert.equal(consultas,1);assert.deepEqual(rows,foto);
});
test("informe de clasificación coincide con destinos V39 y todos bloquean arranque",async()=>{
 const r=P.verificarClasificacion({colecciones:B.COLECCIONES});assert.equal(r.habilitaProduccion,false);assert.equal(r.cuarentena.find(c=>c.origen===sesion).destino,destino);
 for(const c of r.cuarentena){assert.equal(c.destino,P.nombreDestino(39,c.origen));assert.ok(A.RESERVADAS.includes(c.destino));}
 assert.equal(P.nombreDestino(38,sesion),sesion);assert.notEqual(P.nombreDestino(39,sesion),sesion);
 assert.deepEqual(await A.exigirBaseOperativa({listCollections(){return{async toArray(){return[];}};}}),{version:1,estado:"SIN_MARCAS_DE_RESTAURACION",certificaRecuperacion:false});
});
