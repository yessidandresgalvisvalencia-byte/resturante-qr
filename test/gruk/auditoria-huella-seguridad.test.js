"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {prepararEventoHallazgo,verificarHuellaHallazgo,recuperarObservaciones}=require("../../core/finanzas/auditoriaHistorial.service");
const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),moneda:"COP",periodo:"2026-11-01/2026-11-02"};
function evento(){const e=prepararEventoHallazgo({scope,control:{control:"AF-C003",version:"1",codigo:"DUPLICADO",estado:"HALLAZGO"},identidadHallazgo:"prueba",capturadoAt:"2026-11-02T00:00:00Z"});return {...e,_id:e.metadata.eventoId.slice(0,24)};}
test("finding checksum detects changes to every protected metadata field",()=>{
 const e=evento();assert.equal(verificarHuellaHallazgo(e),"HUELLA_COINCIDE");
 for(const k of Object.keys(e.metadata)){const alterado=structuredClone(e);alterado.metadata[k]+="x";assert.equal(verificarHuellaHallazgo(alterado),"HUELLA_INCONSISTENTE",k);}
 for(const k of ["empresaId","sedeId","_id"]){const alterado={...e,[k]:"d".repeat(24)};assert.equal(verificarHuellaHallazgo(alterado),"HUELLA_INCONSISTENTE",k);}
 const historico=structuredClone(e);delete historico.metadata.huellaV1;assert.equal(verificarHuellaHallazgo(historico),"SIN_HUELLA_HISTORICA");
});
test("historical reader excludes inconsistent rows and advances cursor even when page is empty",async()=>{
 const e=evento();e.metadata.codigo="ALTERADO";
 const siguiente=evento();
 const Auditoria={find:()=>({select(){return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},lean(){return this;},exec:async()=>[e,siguiente]})};
 const r=await recuperarObservaciones({...scope,limite:1},{Auditoria});
 assert.deepEqual(r.registros,[]);assert.equal(r.integridad.inconsistentes,1);assert.equal(r.continuacion,e._id);
});
