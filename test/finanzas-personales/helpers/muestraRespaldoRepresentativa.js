"use strict";
// Semilla sintética del ensayo ya limitado a Mongo local autenticado. No abre conexiones ni borra datos.
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),{BSON}=mongoose.mongo,root="../../../modules/finanzas-personales/";
const C=require(root+"models/cuentaFinanciera.model"),T=require(root+"models/TransaccionPersonal"),E=require(root+"models/EventoCompensatorioPersonal");
function verificarBsonMuestra(payload,originales){
 assert.ok(Array.isArray(payload?.colecciones)&&Array.isArray(originales)&&originales.length>0);
 const ordenar=xs=>xs.map(c=>({nombre:c.nombre,documentos:c.documentos})).sort((a,b)=>a.nombre.localeCompare(b.nombre));
 assert.equal(new Set(payload.colecciones.map(c=>c.nombre)).size,payload.colecciones.length);assert.equal(new Set(originales.map(c=>c.nombre)).size,originales.length);
 assert.deepEqual(ordenar(payload.colecciones),ordenar(originales));
 return{colecciones:originales.length,documentos:originales.reduce((n,c)=>n+c.documentos.length,0)};
}
async function sembrarMuestra(db,u){
 const otro=new mongoose.Types.ObjectId(),ahora=Date.now(),fecha=new Date(ahora-30000),cuenta=await C.findOne({usuarioId:u,nombre:"EFECTIVO"}).lean();assert.ok(cuenta);
 const I=require(root+"models/identidadPersonal.model");await I.create([u,otro].map(_id=>({_id,email:crypto.randomUUID()+"@example.test",nombre:"Identidad sintética de recuperación",passwordHash:"NO_ES_CREDENCIAL_REAL"})));
 const Flujo=require(root+"services/flujoCajaPersonal.service"),registrar=tipo=>({tipo,montoMinor:tipo==="INGRESO"?10000:1000,concepto:"Fuente sintética "+tipo,categoria:"Hogar",moneda:"COP",cuenta:"EFECTIVO",cuentaId:String(cuenta._id),medioPago:"EFECTIVO",fecha,externalId:crypto.randomUUID(),origen:"MANUAL"});
 const ingresos=registrar("INGRESO"),gastos=registrar("GASTO");await require("./receptorAcuseEnsayo").conReceptorAcuseEnsayo(async()=>{await Flujo.registrarTransaccion(u,ingresos);await Flujo.registrarTransaccion(u,gastos);});
 const gasto=await T.findOne({usuarioId:u,tipo:"GASTO"}).lean(),rawAntes=await db.collection(T.collection.collectionName).findOne({_id:gasto._id},{raw:true}),aplicar=require(root+"services/compensarMovimientoPersonal.service").crearAplicador();
 const base={usuarioId:String(u),movimientoId:String(gasto._id)},correccion={...base,tipo:"CORRECCION",cambios:{montoMinor:800},idempotencyKey:crypto.randomUUID()};await aplicar(correccion);
 const anulacion=await aplicar({...base,tipo:"ANULACION",idempotencyKey:crypto.randomUUID()}),restaurar={...base,tipo:"RESTAURACION",anulacionHash:anulacion.hashActual,idempotencyKey:crypto.randomUUID()};await aplicar(restaurar);
 assert.deepEqual(await db.collection(T.collection.collectionName).findOne({_id:gasto._id},{raw:true}),rawAntes);
 const Prestamo=require(root+"services/creacionPrestamoRecuperablePersonal.service"),pk="prestamo_"+crypto.randomUUID(),ps={confirmacion:true,direccion:"POR_COBRAR",origenCuentaPorCobrar:"PRESTAMO",contraparte:"Persona de ensayo",concepto:"Préstamo de respaldo",principalMinor:500,fechaInicio:fecha.toISOString(),fechaVencimiento:null,cuentaId:String(cuenta._id)},prestamo=await Prestamo.crear(u,pk,ps);
 const Alta=require(root+"services/creacionCuentaRecuperablePersonal.service"),sol=(nombre,tipo,saldoMinor)=>({confirmacion:true,nombre,tipo,moneda:"COP",saldoMinor,saldoVerificado:true,fechaSaldo:new Date(ahora-120000).toISOString()});
 const ahorro=await Alta.crear(u,"cuenta_"+crypto.randomUUID(),sol("AHORRO RESPALDO","AHORROS",5000)),ajena=await Alta.crear(otro,"cuenta_"+crypto.randomUUID(),sol("CUENTA OTRO USUARIO","EFECTIVO",700));
 const Pat=require(root+"services/patrimonioPersonal.service"),transferencia={origenId:String(cuenta._id),destinoId:String(ahorro.cuenta._id),montoMinor:1000,externalId:crypto.randomUUID()};await Pat.transferir(u,transferencia);
 const Meta=require(root+"services/creacionMetaRecuperablePersonal.service"),mk="meta_"+crypto.randomUUID(),ms={nombre:"Meta declarada de respaldo",objetivo:100000,acumulado:2500,fechaObjetivo:null,confirmacion:true},meta=await Meta.crear(u,mk,ms);
 const cuotasRecurrentes=await require("./muestraRespaldoCuotas").sembrarCuotas(db);
 const patrimonio=await require("./muestraRespaldoPatrimonio").sembrarPatrimonio(db);
 const historicos=await require("./muestraRespaldoHistoricos").sembrarHistoricos(db);
 const patrimonioHistorico=await require("./muestraRespaldoPatrimonioHistorico").sembrarPatrimonioHistorico(db);
 const pagosPrestamo=await require("./muestraRespaldoPagosPrestamo").sembrarPagosPrestamo(db);
 const conciliaciones=await require("./muestraRespaldoConciliaciones").sembrarConciliaciones(db);
 const vinculos=await require("./muestraRespaldoVinculos").sembrarVinculos(db);
 const ledgerV81=await require("./muestraRespaldoLedgerV81").sembrarLedgerV81(db);
 const restitucionesV81=await require("./restitucionLedgerV81Autorizada").sembrarRestitucionesV81(db);
 const modelos=require(root+"services/respaldoFinancieroPersonal.service").COLECCIONES;
 const capturar=async()=>{const salida=[];for(const nombre of modelos){const rows=await db.collection(nombre).find({},{raw:true}).sort({_id:1}).toArray();salida.push({nombre,documentos:rows.map(b=>b.toString("base64"))});}return salida;};
 const antes=await capturar();
 // Reintentos confirmados no duplican efectos ni sustituyen originales, incluidos los dos propietarios.
 await aplicar(restaurar);assert.equal((await Prestamo.crear(u,pk,ps)).duplicado,true);assert.equal((await Pat.transferir(u,transferencia)).duplicado,true);assert.equal((await Meta.crear(u,mk,ms)).duplicado,true);assert.deepEqual(await capturar(),antes);
 return{usuarioId:String(u),otroId:String(otro),gastoId:String(gasto._id),cuentaId:String(cuenta._id),ahorroId:String(ahorro.cuenta._id),cuentaAjenaId:String(ajena.cuenta._id),prestamoId:String(prestamo.prestamo._id),metaId:String(meta.meta._id),originalGasto:rawAntes.toString("base64"),originales:antes,cuotasRecurrentes,patrimonio,historicos,patrimonioHistorico,pagosPrestamo,conciliaciones,vinculos,ledgerV81,restitucionesV81};
}
function verificarMuestra(payload,m){
 const resumen=verificarBsonMuestra(payload,m.originales),filas=nombre=>payload.colecciones.find(c=>c.nombre===nombre).documentos.map(raw=>BSON.deserialize(Buffer.from(raw,"base64"))),porId=(nombre,id)=>filas(nombre).find(x=>String(x._id)===id);
 const gasto=porId(T.collection.collectionName,m.gastoId);assert.equal(BSON.serialize(gasto).toString("base64"),m.originalGasto);assert.equal(gasto.montoMinor,1000);
 const eventos=require(root+"services/bytesCompensacionPersonal.service").prepararCadenaBson(filas(E.collection.collectionName).filter(x=>x.usuarioId===m.usuarioId).sort((a,b)=>a.secuencia-b.secuencia)),Ev=require(root+"services/eventoCompensatorioPersonal.service");assert.equal(eventos.length,3);assert.equal(Ev.verificarCadena(eventos,{prevHash:"0".repeat(64)}),true);
 const vigente=require(root+"services/estadoCompensadoPersonal.service").vigente(Ev.originalDesdeFuente(gasto),eventos);assert.equal(vigente.anulado,false);assert.equal(vigente.actual.montoMinor,800);
 const cuentas=filas(C.collection.collectionName),c=porId(C.collection.collectionName,m.cuentaId),a=porId(C.collection.collectionName,m.ahorroId),otra=porId(C.collection.collectionName,m.cuentaAjenaId);assert.equal(String(c.usuarioId),m.usuarioId);assert.equal(String(a.usuarioId),m.usuarioId);assert.equal(String(otra.usuarioId),m.otroId);assert.equal(c.saldoMinor,9600);assert.equal(a.saldoMinor,6000);assert.equal(otra.saldoMinor,700);assert.equal([c,a,otra].reduce((s,x)=>s+BigInt(x.saldoMinor),0n),16300n);
 const P=require(root+"models/prestamoPersonal.model"),M=require(root+"models/meta.model"),I=require(root+"models/identidadPersonal.model"),Cursor=require(root+"models/CursorCompensacionPersonal");assert.equal(porId(P.collection.collectionName,m.prestamoId).saldoMinor,500);assert.equal(porId(M.collection.collectionName,m.metaId).acumulado,2500);assert.equal(filas(I.collection.collectionName).length,18);assert.equal(porId(Cursor.collection.collectionName,m.usuarioId).hashActual,eventos.at(-1).hashActual);
 const adicionales=require("./muestraRespaldoCuotas").verificarCuotas(filas,m.cuotasRecurrentes);assert.equal(cuentas.length,11);assert.equal(cuentas.reduce((s,x)=>s+BigInt(x.saldoMinor),0n),41566n);
 const patrimoniales=require("./muestraRespaldoPatrimonio").verificarPatrimonio(filas,m.patrimonio);
 const migracion=require("./muestraRespaldoHistoricos").verificarHistoricos(filas,m.historicos);
 const patrimonioMigrado=require("./muestraRespaldoPatrimonioHistorico").verificarPatrimonioHistorico(filas,m.patrimonioHistorico);
 const pagosRecuperados=require("./muestraRespaldoPagosPrestamo").verificarPagosPrestamo(filas,m.pagosPrestamo);
 const cajaConciliada=require("./muestraRespaldoConciliaciones").verificarConciliaciones(filas,m.conciliaciones);
 const historicosVinculados=require("./muestraRespaldoVinculos").verificarVinculos(filas,m.vinculos);
 const ledgerRecuperado=require("./muestraRespaldoLedgerV81").verificarLedgerV81(filas,m.ledgerV81);
 const restitucionRecuperada=require("./restitucionLedgerV81Autorizada").verificarRestitucionesV81(filas,m.restitucionesV81);
 return{...resumen,...restitucionRecuperada,...ledgerRecuperado,...historicosVinculados,...cajaConciliada,...pagosRecuperados,...adicionales,...patrimoniales,...migracion,...patrimonioMigrado,propietarios:18,compensaciones:15,saldoCuentasMinor:"41566",estadoGastoMinor:800,anulado:false,autorizaOperar:false};
}
module.exports={sembrarMuestra,verificarMuestra,verificarBsonMuestra};
