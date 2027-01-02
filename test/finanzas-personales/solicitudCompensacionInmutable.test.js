"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),base="../../modules/finanzas-personales/",{copiarSolicitudCaja}=require(base+"services/copiaSolicitudCajaPersonal.service"),{crearAplicador}=require(base+"services/compensarMovimientoPersonal.service"),{crearRegistrador,GENESIS}=require(base+"services/registradorCompensacionPersonal.service"),{crearRestauradorMovimiento}=require(base+"services/restauracionMovimientoPersonal.service"),Hash=require(base+"services/eventoCompensatorioPersonal.service"),Aud=require(base+"security/contextoAuditoriaCompensacionPersonal.service"),T=require(base+"models/TransaccionPersonal"),E=require(base+"models/EventoCompensatorioPersonal"),C=require(base+"models/cuentaFinanciera.model"),Cursor=require(base+"models/CursorCompensacionPersonal"),O=require(base+"models/outboxPersonal.model");
const {desdeModelo}=require("./helpers/cursorCompensacionFake");
const u="507f1f77bcf86cd799439011",id="507f1f77bcf86cd799439012",cuenta="507f1f77bcf86cd799439013",prestamo="507f1f77bcf86cd799439014",cop=x=>copiarSolicitudCaja(null,{x}).input.x;
const original=()=>({usuarioId:u,movimientoId:id,tipo:"GASTO",montoMinor:100,concepto:"Mercado",categoria:"Hogar"}),sol=()=>({usuarioId:u,movimientoId:id,tipo:"CORRECCION",cambios:{montoMinor:200,categoria:"Alimentos"},idempotencyKey:"corregir_snapshot"});
async function entorno(fn,{alSesion=()=>{},alIndices=()=>{},reintentar=false,falloOutbox=false}={}){
 const restaurar=[],parche=(obj,k,v)=>{const antes=obj[k];restaurar.push(()=>obj[k]=antes);obj[k]=v;};let state={cursor:null,eventos:[],saldo:1000,outbox:[]},sesiones=0,indices=0,cierres=0;
 const fuente={_id:new mongoose.Types.ObjectId(id),usuarioId:new mongoose.Types.ObjectId(u),cuentaId:new mongoose.Types.ObjectId(cuenta),tipo:"GASTO",montoMinor:100,concepto:"Mercado",categoria:"Hogar",estado:"ACTIVA",moneda:"COP",impactoCaja:true,medioPago:"EFECTIVO",recurrente:false};
 const q=v=>({sort(){return this;},limit(){return this;},maxTimeMS(){return this;},session(){return this;},select(){return this;},lean:async()=>cop(v),then:(ok,no)=>Promise.resolve(cop(v)).then(ok,no)});
 parche(mongoose,"startSession",async()=>{sesiones++;await alSesion();let activa=false;return{inTransaction:()=>activa,async withTransaction(cb){const antes=cop(state);activa=true;try{if(reintentar){await cb();state=cop(antes);}return await cb();}catch(e){state=antes;throw e;}finally{activa=false;}},async endSession(){cierres++;}};});
 parche(T,"findOne",f=>{assert.equal(String(f.usuarioId),u);assert.equal(String(f._id),id);return q(fuente);});
 parche(E,"exists",f=>q(state.eventos.some(e=>e.usuarioId===f.usuarioId&&e.movimientoId===f.movimientoId&&e.idempotencyKey===f.idempotencyKey)));
 parche(E,"find",f=>q(state.eventos.filter(e=>e.usuarioId===f.usuarioId)));
 parche(E.collection,"find",desdeModelo(E));
 parche(E,"findOne",f=>q(state.eventos.find(e=>e.usuarioId===f.usuarioId&&e.idempotencyKey===f.idempotencyKey)||null));
 parche(E,"create",async rows=>{state.eventos.push(...cop(rows));return rows;});
 parche(E.collection,"indexes",async()=>{indices++;await alIndices();return[{name:"fp_compensacion_idempotencia_usuario_v1",key:{usuarioId:1,idempotencyKey:1},unique:true},{name:"fp_compensacion_orden_usuario_v1",key:{usuarioId:1,secuencia:1},unique:true}];});
 parche(Cursor.collection,"indexes",async()=>[{name:"_id_",key:{_id:1}}]);
 parche(Cursor,"findById",owner=>{assert.equal(owner,u);return q(state.cursor);});
 parche(Cursor,"create",async rows=>{state.cursor=cop(rows[0]);return rows;});
 parche(Cursor,"findOneAndUpdate",async(f,op)=>{assert.equal(f._id,u);if(op.$inc){state.cursor=state.cursor||{_id:u,secuencia:0,hashActual:GENESIS,revisionCompatibilidad:0};state.cursor.revisionCompatibilidad++;return cop(state.cursor);}if(!state.cursor||f.secuencia!==state.cursor.secuencia||f.hashActual!==state.cursor.hashActual)return null;Object.assign(state.cursor,op.$set);return cop(state.cursor);});
 parche(C,"findOneAndUpdate",async(f,op)=>{assert.equal(String(f.usuarioId),u);assert.equal(String(f._id),cuenta);if(state.saldo<f.saldoMinor.$gte||state.saldo>f.saldoMinor.$lte)return null;state.saldo+=op.$inc.saldoMinor;return{saldoMinor:state.saldo};});
 parche(O,"create",async rows=>{if(falloOutbox)throw Error("OUTBOX_SINTETICO_FALLIDO");state.outbox.push(...cop(rows));return rows;});
 try{await fn({state:()=>state,fuente,counters:()=>({sesiones,indices,cierres})});}finally{for(const r of restaurar.reverse())r();}
}
test("corrección captura cambios y ObjectId antes de esperar sesión",async()=>{
 const s=sol();s.usuarioId=new mongoose.Types.ObjectId(u);s.movimientoId=new mongoose.Types.ObjectId(id);
 await entorno(async f=>{const foto=cop(f.fuente),e=await crearAplicador()(s);assert.equal(e.cambios.montoMinor,200);assert.equal(e.cambios.categoria,"Alimentos");assert.equal(e.usuarioId,u);assert.equal(e.movimientoId,id);assert.equal(e.idempotencyKey,"corregir_snapshot");assert.equal(e.deltaCajaMinor,"-100");assert.equal(f.state().saldo,900);assert.equal(f.state().outbox[0].payload.despues.montoMinor,200);assert.deepEqual(f.fuente,foto);assert.equal(Hash.verificarCadena(f.state().eventos,{prevHash:GENESIS}),true);},{alSesion(){s.cambios.montoMinor=999;s.cambios.categoria="Otra";s.usuarioId.id=Buffer.alloc(12);s.movimientoId.id=Buffer.alloc(12);s.idempotencyKey="otra";}});
});
test("registrador captura original, cambios y contexto antes de esperar índices",async()=>{
 const s={original:original(),tipo:"CORRECCION",cambios:{montoMinor:200},idempotencyKey:"registro",fechaISO:new Date().toISOString(),auditoriaContexto:Aud.interno(u)};
 await entorno(async f=>{const e=await crearRegistrador()(s);assert.equal(e.original.montoMinor,100);assert.equal(e.cambios.montoMinor,200);assert.equal(e.auditoriaContexto.red.origen,"NO_OBSERVADA");assert.equal(Hash.verificarCadena(f.state().eventos,{prevHash:GENESIS}),true);},{alIndices(){s.original.montoMinor=999;s.cambios.montoMinor=888;s.auditoriaContexto.red.origen="ALTERADA";}});
});
test("capturarContexto conserva el proveedor seleccionado al entrar",async()=>{
 const contexto=Aud.interno(u),opciones={capturarContexto:()=>contexto};await entorno(async()=>{const e=await crearAplicador()(sol(),opciones);assert.equal(e.auditoriaContexto.rastroId,contexto.rastroId);},{alSesion(){opciones.capturarContexto=()=>undefined;}});
});
test("reintento transaccional conserva una sola fuente compensatoria y delta",async()=>{
 const s=sol();await entorno(async f=>{await crearAplicador()(s);assert.equal(f.state().eventos.length,1);assert.equal(f.state().outbox.length,1);assert.equal(f.state().saldo,900);},{reintentar:true,alIndices(){s.cambios.montoMinor=999;}});
});
test("ciclo corrección/anulación/restauración y replay preserva originales y caja",async()=>{
 await entorno(async f=>{const aplicar=crearAplicador(),foto=cop(f.fuente);await aplicar(sol());const a=await aplicar({...sol(),tipo:"ANULACION",cambios:{},idempotencyKey:"anular"});assert.equal(f.state().saldo,1100);const r={...sol(),tipo:"RESTAURACION",cambios:{},idempotencyKey:"restaurar",anulacionHash:a.hashActual};const e=await aplicar(r),antes=cop(f.state());assert.equal(f.state().saldo,900);assert.equal((await aplicar(r)).hashActual,e.hashActual);assert.deepEqual(f.state(),antes);assert.deepEqual(f.fuente,foto);assert.equal(Hash.verificarCadena(f.state().eventos,{prevHash:GENESIS}),true);});
});
test("restauración sin saldo conserva cadena/cursor/outbox antes de la petición",async()=>{
 await entorno(async f=>{const aplicar=crearAplicador(),a=await aplicar({...sol(),tipo:"ANULACION",cambios:{},idempotencyKey:"anular"});f.state().saldo=0;const antes=cop(f.state());await assert.rejects(aplicar({...sol(),tipo:"RESTAURACION",cambios:{},idempotencyKey:"restaurar",anulacionHash:a.hashActual}),e=>e.statusCode===409);assert.deepEqual(f.state(),antes);});
});
test("fallo posterior de outbox revierte compensación, coordinación y saldo",async()=>{
 await entorno(async f=>{const antes=cop(f.state());await assert.rejects(crearAplicador()(sol()),/OUTBOX_SINTETICO_FALLIDO/);assert.deepEqual(f.state(),antes);assert.equal(f.counters().cierres,1);},{falloOutbox:true});
});
test("ciclo o acceso no admitido se rechaza antes de sesión e índices",async()=>{
 await entorno(async f=>{const s=sol();s.cambios.self=s.cambios;await assert.rejects(crearAplicador()(s),e=>e.statusCode===400);await assert.rejects(crearRegistrador()({...s,original:original()}),e=>e.statusCode===400);assert.deepEqual(f.counters(),{sesiones:0,indices:0,cierres:0});});
});
async function despacho(fuente,esperado){
 const owner=new mongoose.Types.ObjectId(u),mov=new mongoose.Types.ObjectId(id),s={usuarioId:owner,movimientoId:mov,tipo:"RESTAURACION",idempotencyKey:"restaurar",anulacionHash:"a".repeat(64)},opciones={capturarContexto:()=>"captura"},captura=opciones.capturarContexto,llamadas=[];
 const ejecutar=crearRestauradorMovimiento({TransaccionModelo:{findOne(f){assert.equal(String(f.usuarioId),u);assert.equal(String(f._id),id);return{maxTimeMS(){return this;},async lean(){owner.id=Buffer.alloc(12);mov.id=Buffer.alloc(12);s.tipo="ANULACION";s.idempotencyKey="intrusa";s.anulacionHash="b".repeat(64);opciones.capturarContexto=()=>undefined;return fuente;}};}},restaurarCaja:async(d,o)=>{llamadas.push({tipo:"caja",owner:d.usuarioId,d,o});return{hashActual:"caja"};},restaurarCuota:async(owner,d)=>{llamadas.push({tipo:"cuota",owner,d});return{compensacion:{hashActual:"cuota"}};},restaurarPrestamo:async(owner,p,d)=>{assert.equal(p,prestamo);llamadas.push({tipo:"prestamo",owner,d});return{compensacion:{hashActual:"prestamo"}};}});
 assert.equal((await ejecutar(s,opciones)).hashActual,esperado);const l=llamadas[0];assert.equal(l.tipo,esperado);assert.equal(String(l.owner),u);assert.equal(String(l.d.movimientoId),id);assert.equal(l.d.idempotencyKey,"restaurar");assert.equal(l.d.anulacionHash,"a".repeat(64));if(esperado==="caja"){assert.equal(l.d.tipo,"RESTAURACION");assert.equal(l.o.capturarContexto,captura);}assert.equal(llamadas.length,1);
}
test("despacho de caja mantiene petición y proveedor tras consultar fuente",()=>despacho({tipo:"GASTO"},"caja"));
test("despacho de cuota mantiene petición y deriva identidad de la fuente",()=>despacho({tipo:"PAGO_DEUDA",descripcion:"Compromiso "+prestamo+" cuota 2"},"cuota"));
test("despacho de préstamo mantiene petición y fuente patrimonial exactas",()=>despacho({_id:id,usuarioId:u,tipo:"PAGO_DEUDA",prestamoId:prestamo,impactoCaja:true,montoMinor:100,montoPagadoRealMinor:100,concepto:"Cuota",categoria:"DEUDA",descripcion:"Cuota 1 confirmada"},"prestamo"));
test("replay distinto no se convierte en recibo válido por mutación durante la espera",async()=>{
 let mutar=false;const s=sol();await entorno(async f=>{const aplicar=crearAplicador();await aplicar(s);const antes=cop(f.state());s.cambios.montoMinor=201;mutar=true;await assert.rejects(aplicar(s),e=>e.statusCode===409);assert.deepEqual(f.state(),antes);},{alSesion(){if(mutar)s.cambios.montoMinor=200;}});
});
