"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{eventoCompensatorio,verificarCadena}=require("../../modules/finanzas-personales/services/eventoCompensatorioPersonal.service"),{MAX_EVENTOS,capacidadRetorno,exigirCupoRetorno}=require("../../modules/finanzas-personales/services/capacidadRetornoCompensacionPersonal.service"),{crearRegistrador,GENESIS}=require("../../modules/finanzas-personales/services/registradorCompensacionPersonal.service");
const {desdeModelo}=require("./helpers/cursorCompensacionFake");
const u="507f1f77bcf86cd799439011",fechaISO="2026-01-01T12:00:00.000Z",original=(movimientoId="principal",montoMinor=100)=>({usuarioId:u,movimientoId,tipo:"GASTO",montoMinor,concepto:"Mercado",categoria:"Hogar"});
const prefijo=[];for(let i=0;i<9999;i++)prefijo.push(eventoCompensatorio({original:original("principal",100+i%2),tipo:"CORRECCION",cambios:{montoMinor:100+(i+1)%2},idempotencyKey:"prefijo_"+i,fechaISO,prevHash:prefijo.at(-1)?.hashActual||GENESIS,secuencia:i+1}));
const entrada=(o,tipo,key,extra={})=>({original:o,tipo,cambios:tipo==="CORRECCION"?{montoMinor:o.montoMinor+1}:{},idempotencyKey:key,fechaISO,...extra});
function agregar(rows,s){const e=eventoCompensatorio({...s,prevHash:rows.at(-1)?.hashActual||GENESIS,secuencia:rows.length+1});return[...rows,e];}
function banco(rows=[],{alterarInsercion,conflicto=false}={}){
 const d={rows:[...rows],cursor:rows.length?{_id:u,secuencia:rows.length,hashActual:rows.at(-1).hashActual}:null,lecturas:0,cas:0,insertados:0,cerradas:0};let activa=false;
 const q=v=>({sort(){return this;},limit(){return this;},maxTimeMS(){return this;},session(){return this;},lean:async()=>v});
 const EventoModelo={find:f=>{d.lecturas++;return q(d.rows.filter(e=>e.usuarioId===f.usuarioId));},findOne:f=>q(d.rows.find(e=>e.usuarioId===f.usuarioId&&e.idempotencyKey===f.idempotencyKey)||null),async create(xs){d.insertados++;d.rows.push(...(alterarInsercion?alterarInsercion(xs):xs));return xs;}};
 EventoModelo.collection={find:desdeModelo(EventoModelo)};
 const CursorModelo={findById:()=>q(d.cursor),async create(xs){d.cursor={...xs[0]};return xs;},async findOneAndUpdate(f,op){d.cas++;if(conflicto||!d.cursor||d.cursor.secuencia!==f.secuencia||d.cursor.hashActual!==f.hashActual)return null;d.cursor={...d.cursor,...op.$set};return d.cursor;}};
 const registrar=crearRegistrador({EventoModelo,CursorModelo,revisarIndices:async()=>{},nuevaSesion:async()=>({inTransaction:()=>activa,async withTransaction(fn){const antes={rows:[...d.rows],cursor:d.cursor&&{...d.cursor}};activa=true;try{return await fn();}catch(e){d.rows=antes.rows;d.cursor=antes.cursor;throw e;}finally{activa=false;}},async endSession(){d.cerradas++;}})});
 return{d,registrar};
}
test("cada anulación vigente reserva un único retorno y restaurar consume su cupo",()=>{
 let rows=agregar([],entrada(original(),"ANULACION","anular"));assert.equal(capacidadRetorno(rows).reservados,1);
 rows=agregar(rows,entrada(original(),"RESTAURACION","restaurar",{anulacionHash:rows[0].hashActual}));assert.equal(capacidadRetorno(rows).reservados,0);
 rows=agregar(rows,entrada(original(),"ANULACION","anular2"));assert.equal(capacidadRetorno(rows).reservados,1);
});
test("anulación en fila9999 deja su restauración en10000 sin podar cadena",async()=>{
 const {d,registrar}=banco(prefijo.slice(0,9998)),a=await registrar(entrada(original(),"ANULACION","anular_frontera"));assert.equal(d.rows.length,9999);assert.equal(capacidadRetorno(d.rows).reservados,1);
 const r=await registrar(entrada(original(),"RESTAURACION","restaurar_frontera",{anulacionHash:a.hashActual}));assert.equal(d.rows.length,MAX_EVENTOS);assert.equal(capacidadRetorno(d.rows).reservados,0);assert.equal(a.deltaCajaMinor,"100");assert.equal(r.deltaCajaMinor,"-100");assert.equal(d.rows[0],prefijo[0]);assert.equal(verificarCadena(d.rows,{prevHash:GENESIS}),true);
});
test("último cupo libre no admite anulación sin espacio para retorno",async()=>{
 const {d,registrar}=banco(prefijo);const antes=d.cursor;await assert.rejects(registrar(entrada(original("principal",101),"ANULACION","sin_retorno")),e=>e.statusCode===409&&/restaurar/.test(e.message));assert.equal(d.rows.length,9999);assert.deepEqual(d.cursor,antes);assert.equal(d.cas,0);assert.equal(d.insertados,0);
});
test("corrección ajena no consume el retorno de una anulación existente",async()=>{
 const seed=agregar(prefijo.slice(0,9998),entrada(original("anulada"),"ANULACION","pendiente")),{d,registrar}=banco(seed);await assert.rejects(registrar(entrada(original("otra"),"CORRECCION","no_consumir")),e=>e.statusCode===409);assert.equal(d.rows.length,9999);assert.equal(d.cas,0);assert.equal(capacidadRetorno(d.rows).reservados,1);
});
test("dos movimientos anulados necesitan dos cupos aunque sus importes coincidan",async()=>{
 const {d,registrar}=banco(prefijo.slice(0,9997));await registrar(entrada(original("uno"),"ANULACION","anular_uno"));const antes=d.cas;await assert.rejects(registrar(entrada(original("dos"),"ANULACION","anular_dos")),e=>e.statusCode===409);assert.equal(d.rows.length,9998);assert.equal(d.cas,antes);assert.equal(capacidadRetorno(d.rows).reservados,1);
});
test("corrección puede llenar un ledger sin retornos pendientes y el lleno permanece legible",async()=>{
 const {d,registrar}=banco(prefijo);await registrar(entrada(original("principal",101),"CORRECCION","correccion_final"));assert.equal(d.rows.length,MAX_EVENTOS);assert.equal(capacidadRetorno(d.rows).reservados,0);await assert.rejects(registrar(entrada(original("nuevo"),"CORRECCION","lleno")),e=>e.statusCode===422);assert.equal(d.rows.length,MAX_EVENTOS);
});
test("déficit histórico puede restaurar lo que cabe sin empeorar el déficit ni borrar eventos",async()=>{
 let seed=agregar(prefijo.slice(0,9997),entrada(original("uno"),"ANULACION","legado_uno"));seed=agregar(seed,entrada(original("dos"),"ANULACION","legado_dos"));const {d,registrar}=banco(seed);const a=seed.at(-2),b=seed.at(-1);assert.equal(capacidadRetorno(seed).reservados,2);
 await registrar(entrada(original("uno"),"RESTAURACION","retorno_legado",{anulacionHash:a.hashActual}));assert.equal(d.rows.length,MAX_EVENTOS);assert.equal(capacidadRetorno(d.rows).reservados,1);assert.equal(d.rows[0],seed[0]);await assert.rejects(registrar(entrada(original("dos"),"RESTAURACION","sin_capacidad",{anulacionHash:b.hashActual})),e=>e.statusCode===422);
});
test("hash de anulación ajeno o ciclo contradictorio no libera capacidad",()=>{
 const seed=agregar([],entrada(original(),"ANULACION","uno"));const e=eventoCompensatorio({...entrada(original(),"RESTAURACION","ajena",{anulacionHash:"f".repeat(64)}),prevHash:seed[0].hashActual,secuencia:2});assert.throws(()=>exigirCupoRetorno(seed,e),e=>e.statusCode===409);
 const doble=agregar(seed,entrada(original(),"ANULACION","dos"));assert.throws(()=>capacidadRetorno(doble),e=>e.statusCode===409&&/INTEGRIDAD/.test(e.message));assert.throws(()=>capacidadRetorno([seed[0],{...seed[0],usuarioId:"otro"}]),e=>e.statusCode===409);
});
test("persistencia alterada se relee y revierte evento y CAS antes de confirmar",async()=>{
 const {d,registrar}=banco([],{alterarInsercion:xs=>xs.map(e=>({...e,hashActual:"f".repeat(64)}))});await assert.rejects(registrar(entrada(original(),"ANULACION","alterada")),e=>e.statusCode===409);assert.equal(d.rows.length,0);assert.equal(d.cursor,null);assert.equal(d.cas,1);assert.equal(d.lecturas,2);
});
test("fallo CAS no consume capacidad ni inserta un retorno",async()=>{
 const seed=agregar([],entrada(original(),"ANULACION","anular")),{d,registrar}=banco(seed,{conflicto:true});await assert.rejects(registrar(entrada(original(),"RESTAURACION","restaurar",{anulacionHash:seed[0].hashActual})),e=>e.statusCode===409);assert.equal(d.rows.length,1);assert.equal(d.insertados,0);assert.equal(capacidadRetorno(d.rows).reservados,1);
});
test("persistencia coherente pero con otro estado de retorno también revierte",async()=>{
 let data;const b=banco([],{alterarInsercion:xs=>{const distinta=eventoCompensatorio({...entrada(original(),"CORRECCION","sustituida"),prevHash:GENESIS,secuencia:1});data.cursor={...data.cursor,hashActual:distinta.hashActual};return[distinta];}});data=b.d;await assert.rejects(b.registrar(entrada(original(),"ANULACION","solicitada")),e=>e.statusCode===409&&/capacidad de recuperación/.test(e.message));assert.equal(data.rows.length,0);assert.equal(data.cursor,null);
});
test("ciclo inválido en otro movimiento bloquea admisión sin avanzar cursor",async()=>{
 let seed=agregar([],entrada(original("ajeno"),"ANULACION","primera"));seed=agregar(seed,entrada(original("ajeno"),"ANULACION","segunda"));assert.equal(verificarCadena(seed,{prevHash:GENESIS}),true);const {d,registrar}=banco(seed);await assert.rejects(registrar(entrada(original("nuevo"),"CORRECCION","tercera")),e=>e.statusCode===409&&/INTEGRIDAD/.test(e.message));assert.equal(d.rows.length,2);assert.equal(d.cas,0);
});
