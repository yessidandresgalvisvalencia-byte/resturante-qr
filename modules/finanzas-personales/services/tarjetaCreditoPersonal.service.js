"use strict";
const crypto=require("crypto"),mongoose=require("mongoose");
const Deuda=require("../models/DeudaPersonal"),Cuenta=require("../models/cuentaFinanciera.model"),Transaccion=require("../models/TransaccionPersonal"),Outbox=require("../models/outboxPersonal.model");
const {copiarSolicitudCaja}=require("./copiaSolicitudCajaPersonal.service"),{serializarEscrituraFuente}=require("./proteccionOriginalCompensadoPersonal.service"),{filtroSaldoSeguro}=require("./limitesSaldoPersonal.service");
const falla=(m,c=409)=>Object.assign(new Error(m),{statusCode:c}),MAX=BigInt(Number.MAX_SAFE_INTEGER);
function validarMonto(n){if(!Number.isSafeInteger(n)||n<=0)throw falla("montoMinor debe ser entero positivo exacto",400);}
function entrada(usuarioId,solicitud,pago){
 const copia=copiarSolicitudCaja(usuarioId,solicitud);usuarioId=copia.usuarioId;solicitud=copia.input;
 const {deudaId,montoMinor,concepto=pago?"Pago tarjeta de crédito":undefined,categoria="Gastos variables",cuenta="EFECTIVO",fecha=new Date()}=solicitud;
 if(!mongoose.isObjectIdOrHexString(usuarioId)||!mongoose.isObjectIdOrHexString(deudaId)||Object.keys(solicitud).some(k=>!["deudaId","montoMinor","concepto","categoria","cuenta","fecha"].includes(k)))throw falla("Identidad o solicitud de tarjeta inválida",400);
 validarMonto(montoMinor);
 const texto=(v,max)=>typeof v==="string"&&v===v.trim()&&v.length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
 if(!texto(concepto,140)||!texto(categoria,80)||!texto(cuenta,100))throw falla("Revisa concepto, categoría y cuenta de la operación",422);
 const fechaValida=fecha instanceof Date||typeof fecha==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(fecha)&&Number.isFinite(+new Date(fecha))&&new Date(fecha).toISOString()===fecha;
 const momento=fechaValida?new Date(fecha):null;if(!momento||!Number.isFinite(+momento)||+momento>Date.now())throw falla("Fecha de tarjeta inválida o futura",400);
 return{usuarioId:String(usuarioId),deudaId:String(deudaId),montoMinor,concepto,categoria,cuenta,fecha:momento};
}
function validarTarjeta(t){
 if(t.moneda!=="COP"||t.activa!==true||t.tipo!=="TARJETA_CREDITO"||![t.saldoMinor,t.cupoTotalMinor,t.cupoDisponibleMinor].every(Number.isSafeInteger)||t.saldoMinor<0||t.cupoTotalMinor<=0||t.cupoDisponibleMinor<0||t.cupoDisponibleMinor>t.cupoTotalMinor)throw falla("Saldo o cupo de tarjeta no verificable; requiere revisión");
}
async function comprar(usuarioId,solicitud,{session:externa}={}){
 const d=entrada(usuarioId,solicitud,false);if(externa&&(typeof externa.inTransaction!=="function"||externa.inTransaction()!==true))throw falla("Transacción externa activa requerida");const session=externa||await mongoose.startSession();let tx,eventoId;
 try{const ejecutar=async()=>{
  await serializarEscrituraFuente(d.usuarioId,session);
  const tarjeta=await Deuda.findOne({_id:d.deudaId,usuarioId:d.usuarioId,tipo:"TARJETA_CREDITO",activa:true}).session(session);
  if(!tarjeta)throw falla("Tarjeta no encontrada",404);validarTarjeta(tarjeta);
  if(tarjeta.cupoDisponibleMinor<d.montoMinor)throw falla("Cupo insuficiente");
  const saldo=BigInt(tarjeta.saldoMinor)+BigInt(d.montoMinor);if(saldo>MAX)throw falla("El saldo de tarjeta excede el rango exacto");
  tarjeta.saldoMinor=Number(saldo);tarjeta.cupoDisponibleMinor=Number(BigInt(tarjeta.cupoDisponibleMinor)-BigInt(d.montoMinor));await tarjeta.save({session});
  [tx]=await Transaccion.create([{usuarioId:d.usuarioId,tipo:"GASTO",montoMinor:d.montoMinor,moneda:"COP",impactoCaja:false,concepto:d.concepto,categoria:d.categoria,cuenta:"TARJETA:"+tarjeta._id,medioPago:"CREDITO",fecha:d.fecha,origen:"SISTEMA",descripcion:"Compra a crédito; aumenta pasivo y no reduce caja"}],{session});
  const [evento]=await Outbox.create([{usuarioId:d.usuarioId,eventId:crypto.randomUUID(),eventName:"GASTO_REGISTRADO",aggregateId:tx._id,payload:{transaccionId:String(tx._id),deudaId:String(tarjeta._id),tipo:"GASTO",medioPago:"CREDITO",montoMinor:d.montoMinor,fecha:tx.fecha}}],{session});eventoId=evento._id;
 };if(externa)await ejecutar();else await session.withTransaction(ejecutar,{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});return externa?{transaccion:tx,outboxId:eventoId}:tx;}finally{if(!externa)await session.endSession();}
}
async function pagar(usuarioId,solicitud,{session:externa}={}){
 const d=entrada(usuarioId,solicitud,true);if(externa&&(typeof externa.inTransaction!=="function"||externa.inTransaction()!==true))throw falla("Transacción externa activa requerida");const session=externa||await mongoose.startSession();let tx,eventoId;
 try{const ejecutar=async()=>{
  await serializarEscrituraFuente(d.usuarioId,session);
  const tarjeta=await Deuda.findOne({_id:d.deudaId,usuarioId:d.usuarioId,tipo:"TARJETA_CREDITO",activa:true,saldoMinor:{$gt:0}}).session(session);
  if(!tarjeta)throw falla("Tarjeta no encontrada o sin saldo",404);validarTarjeta(tarjeta);
  if(d.montoMinor>tarjeta.saldoMinor)throw falla("El pago supera el saldo de la tarjeta");
  const candidatas=await Cuenta.find({usuarioId:d.usuarioId,nombre:d.cuenta,activa:true,moneda:"COP"}).limit(2).maxTimeMS(5000).session(session).lean();
  if(candidatas.length!==1)throw falla("La cuenta de pago no está identificada de forma única; revisa su conciliación");
  const c=candidatas[0];if(!Number.isSafeInteger(c.saldoMinor)||c.saldoMinor<d.montoMinor)throw falla("Saldo de caja insuficiente o no verificable");
  if(c.saldoAnclaEn!=null&&(!(c.saldoAnclaEn instanceof Date)||!Number.isFinite(+c.saldoAnclaEn)||+d.fecha<=+c.saldoAnclaEn))throw falla("El pago debe ser posterior al ancla de la cuenta; revisa la fecha");
  const limites=filtroSaldoSeguro(-d.montoMinor),caja=await Cuenta.findOneAndUpdate({_id:c._id,usuarioId:d.usuarioId,activa:true,moneda:"COP",saldoMinor:{...limites.saldoMinor,$eq:c.saldoMinor}},{$inc:{saldoMinor:-d.montoMinor}},{new:true,session});
  if(!caja)throw falla("La caja cambió o no permite el pago; revisa antes de repetir");
  tarjeta.saldoMinor=Number(BigInt(tarjeta.saldoMinor)-BigInt(d.montoMinor));const cupo=BigInt(tarjeta.cupoDisponibleMinor)+BigInt(d.montoMinor);tarjeta.cupoDisponibleMinor=Number(cupo>BigInt(tarjeta.cupoTotalMinor)?BigInt(tarjeta.cupoTotalMinor):cupo);await tarjeta.save({session});
  [tx]=await Transaccion.create([{usuarioId:d.usuarioId,tipo:"PAGO_DEUDA",montoMinor:d.montoMinor,moneda:"COP",impactoCaja:true,cuentaId:caja._id,concepto:d.concepto,categoria:"Deuda",cuenta:d.cuenta,medioPago:"DEBITO",fecha:d.fecha,origen:"SISTEMA",descripcion:"Pago de tarjeta; reduce caja y pasivo"}],{session});
  const [evento]=await Outbox.create([{usuarioId:d.usuarioId,eventId:crypto.randomUUID(),eventName:"PAGO_DEUDA",aggregateId:tx._id,payload:{transaccionId:String(tx._id),deudaId:String(tarjeta._id),tipo:"PAGO_DEUDA",montoMinor:d.montoMinor,fecha:tx.fecha}}],{session});eventoId=evento._id;
 };if(externa)await ejecutar();else await session.withTransaction(ejecutar,{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});return externa?{transaccion:tx,outboxId:eventoId}:tx;}finally{if(!externa)await session.endSession();}
}
async function listar(usuarioId){usuarioId=copiarSolicitudCaja(usuarioId,{}).usuarioId;if(!mongoose.isObjectIdOrHexString(usuarioId))throw falla("Usuario inválido",400);const xs=await Deuda.find({usuarioId,tipo:"TARJETA_CREDITO",activa:true,moneda:"COP"}).sort({nombre:1,_id:1}).limit(101).maxTimeMS(5000).lean();if(xs.length>100)throw falla("Demasiadas tarjetas para revisar",503);for(const x of xs){validarTarjeta(x);if(String(x.usuarioId)!==String(usuarioId)||!mongoose.isObjectIdOrHexString(x._id))throw falla("Identidad de tarjeta no verificable");if(typeof x.nombre!=="string"||!x.nombre.trim()||x.nombre.length>100)throw falla("Tarjeta sin nombre verificable");}return xs.map(x=>({id:String(x._id),nombre:x.nombre,saldoMinor:x.saldoMinor,cupoTotalMinor:x.cupoTotalMinor,cupoDisponibleMinor:x.cupoDisponibleMinor}));}
function pagoExigible(tarjeta){if(!tarjeta||tarjeta.tipo!=="TARJETA_CREDITO"||!tarjeta.activa||tarjeta.saldoMinor<=0)return 0;const minimo=Number(tarjeta.pagoMinimoMinor||0);return Math.min(tarjeta.saldoMinor,minimo>0?minimo:tarjeta.saldoMinor);}
module.exports={comprar,pagar,pagoExigible,entrada,listar};
