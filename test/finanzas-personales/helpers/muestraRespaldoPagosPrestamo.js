"use strict";
// Solo la base efímera autenticada que prepara el ensayo completo. No abre conexiones.
const assert=require("node:assert/strict"),mongoose=require("mongoose"),crypto=require("node:crypto"),{BSON}=mongoose.mongo,root="../../../modules/finanzas-personales/";
const C=require(root+"models/cuentaFinanciera.model"),P=require(root+"models/prestamoPersonal.model"),T=require(root+"models/TransaccionPersonal"),E=require(root+"models/EventoCompensatorioPersonal"),G=require(root+"models/CursorCompensacionPersonal"),I=require(root+"models/imputacionPagoPersonal.model"),O=require(root+"models/outboxPersonal.model");
const Ciclo=require(root+"services/cicloPagoPrestamoPersonal.service"),Imputar=require(root+"services/imputacionPagoPersonal.service");
async function sembrarPagosPrestamo(db){
 const u=new mongoose.Types.ObjectId(),now=Date.now(),ancla=new Date(now-120000),H=require(root+"services/homePersonal.service"),Cal=require(root+"services/calendarioIngresoPersonal.service"),Pat=require(root+"services/patrimonioPersonal.service"),Rev=require(root+"services/reversionCuotaCreditoPersonal.service");
 await require(root+"models/identidadPersonal.model").create({_id:u,email:crypto.randomUUID()+"@example.test",nombre:"Pagos de préstamo sintéticos",passwordHash:"NO_ES_CREDENCIAL_REAL"});
 const c=await C.create({usuarioId:u,nombre:"CAJA PAGOS RESPALDO",tipo:"EFECTIVO",saldoMinor:1000,saldoAnclaMinor:1000,saldoAnclaEn:ancla,saldoVerificadoEn:ancla,origenSaldo:"USUARIO",requiereReconciliacion:false}),p=H._fechas.partesColombia(new Date(now+10*86400000)),k="cal_ingreso_"+crypto.randomUUID();
 await Cal.aplicar(u,Cal.idCreacion(u,k),k,{accion:"CREAR",versionEsperada:0,confirmacion:true,motivo:"Calendario sintético de respaldo",datos:{concepto:"Ingreso previsto",montoMinor:5000,diaMes:p.d,fechaProxima:[p.y,String(p.m).padStart(2,"0"),String(p.d).padStart(2,"0")].join("-")}});
 const base={usuarioId:u,direccion:"POR_PAGAR",estado:"ACTIVO",contraparte:"Ensayo",concepto:"Préstamo de respaldo",principalMinor:1000,saldoMinor:1000,cuotaMinor:200,periodicidad:"MENSUAL",periodicidadConfirmada:true,tasaMensualPct:0,tasaConfirmada:true,numeroCuotas:3,fechaInicio:ancla,fechaVencimiento:new Date(now+2*86400000)};
 const foto=async()=>{const salida=[];for(const M of [C,P,T,E,G,I,O]){const filtro=M===G?{_id:String(u)}:M===E?{usuarioId:String(u)}:{usuarioId:u};salida.push((await db.collection(M.collection.collectionName).find(filtro,{raw:true}).sort({_id:1}).toArray()).map(b=>b.toString("base64")));}return salida;},pagos=[];
 for(const modo of ["CUENTA","HISTORICO"]){
  const deuda=await P.create({...base,concepto:base.concepto+" "+modo}),datos={prestamoId:deuda._id,cuentaId:modo==="CUENTA"?c._id:null,numeroCuota:1,montoPagadoRealMinor:100,externalId:crypto.randomUUID(),modo},pago=await Pat.pagarCuotaCredito(u,datos),id=String(pago.transaccion._id),original=await db.collection(T.collection.collectionName).findOne({_id:pago.transaccion._id},{raw:true});
  const anulada=await Rev.deshacer(u,deuda._id,{movimientoId:id,idempotencyKey:"anular_"+crypto.randomUUID()}),sol={movimientoId:id,anulacionHash:anulada.compensacion.hashActual,idempotencyKey:"restaurar_"+crypto.randomUUID()},antes=await foto();
  assert.equal((await P.findById(deuda._id).lean()).saldoMinor,1000);
  await assert.rejects(Rev.restaurar(new mongoose.Types.ObjectId(),deuda._id,sol),e=>e.statusCode===404);
  await assert.rejects(Rev.restaurar(u,deuda._id,{...sol,anulacionHash:"0".repeat(64)}),e=>e.statusCode===409);assert.deepEqual(await foto(),antes);
  await Rev.restaurar(u,deuda._id,sol);const despues=await foto();assert.equal((await Rev.restaurar(u,deuda._id,sol)).duplicado,true);assert.deepEqual(await foto(),despues);
  assert.deepEqual(await db.collection(T.collection.collectionName).findOne({_id:pago.transaccion._id},{raw:true}),original);
  pagos.push({modo,prestamoId:String(deuda._id),pagoId:id,original:original.toString("base64")});
 }
 const deuda=await P.create({...base,concepto:"Pago legado con decisión explícita",saldoMinor:900}),f=await T.create({usuarioId:u,prestamoId:deuda._id,tipo:"PAGO_DEUDA",montoMinor:100,montoPagadoRealMinor:100,impactoCaja:false,fecha:new Date(now-1000),concepto:"Fuente histórica conservada",categoria:"OTROS",descripcion:"Cuota 1 confirmada",medioPago:"OTRO"}),original=await db.collection(T.collection.collectionName).findOne({_id:f._id},{raw:true});
 assert.equal((await H.obtener(u,new Date())).asesor.disponibleHoyMinor,null);
 const vista=await Imputar.consultar(u,deuda._id),vivo=vista.pagos.find(x=>x.movimientoId===String(f._id)),sol={movimientoId:String(f._id),tratamiento:"APLICAR",revisionEsperada:vista.revision,fuenteHashEsperado:vivo.fuenteHash,eventoEsperado:vivo.eventoEsperado,contextoEsperado:vista.contexto,confirmacion:true,motivo:"Ciclo y fuente revisados en el ensayo"},clave="imputar_"+crypto.randomUUID();
 assert.equal((await Imputar.aplicar(u,deuda._id,sol,clave)).deltaCajaMinor,0);const antes=await foto();assert.equal((await Imputar.aplicar(u,deuda._id,sol,clave)).duplicado,true);assert.deepEqual(await foto(),antes);assert.deepEqual(await db.collection(T.collection.collectionName).findOne({_id:f._id},{raw:true}),original);
 const h=await H.obtener(u,new Date());assert.deepEqual(h.asesor.pagosPrestamoSinImputar,[]);assert.equal(h.asesor.disponibleHoyMinor,510);assert.equal((await C.findById(c._id).lean()).saldoMinor,900);
 return{usuarioId:String(u),cuentaId:String(c._id),pagos,legado:{prestamoId:String(deuda._id),pagoId:String(f._id),original:original.toString("base64")},disponibleHoyMinor:510};
}
function verificarPagosPrestamo(filas,m){
 const id=(M,x)=>filas(M.collection.collectionName).find(d=>String(d._id)===x),propios=M=>filas(M.collection.collectionName).filter(d=>String(d.usuarioId)===m.usuarioId),Ev=require(root+"services/eventoCompensatorioPersonal.service"),eventos=require(root+"services/bytesCompensacionPersonal.service").prepararCadenaBson(propios(E).sort((a,b)=>a.secuencia-b.secuencia));
 assert.equal(eventos.length,4);assert.equal(Ev.verificarCadena(eventos,{prevHash:"0".repeat(64)}),true);assert.equal(id(G,m.usuarioId).hashActual,eventos.at(-1).hashActual);assert.equal(id(C,m.cuentaId).saldoMinor,900);
 const deudas=propios(P),fuentes=propios(T);assert.equal(deudas.length,3);assert.equal(fuentes.length,3);const decisiones=new Map();
 for(const dato of [...m.pagos,m.legado]){
  const f=id(T,dato.pagoId),p=id(P,dato.prestamoId);assert.equal(String(p.usuarioId),m.usuarioId);assert.equal(p.saldoMinor,900);assert.equal(BSON.serialize(f).toString("base64"),dato.original);
  const mapa=Imputar.verificar(propios(I).filter(e=>String(e.prestamoId)===dato.prestamoId).sort((a,b)=>a.secuencia-b.secuencia),p);for(const [k,v]of mapa)decisiones.set(k,v);
  if(dato.modo){assert.ok(Ciclo.verificar(f));assert.equal(Ciclo.coincide(f,p),true);assert.equal(f.impactoCaja,dato.modo==="CUENTA");const historia=eventos.filter(e=>e.movimientoId===dato.pagoId);assert.deepEqual(historia.map(e=>e.tipo),["ANULACION","RESTAURACION"]);assert.equal(historia[1].deltaCajaMinor,dato.modo==="CUENTA"?"-100":"0");assert.equal(require(root+"services/estadoCompensadoPersonal.service").vigente(Ev.originalDesdeFuente(f),historia).anulado,false);}
  else{assert.equal(Object.hasOwn(f,"cicloCuota"),false);assert.equal(f.impactoCaja,false);assert.equal(mapa.get(dato.pagoId).solicitud.tratamiento,"APLICAR");}
 }
 const r=Ciclo.resolver(m.usuarioId,fuentes,deudas,new Date(),decisiones);assert.deepEqual(r.pendientes,[]);assert.equal(r.movimientosAplicados.length,3);for(const p of deudas)assert.equal(r.pagosPorDeuda.get(String(p._id)),100);
 assert.equal(propios(I).length,1);return{pagosPrestamoConCaja:1,pagosPrestamoHistoricos:1,pagosLegadosImputados:1,compensacionesPrestamo:4,cajaPagosPrestamoMinor:900,disponibleHoyPrestamosMinor:m.disponibleHoyMinor};
}
module.exports={sembrarPagosPrestamo,verificarPagosPrestamo};
