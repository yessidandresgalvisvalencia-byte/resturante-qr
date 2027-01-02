"use strict";
const mongoose=require("mongoose");
const {copiarSolicitudCaja}=require("./copiaSolicitudCajaPersonal.service");
const {serializarEscrituraFuente}=require("./proteccionOriginalCompensadoPersonal.service");
const {filtroSaldoSeguro}=require("./limitesSaldoPersonal.service");
const {consultarCaja,consultarPeriodo}=require("./consultaCompensadaPersonal.service");const Cuenta=require("../models/cuentaFinanciera.model");const Activo=require("../models/ActivoPatrimonial");const Prestamo=require("../models/prestamoPersonal.model");const Transaccion=require("../models/TransaccionPersonal");const Outbox=require("../models/outboxPersonal.model");const crypto=require("crypto");
function fechaContableValidaPersonal(fecha){
 return fecha instanceof Date&&Number.isFinite(fecha.getTime())&&fecha.getTime()<=Date.now();
}
function exigirCuentasCopPatrimonio(cuentas){
 if(!Array.isArray(cuentas))throw new TypeError("Cuentas patrimoniales inválidas");
 for(const cuenta of cuentas){
  if(cuenta?.moneda!=="COP"||cuenta.activa!==true)
   throw Object.assign(new Error("Cuenta sin moneda COP o inactiva; requiere conciliación"),{statusCode:409});
 }
 return true;
}
function evaluarIntegridadAnclasPersonales(cuentas){
 if(!Array.isArray(cuentas))throw new TypeError("Cuentas de patrimonio inválidas");
 const cuentasVerificadas=cuentas.filter(x=>x&&
  fechaContableValidaPersonal(x.saldoVerificadoEn)&&
  x.requiereReconciliacion===false&&Number.isSafeInteger(x.saldoMinor));
 const cuentasAncladas=cuentas.filter(x=>x&&
  Number.isSafeInteger(x.saldoAnclaMinor)&&
  fechaContableValidaPersonal(x.saldoAnclaEn)&&
  x.requiereReconciliacion===false);
 const anclaCompleta=cuentas.length>0&&cuentasAncladas.length===cuentas.length;
 // No certificar un saldo con una verificación anterior a la última ancla.
 // La reconciliación real escribe ambas marcas en el mismo instante.
 const fechasCoherentes=cuentas.every(x=>x&&
  fechaContableValidaPersonal(x.saldoVerificadoEn)&&
  fechaContableValidaPersonal(x.saldoAnclaEn)&&
  x.saldoVerificadoEn.getTime()>=x.saldoAnclaEn.getTime());
 const saldoVerificado=anclaCompleta&&cuentasVerificadas.length===cuentas.length&&fechasCoherentes;
 return {cuentasVerificadas,cuentasAncladas,anclaCompleta,saldoVerificado};
}
function exigirMovimientosActivosCopPatrimonio(movimientos){
 if(!Array.isArray(movimientos))throw new TypeError("Historial financiero inválido");
 for(const m of movimientos){
  // Documentos históricos pueden omitir campos que el esquema define por defecto.
  // Nunca aceptar un estado o moneda explícitamente inconsistente.
  if(!m||(m.estado!==undefined&&m.estado!=="ACTIVA")||(m.moneda!==undefined&&m.moneda!=="COP"))
   throw Object.assign(new Error("Movimiento con estado o moneda inconsistente; requiere conciliación"),{statusCode:409});
 }
 return true;
}
function exigirFechasCajaNoFuturasPatrimonio(movimientos){
 if(!Array.isArray(movimientos))throw new TypeError("Movimientos patrimoniales inválidos");
 const ahora=Date.now();
 for(const movimiento of movimientos){
  const fecha=movimiento?.fecha==null?null:new Date(movimiento.fecha);
  if(!fecha||!Number.isFinite(fecha.getTime())||fecha.getTime()>ahora)
   throw Object.assign(new Error("Movimiento de caja sin fecha válida o fechado en el futuro; requiere conciliación"),{statusCode:409});
 }
 return true;
}
function exigirMovimientosUnicosPatrimonio(movimientos,{exigirId=false}={}){
 if(!Array.isArray(movimientos))throw new TypeError("Movimientos patrimoniales inválidos");
 const vistos=new Set();
 for(const movimiento of movimientos){
  const id=movimiento?._id;
  if(id==null){
   if(exigirId)throw Object.assign(new Error("Movimiento sin identidad; requiere conciliación"),{statusCode:409});
   continue;
  }
  if(!mongoose.isValidObjectId(id)||vistos.has(String(id)))
   throw Object.assign(new Error("Movimientos duplicados o con identidad inválida; requiere conciliación"),{statusCode:409});
  vistos.add(String(id));
 }
 return true;
}
function saldoCuentasDesdeAnclas(cuentas,movimientos){
 if(!Array.isArray(cuentas)||!Array.isArray(movimientos))throw new TypeError("Datos de cuentas inválidos");
 exigirMovimientosUnicosPatrimonio(movimientos);
 // El nombre libre no prueba pertenencia: un huérfano posterior a cualquier
 // ancla podría alterar la caja de una cuenta, aunque su etiqueta no coincida.
 const anclas=cuentas.map(cuenta=>{
  if(!Number.isSafeInteger(cuenta?.saldoAnclaMinor)||!fechaContableValidaPersonal(cuenta?.saldoAnclaEn))
   throw Object.assign(new Error("Cuenta sin ancla válida"),{statusCode:409});
  return cuenta.saldoAnclaEn.getTime();
 });
 const primeraAncla=anclas.length?Math.min(...anclas):null;
 const idsActivos=new Set(cuentas.map(c=>String(c._id)));
 if(idsActivos.size!==cuentas.length||cuentas.some(c=>!mongoose.isValidObjectId(c?._id)))
  throw Object.assign(new Error("Cuentas de conciliación duplicadas o con identidad inválida"),{statusCode:409});
 for(const movimiento of movimientos){
  if(movimiento?.fecha==null)
   throw Object.assign(new Error("Movimiento sin fecha; requiere conciliación"),{statusCode:409});
  const fecha=new Date(movimiento.fecha);
  if(!Number.isFinite(fecha.getTime()))
   throw Object.assign(new Error("Movimiento con fecha inválida; requiere conciliación"),{statusCode:409});
  if(primeraAncla!==null&&fecha.getTime()>primeraAncla){
   if(movimiento.cuentaId==null)
    throw Object.assign(new Error("Movimiento histórico sin cuentaId; requiere conciliación manual"),{statusCode:409});
   if(!mongoose.isValidObjectId(movimiento.cuentaId)||!idsActivos.has(String(movimiento.cuentaId)))
    throw Object.assign(new Error("Movimiento dirigido a cuenta inactiva, inexistente o no autorizada; requiere conciliación"),{statusCode:409});
  }
 }
 let total=0;
 for(const cuenta of cuentas){
  if(!Number.isSafeInteger(cuenta?.saldoAnclaMinor)||!fechaContableValidaPersonal(cuenta?.saldoAnclaEn))
   throw Object.assign(new Error("Cuenta sin ancla válida"),{statusCode:409});
  const posteriores=[];
  for(const x of movimientos){
   if(x?.fecha==null)
    throw Object.assign(new Error("Movimiento sin fecha; requiere conciliación"),{statusCode:409});
   const fecha=new Date(x.fecha);
   if(!Number.isFinite(fecha.getTime()))
    throw Object.assign(new Error("Movimiento con fecha inválida; requiere conciliación"),{statusCode:409});
   if(x.cuentaId!=null&&String(x.cuentaId)===String(cuenta._id)&&fecha.getTime()===cuenta.saldoAnclaEn.getTime())
    throw Object.assign(new Error("Movimiento simultáneo al ancla; orden contable no verificable"),{statusCode:409});
   if(fecha<=cuenta.saldoAnclaEn)continue;
   if(x.cuentaId!=null&&String(x.cuentaId)===String(cuenta._id))posteriores.push(x);
  }
  const parcial=saldoDesdeAncla(cuenta.saldoAnclaMinor,posteriores);
  if(!Number.isSafeInteger(parcial)||!Number.isSafeInteger(total+parcial))
   throw Object.assign(new Error("Suma patrimonial fuera de rango"),{statusCode:409});
  total+=parcial;
 }
 return total;
}
function saldoDesdeAncla(saldoAnclaMinor,movimientos){
 if(!Number.isSafeInteger(saldoAnclaMinor)||!Array.isArray(movimientos))
  throw Object.assign(new Error("Ancla o movimientos de saldo inválidos"),{statusCode:409});
 let saldo=BigInt(saldoAnclaMinor);
 for(const movimiento of movimientos){
  saldo+=BigInt(deltaCaja(movimiento));
  if(saldo>BigInt(Number.MAX_SAFE_INTEGER)||saldo<BigInt(Number.MIN_SAFE_INTEGER))
   throw Object.assign(new Error("Movimiento excede el rango monetario seguro"),{statusCode:409});
 }
 return Number(saldo);
}
function deltaCaja(x){
 if(!x||!Number.isSafeInteger(x.montoMinor)||x.montoMinor<=0)
  throw Object.assign(new Error("Movimiento sin monto entero positivo; requiere conciliación"),{statusCode:409});
 if(x.impactoCaja===false||(x.tipo==="GASTO"&&x.medioPago==="CREDITO"))return 0;
 if(!["INGRESO","GASTO","PAGO_DEUDA","PRESTAMO_RECIBIDO","PRESTAMO_OTORGADO","COBRO_PRESTAMO"].includes(x.tipo))
  throw Object.assign(new Error("Tipo de movimiento no clasificable para caja"),{statusCode:409});
 if(x.tipo==="PAGO_DEUDA"&&x.montoPagadoRealMinor!=null&&
   (!Number.isSafeInteger(x.montoPagadoRealMinor)||x.montoPagadoRealMinor<=0))
  throw Object.assign(new Error("Pago real de deuda inválido; requiere conciliación"),{statusCode:409});
 return ["INGRESO","PRESTAMO_RECIBIDO","COBRO_PRESTAMO"].includes(x.tipo)?x.montoMinor:
  -(x.tipo==="PAGO_DEUDA"&&x.montoPagadoRealMinor!=null?x.montoPagadoRealMinor:x.montoMinor);
}
function safe(n){
 if(typeof n==="string"){
  if(!/^\d+$/.test(n))throw Object.assign(new Error("Monto inválido"),{statusCode:400});
  const valor=BigInt(n);
  if(valor>BigInt(Number.MAX_SAFE_INTEGER))
   throw Object.assign(new Error("Monto fuera de rango"),{statusCode:400});
  return Number(valor);
 }
 if(typeof n!=="number"||!Number.isSafeInteger(n)||n<0)
  throw Object.assign(new Error("Monto inválido"),{statusCode:400});
 return n;
}
async function crearCuenta(){throw Object.assign(new Error("La apertura requiere confirmación y clave estable; usa el flujo recuperable de cuentas"),{statusCode:409});}
async function reconciliarCuentaBase(usuarioId,{cuentaId,saldoMinor,fecha=new Date(),origenSaldo="USUARIO"},{session:externa}={}){const cuentaCanonica=normalizarIdCuentaTransferencia(cuentaId);const saldo=safe(saldoMinor),momento=new Date(fecha);if(Number.isNaN(momento.getTime())||momento>new Date())throw Object.assign(new Error("Fecha de reconciliación inválida"),{statusCode:400});if(!["USUARIO","OPEN_BANKING","PASARELA"].includes(origenSaldo))throw Object.assign(new Error("Origen de reconciliación inválido"),{statusCode:400});if(externa&&!externa.inTransaction?.())throw new TypeError("Transacción externa activa requerida");const session=externa||await mongoose.startSession();try{let cuenta;const aplicar=async()=>{const transferenciaPosterior=await Outbox.findOne({usuarioId,aggregateType:"TRANSFERENCIA_PROPIA",createdAt:{$gte:momento},$or:[{"payload.origenId":cuentaCanonica},{"payload.destinoId":cuentaCanonica}]}).session(session).lean();if(transferenciaPosterior)throw Object.assign(new Error("La conciliación es anterior a una transferencia de esta cuenta; verifica un saldo posterior"),{statusCode:409});const movimientosCaja=await consultarCaja(usuarioId,{session});const movimientoPosterior=movimientosCaja.find(x=>String(x.cuentaId)===String(cuentaCanonica)&&x.impactoCaja!==false&&new Date(x.fecha)>=momento&&["INGRESO","GASTO","PAGO_DEUDA","PRESTAMO_RECIBIDO","PRESTAMO_OTORGADO","COBRO_PRESTAMO"].includes(x.tipo));if(movimientoPosterior)throw Object.assign(new Error("La conciliación es anterior o simultánea a un movimiento de la cuenta; verifica el saldo posterior"),{statusCode:409});const cuentaAnterior=await Cuenta.findOne({_id:cuentaId,usuarioId,activa:true,moneda:"COP"}).session(session).lean();if(!cuentaAnterior)throw Object.assign(new Error("Cuenta no encontrada"),{statusCode:404});if(cuentaAnterior.saldoAnclaEn&&new Date(cuentaAnterior.saldoAnclaEn).getTime()>=momento.getTime())throw Object.assign(new Error("La conciliación debe ser posterior a la última ancla verificada"),{statusCode:409});cuenta=await Cuenta.findOneAndUpdate({_id:cuentaId,usuarioId,activa:true,moneda:"COP"},{$set:{saldoMinor:saldo,saldoVerificadoEn:momento,saldoAnclaMinor:saldo,saldoAnclaEn:momento,origenSaldo,requiereReconciliacion:false}},{new:true,session,runValidators:true});if(!cuenta)throw Object.assign(new Error("Cuenta no encontrada"),{statusCode:404});await Outbox.create([{usuarioId,eventId:crypto.randomUUID(),eventName:"SALDO_CUENTA_RECONCILIADO",aggregateType:"CUENTA_FINANCIERA_PERSONAL",aggregateId:cuenta._id,payload:{cuentaId:String(cuenta._id),saldoMinor:saldo,saldoAnclaEn:momento.toISOString(),origenSaldo}}],{session});};if(externa)await aplicar();else await session.withTransaction(aplicar,{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});return cuenta;}finally{if(!externa)await session.endSession()}}
async function reconciliarCuenta(usuarioId,datos,opciones={}){
 return require("./conciliacionCuentaPersonal.service").reconciliar(usuarioId,datos,opciones,(u,d,session)=>reconciliarCuentaBase(u,d,{session}));
}
function exigirSaldoCuentaSeguro(cuenta){
 if(!cuenta||!Number.isSafeInteger(cuenta.saldoMinor)||cuenta.saldoMinor<0)
  throw Object.assign(new Error("Saldo de cuenta inválido o fuera del rango monetario seguro"),{statusCode:409});
 return cuenta.saldoMinor;
}
async function crearPrestamo(usuarioId,data,{session:sesionExterna}={}){
 ({usuarioId,input:data}=copiarSolicitudCaja(usuarioId,data));
 if(Object.hasOwn(data,"usuarioId"))throw Object.assign(new Error("El propietario del préstamo lo determina la sesión personal"),{statusCode:400});
 if(sesionExterna&&(typeof sesionExterna.inTransaction!=="function"||sesionExterna.inTransaction()!==true))throw Object.assign(new Error("La creación requiere una transacción activa"),{statusCode:409});
 const principal=safe(data.principalMinor);if(principal<1)throw Object.assign(new Error("El principal debe ser positivo"),{statusCode:400});
 const session=sesionExterna||await mongoose.startSession();let prestamo,transaccionId=null;
 const ejecutar=async()=>{
  await serializarEscrituraFuente(usuarioId,session);
  [prestamo]=await Prestamo.create([{...data,usuarioId,tasaConfirmada:Object.prototype.hasOwnProperty.call(data,"tasaMensualPct"),principalMinor:principal,saldoMinor:principal,cuotaMinor:safe(data.cuotaMinor===undefined?0:data.cuotaMinor)}],{session});
  if(data.cuentaId&&data.direccion==="POR_COBRAR"&&data.origenCuentaPorCobrar!=="PRESTAMO")throw Object.assign(new Error("Una cuenta por cobrar por trabajo u otro concepto no puede registrar salida de efectivo como préstamo"),{statusCode:422});
  if(data.cuentaId){
   const cuentaOriginal=await Cuenta.findOne({_id:data.cuentaId,usuarioId,activa:true,moneda:"COP"}).session(session).lean();
   if(!cuentaOriginal)throw Object.assign(new Error("Cuenta no disponible para el préstamo"),{statusCode:409});exigirSaldoCuentaSeguro(cuentaOriginal);
   const delta=data.direccion==="POR_COBRAR"?-principal:principal;
   const cuenta=await Cuenta.findOneAndUpdate({_id:data.cuentaId,usuarioId,activa:true,moneda:"COP",...require("./limitesSaldoPersonal.service").filtroSaldoSeguro(delta)},{$inc:{saldoMinor:delta}},{new:true,session});
   if(!cuenta)throw Object.assign(new Error("Saldo insuficiente o cuenta inválida"),{statusCode:409});exigirSaldoCuentaSeguro(cuenta);
   const tipo=data.direccion==="POR_COBRAR"?"PRESTAMO_OTORGADO":"PRESTAMO_RECIBIDO";
   const [tx]=await Transaccion.create([{usuarioId,prestamoId:prestamo._id,tipo,montoMinor:principal,concepto:data.concepto||"Préstamo",categoria:"Préstamos",contraparte:data.contraparte,cuenta:cuenta.nombre,cuentaId:cuenta._id,impactoCaja:true,medioPago:"TRANSFERENCIA",fecha:data.fechaInicio,origen:"MANUAL"}],{session});transaccionId=tx._id;
   await Outbox.create([{usuarioId,eventId:crypto.randomUUID(),eventName:"MOVIMIENTO_PATRIMONIAL",aggregateId:tx._id,payload:{transaccionId:String(tx._id),prestamoId:String(prestamo._id),tipo,montoMinor:principal}}],{session});
  }
 };
 try{if(sesionExterna){if(!session.inTransaction())throw Object.assign(new Error("La creación requiere una transacción activa"),{statusCode:409});await ejecutar();return{prestamo,transaccionId};}
  await session.withTransaction(ejecutar,{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});return prestamo;
 }finally{if(!sesionExterna)await session.endSession();}
}
async function cobrarCuentaPorCobrar(usuarioId,solicitud,opciones={}){
 ({usuarioId,input:solicitud}=copiarSolicitudCaja(usuarioId,solicitud));
 const {prestamoId,montoMinor,cuentaId,externalId}=solicitud;
 const Registro=require("./auditoriaRegistroPersonal.service"),Aud=require("../security/contextoAuditoriaRegistroPersonal.service");
 const capturar=opciones.capturarContexto?Aud.resolver(usuarioId,opciones):null;
 const monto=safe(montoMinor);
 if(typeof externalId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(externalId))throw Object.assign(new Error("Referencia de cobro inválida"),{statusCode:400});
 if(monto===0)throw Object.assign(new Error("El pago debe ser mayor a cero"),{statusCode:400});
 const secret=process.env.PERSONAL_IDEMPOTENCY_SECRET;if(!secret)throw new Error("PERSONAL_IDEMPOTENCY_SECRET requerido");const externalIdHash=crypto.createHmac("sha256",secret).update(String(usuarioId)).update(":").update(String(externalId)).digest("hex");
 const session=await mongoose.startSession();
 try{
  let resultado;
  await session.withTransaction(async()=>{
   const existente=await Transaccion.findOne({usuarioId,externalIdHash,estado:{$ne:"ANULADA"}}).select("+auditoriaRegistro").session(session);
   if(existente){Registro.verificar(existente);if(!["COBRO_PRESTAMO","INGRESO"].includes(existente.tipo)||String(existente.prestamoId)!==String(prestamoId)||existente.montoMinor!==monto||(cuentaId&&String(existente.cuentaId)!==String(cuentaId)))throw Object.assign(new Error("Referencia de pago ya utilizada"),{statusCode:409});resultado={transaccion:existente,duplicado:true};return;}
   const original=await Prestamo.findOne({_id:prestamoId,usuarioId,direccion:"POR_COBRAR",estado:{$in:["ACTIVO","VENCIDO"]}}).session(session).lean();
   if(!original)throw Object.assign(new Error("Cuenta por cobrar inexistente o no disponible"),{statusCode:409});
   const tipoCobro=await require("./clasificacionCobroPersonal.service").tipoEnSesion(usuarioId,original,session);
   if(!Number.isSafeInteger(original.principalMinor)||original.principalMinor<=0||!Number.isSafeInteger(original.saldoMinor)||original.saldoMinor<monto||original.saldoMinor>original.principalMinor)throw Object.assign(new Error("Saldo por cobrar no conciliable con su importe original"),{statusCode:409});
   const contexto=capturar?capturar():undefined;
   await serializarEscrituraFuente(usuarioId,session);
   const prestamo=await Prestamo.findOneAndUpdate({_id:prestamoId,usuarioId,direccion:"POR_COBRAR",origenCuentaPorCobrar:original.origenCuentaPorCobrar,estado:{$in:["ACTIVO","VENCIDO"]},saldoMinor:{$gte:monto}},{$inc:{saldoMinor:-monto}},{new:true,session});
   if(!prestamo)throw Object.assign(new Error("Cuenta por cobrar inexistente o saldo insuficiente"),{statusCode:409});
   if(prestamo.saldoMinor===0){prestamo.estado="PAGADO";await prestamo.save({session});}
   let cuenta=cuentaId?await Cuenta.findOne({_id:cuentaId,usuarioId,activa:true}).session(session):await Cuenta.findOne({usuarioId,nombre:"EFECTIVO",activa:true}).session(session);
   if(!cuenta&&!cuentaId){cuenta=await Cuenta.findOneAndUpdate({usuarioId,nombre:"EFECTIVO"},{$setOnInsert:{usuarioId,nombre:"EFECTIVO",tipo:"EFECTIVO",moneda:"COP",saldoMinor:0,activa:true}},{upsert:true,new:true,session,setDefaultsOnInsert:true});}
   if(!cuenta)throw Object.assign(new Error("Cuenta de destino inválida"),{statusCode:404});
   const originalCuenta=await Cuenta.collection.findOne({_id:cuenta._id,usuarioId:cuenta.usuarioId},{session,maxTimeMS:5000});exigirCuentasCopPatrimonio([originalCuenta]);
   if(!Number.isSafeInteger(originalCuenta.saldoMinor)||originalCuenta.saldoMinor<0||BigInt(originalCuenta.saldoMinor)+BigInt(monto)>BigInt(Number.MAX_SAFE_INTEGER))throw Object.assign(new Error("Saldo de destino no conciliable o fuera del rango monetario seguro"),{statusCode:422});
   cuenta=await Cuenta.findOneAndUpdate({_id:cuenta._id,usuarioId,activa:true},{$inc:{saldoMinor:monto}},{new:true,session});

   let datosTx={usuarioId,prestamoId:prestamo._id,tipo:tipoCobro,montoMinor:monto,concepto:("Cobro: "+prestamo.concepto).slice(0,140),categoria:tipoCobro==="INGRESO"?"Trabajo cobrado":"Cuentas por cobrar",contraparte:prestamo.contraparte,cuenta:cuenta.nombre,cuentaId:cuenta._id,medioPago:cuenta.tipo==="EFECTIVO"?"EFECTIVO":"TRANSFERENCIA",fecha:new Date(),origen:"MANUAL",externalIdHash};
   if(contexto){const normalizado=new Transaccion(datosTx).toObject({transform:false});datosTx={...normalizado,...Registro.crear(normalizado,contexto)};}
   const [tx]=await Transaccion.create([datosTx],{session});
   await Outbox.create([{usuarioId,eventId:crypto.randomUUID(),eventName:"MOVIMIENTO_PATRIMONIAL",aggregateId:tx._id,payload:{transaccionId:String(tx._id),prestamoId:String(prestamo._id),tipo:tipoCobro,montoMinor:monto}}],{session});
   resultado={prestamo,transaccion:tx,duplicado:false};
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
  return resultado;
 }catch(error){
  if(error.code===11000||error.hasErrorLabel?.("TransientTransactionError")){
   const existing=await Transaccion.findOne({usuarioId,externalIdHash,estado:{$ne:"ANULADA"}}).select("+auditoriaRegistro");
   if(existing){Registro.verificar(existing);if(["COBRO_PRESTAMO","INGRESO"].includes(existing.tipo)&&String(existing.prestamoId)===String(prestamoId)&&existing.montoMinor===monto&&(!cuentaId||String(existing.cuentaId)===String(cuentaId)))return {transaccion:existing,duplicado:true};throw Object.assign(new Error("Referencia de pago ya utilizada"),{statusCode:409});}
  }
  throw error;
 }finally{await session.endSession();}
}
async function pagarCuotaCredito(usuarioId,{prestamoId,cuentaId=null,numeroCuota,montoPagadoRealMinor,externalId,modo="CUENTA"},opciones={}){
 const Registro=require("./auditoriaRegistroPersonal.service"),Aud=require("../security/contextoAuditoriaRegistroPersonal.service"),capturar=opciones.capturarContexto?Aud.resolver(usuarioId,opciones):null;
 if(!["CUENTA","HISTORICO"].includes(modo)||modo==="CUENTA"&&!cuentaId||modo==="HISTORICO"&&cuentaId)throw Object.assign(new Error("Modo de pago inválido"),{statusCode:422});
 if(!Number.isSafeInteger(montoPagadoRealMinor)||montoPagadoRealMinor<=0)throw Object.assign(new Error("Importe pagado inválido"),{statusCode:422});
 if(!Number.isInteger(numeroCuota)||numeroCuota<1||numeroCuota>600)throw Object.assign(new Error("Número de cuota inválido"),{statusCode:422});
 if(typeof externalId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(externalId))throw Object.assign(new Error("Referencia inválida"),{statusCode:400});
 const secret=process.env.PERSONAL_IDEMPOTENCY_SECRET;if(!secret)throw Error("PERSONAL_IDEMPOTENCY_SECRET requerido");
 const hash=crypto.createHmac("sha256",secret).update(String(usuarioId)+":"+externalId).digest("hex");
 const session=await mongoose.startSession();let resultado;
 try{
  await session.withTransaction(async()=>{
   const previo=await Transaccion.findOne({usuarioId,externalIdHash:hash}).select("+auditoriaRegistro").session(session);
   if(previo){Registro.verificar(previo);if(previo.estado!=="ACTIVA"||await require("../models/EventoCompensatorioPersonal").exists({usuarioId:String(usuarioId),movimientoId:String(previo._id)}).session(session)||previo.tipo!=="PAGO_DEUDA"||String(previo.prestamoId)!==String(prestamoId)||String(previo.cuentaId||"")!==String(cuentaId||"")||previo.impactoCaja===(modo==="HISTORICO")||(previo.montoPagadoRealMinor||previo.montoMinor)!==montoPagadoRealMinor||!previo.descripcion.includes("Cuota "+numeroCuota+" "))throw Object.assign(new Error("Referencia reutilizada"),{statusCode:409});resultado={transaccion:previo,duplicado:true};return;}
   const p=await Prestamo.findOne({_id:prestamoId,usuarioId,direccion:"POR_PAGAR",estado:{$in:["ACTIVO","VENCIDO"]},saldoMinor:{$gt:0},cuotaMinor:{$gt:0},periodicidadConfirmada:true}).session(session);
   if(!p)throw Object.assign(new Error("Crédito sin cuotas confirmadas o ya cancelado"),{statusCode:409});
   if(p.tasaMensualPct>0)throw Object.assign(new Error("Este crédito tiene intereses: antes de registrar una cuota hay que separar capital e intereses para evitar errores contables."),{statusCode:409});
   const cuotaService=require("./reversionCuotaCreditoPersonal.service");
   const {pagos}=cuotaService.validarPagosCredito(p,await cuotaService.pagosCreditoVigentes(usuarioId,p._id,{session}));
   if(!Number.isSafeInteger(p.cuotaMinor)||p.cuotaMinor<1)throw Object.assign(new Error("Cuota del crédito no conciliable"),{statusCode:409});
   if(pagos.some(x=>x.descripcion.startsWith("Cuota "+numeroCuota+" ")))throw Object.assign(new Error("Esta cuota ya está pagada"),{statusCode:409});
   if(numeroCuota!==pagos.length+1)throw Object.assign(new Error("Debes registrar las cuotas en orden"),{statusCode:409});
   const montoBase=Math.min(p.cuotaMinor,p.saldoMinor);const monto=Math.min(montoBase,montoPagadoRealMinor);
   const contexto=capturar?capturar():undefined;
   await serializarEscrituraFuente(usuarioId,session);
   const movimientoId=new mongoose.Types.ObjectId(),fechaPago=new Date(),cicloCuota=require("./cicloPagoPrestamoPersonal.service").crear({_id:movimientoId,usuarioId,prestamoId:p._id,montoMinor:monto,montoPagadoRealMinor,impactoCaja:modo==="CUENTA",fecha:fechaPago},p);
   const cuenta=modo==="CUENTA"?await Cuenta.findOneAndUpdate({_id:cuentaId,usuarioId,activa:true,moneda:"COP",...filtroSaldoSeguro(-montoPagadoRealMinor)},{$inc:{saldoMinor:-montoPagadoRealMinor}},{new:true,session}):null;
   if(modo==="CUENTA"&&(!cuenta||!Number.isSafeInteger(cuenta.saldoMinor)))throw Object.assign(new Error("Cuenta no disponible o fondos insuficientes"),{statusCode:409});
   p.saldoMinor-=monto;if(p.saldoMinor===0){p.estado="PAGADO";p.periodicidadConfirmada=false;}await p.save({session});
   let datosTx={_id:movimientoId,cicloCuota,usuarioId,prestamoId:p._id,cuentaId:cuenta?cuenta._id:null,cuenta:cuenta?cuenta.nombre:"PAGO HISTÓRICO SIN CUENTA",impactoCaja:modo==="CUENTA",tipo:"PAGO_DEUDA",montoMinor:monto,montoPagadoRealMinor,concepto:("Pago cuota "+numeroCuota+" · "+p.concepto).slice(0,140),categoria:"Pago de capital de deuda",descripcion:"Cuota "+numeroCuota+" confirmada"+(modo==="HISTORICO"?" · pendiente de conciliación de origen":""),contraparte:p.contraparte,medioPago:cuenta?(cuenta.tipo==="EFECTIVO"?"EFECTIVO":"TRANSFERENCIA"):"OTRO",fecha:fechaPago,origen:"MANUAL",externalIdHash:hash};
   if(contexto){const normalizado=new Transaccion(datosTx).toObject({transform:false});datosTx={...normalizado,...Registro.crear(normalizado,contexto)};}
   const [tx]=await Transaccion.create([datosTx],{session});
   await Outbox.create([{usuarioId,eventId:crypto.randomUUID(),eventName:"MOVIMIENTO_PATRIMONIAL",aggregateId:tx._id,payload:{transaccionId:String(tx._id),prestamoId:String(p._id),tipo:"PAGO_DEUDA",numeroCuota,montoMinor:monto,montoPagadoRealMinor,impactoCaja:modo==="CUENTA"}}],{session});
   resultado={transaccion:tx,saldoPendienteMinor:p.saldoMinor,duplicado:false};
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
  return resultado;
 }finally{await session.endSession();}
}
async function deshacerUltimaCuotaCredito(usuarioId,prestamoId,solicitud,opciones={}){
 return require("./reversionCuotaCreditoPersonal.service").deshacer(usuarioId,prestamoId,solicitud,opciones);
}
async function corregirPrestamo(usuarioId,prestamoId,cambios,solicitud,opciones={}){
 if(Object.hasOwn(cambios||{},"revisarCobrosTrabajo"))throw Object.assign(new Error("La revisión de cobros requiere su flujo específico"),{statusCode:422});
 return require("./correccionPrestamoPersonal.service").corregir(usuarioId,prestamoId,cambios,solicitud,aplicarCorreccionPrestamo,false,opciones);
}
async function aplicarCorreccionPrestamo(usuarioId,prestamo,cambios,session){
   if(prestamo.estado==="CANCELADO")throw Object.assign(new Error("Un préstamo cancelado requiere revisión manual"),{statusCode:409});
   const pagos=(await consultarPeriodo({usuarioId,desde:"0001-01-01T00:00:00.000Z",hasta:"9999-12-31T23:59:59.999Z"},{session}))
    .filter(x=>String(x.prestamoId)===String(prestamo._id)&&["COBRO_PRESTAMO","INGRESO","PAGO_DEUDA"].includes(x.tipo));
   const abonadoRegistrado=pagos.reduce((s,p)=>s+p.montoMinor,0);
   if(!Number.isSafeInteger(abonadoRegistrado))throw Object.assign(new Error("Abonos fuera de rango"),{statusCode:422});
   const principalAnteriorMinor=prestamo.principalMinor;
   const principal=Object.prototype.hasOwnProperty.call(cambios,"principalMinor")?cambios.principalMinor:prestamo.principalMinor;
   if(principal!==prestamo.principalMinor){
    const abonadoInferido=prestamo.principalMinor-prestamo.saldoMinor;
    if(abonadoInferido<0||abonadoRegistrado!==abonadoInferido)throw Object.assign(new Error("No se puede corregir el valor: los abonos históricos no están completamente conciliados"),{statusCode:409});
    if(principal<abonadoRegistrado)throw Object.assign(new Error("El valor corregido no puede ser menor que lo ya pagado"),{statusCode:422});
    prestamo.principalMinor=principal;
    prestamo.saldoMinor=principal-abonadoRegistrado;
    prestamo.estado=prestamo.saldoMinor===0?"PAGADO":(prestamo.fechaVencimiento&&prestamo.fechaVencimiento<new Date()?"VENCIDO":"ACTIVO");
   }
   if(Object.prototype.hasOwnProperty.call(cambios,"origenCuentaPorCobrar")&&cambios.origenCuentaPorCobrar!==prestamo.origenCuentaPorCobrar){
    if(prestamo.direccion!=="POR_COBRAR")throw Object.assign(new Error("Solo se puede cambiar el origen de cuentas por cobrar"),{statusCode:409});
    const origenNuevo=cambios.origenCuentaPorCobrar;
    const pagosAfectados=pagos.filter(x=>["COBRO_PRESTAMO","INGRESO"].includes(x.tipo));
    const totalPagos=pagosAfectados.reduce((n,x)=>n+x.montoMinor,0);
    if(pagosAfectados.length&&totalPagos!==prestamo.principalMinor-prestamo.saldoMinor)throw Object.assign(new Error("Los cobros históricos no concuerdan con el saldo; requiere auditoría antes de reclasificar"),{statusCode:409});
    if(pagosAfectados.length&&origenNuevo==="OTRO")throw Object.assign(new Error("La categoría OTRO requiere revisión individual de cobros anteriores"),{statusCode:409});
    if(pagosAfectados.length){
     if(principal!==principalAnteriorMinor)throw Object.assign(new Error("Corrige primero el valor del préstamo; luego reclasifica los cobros"),{statusCode:409});
     await require("./reclasificarTrabajoCompensadoPersonal.service").reclasificarOrigenEnSesion(usuarioId,prestamo,origenNuevo,session);
    }
    prestamo.origenCuentaPorCobrar=origenNuevo;
   }
   if(Object.prototype.hasOwnProperty.call(cambios,"periodicidadConfirmada")&&cambios.periodicidadConfirmada===true){
    const frecuencia=cambios.periodicidad||prestamo.periodicidad;
    const monto=cambios.cuotaMinor===undefined?prestamo.cuotaMinor:cambios.cuotaMinor;
    const cuotas=cambios.numeroCuotas===undefined?prestamo.numeroCuotas:cambios.numeroCuotas;
    if(prestamo.direccion!=="POR_PAGAR"||prestamo.saldoMinor<=0||prestamo.estado==="PAGADO")throw Object.assign(new Error("Solo pueden programarse deudas propias pendientes"),{statusCode:422});
    if(!Number.isSafeInteger(monto)||monto<=0||!Number.isInteger(cuotas)||cuotas<1||cuotas>360)throw Object.assign(new Error("Confirma valor, periodicidad y número de cuotas; la fecha no es obligatoria"),{statusCode:422});
   }
   for(const campo of ["contraparte","concepto","cuotaMinor","tasaMensualPct","fechaVencimiento","periodicidad","diaPago","numeroCuotas","periodicidadConfirmada"]){
    if(Object.prototype.hasOwnProperty.call(cambios,campo))prestamo[campo]=cambios[campo];
   }
 return {prestamoId:String(prestamo._id),campos:Object.keys(cambios),pagosRegistrados:pagos.length,principalAnteriorMinor,principalNuevoMinor:prestamo.principalMinor,saldoMinor:prestamo.saldoMinor,estado:prestamo.estado};
}
async function retirarDeudaVisible(usuarioId,prestamoId,solicitud,opciones){
 return require("./retiroDeudaPersonal.service").retirar(usuarioId,prestamoId,solicitud,opciones);
}
function normalizarIdCuentaTransferencia(id){
 const valor=String(id??"");
 if(!/^[0-9a-f]{24}$/i.test(valor))
  throw Object.assign(new Error("Identificador de cuenta inválido"),{statusCode:400});
 return valor.toLowerCase();
}
function validarReplayTransferenciaPersonal(evento,{origenId,destinoId,monto}){
 const p=evento?.payload;
 if(evento?.eventName!=="MOVIMIENTO_PATRIMONIAL"||p?.tipo!=="TRANSFERENCIA_PROPIA"||
    p.origenId!==normalizarIdCuentaTransferencia(origenId)||p.destinoId!==normalizarIdCuentaTransferencia(destinoId)||p.montoMinor!==monto)
  throw Object.assign(new Error("Referencia de transferencia reutilizada con datos diferentes"),{statusCode:409});
 return {duplicado:true,origenId:p.origenId,destinoId:p.destinoId,montoMinor:monto,requiereReconciliacion:true};
}
async function transferir(usuarioId,input,opciones={}){
 const recibos=require("./transferenciaDirectaPersonal.service"),solicitud=recibos.solicitud(usuarioId,input),{origenId,destinoId,montoMinor,externalId}=solicitud;
 const monto=safe(montoMinor),capturar=require("../security/contextoAuditoriaTransferenciaPersonal.service").resolver(usuarioId,opciones);
 const session=await mongoose.startSession();
 try{return await session.withTransaction(async()=>{
   const historial=await recibos.contexto(usuarioId,session),confirmada=historial.find(r=>r.externalId===externalId);
   if(confirmada){if(recibos.digest(confirmada.solicitud)!==recibos.digest(solicitud))throw Object.assign(Error("Referencia de transferencia usada con otros datos"),{statusCode:409});return{duplicado:true,origenId,destinoId,montoMinor:monto,requiereReconciliacion:true,recibo:recibos.resumen(confirmada)};}
   const Cierre=require("./cierreTransferenciaPersonal.service");if((await Cierre.contexto(usuarioId,session,historial)).some(r=>r.externalId===externalId))throw Object.assign(Error("Clave cerrada para otra solicitud; consulta su recibo"),{statusCode:409});
   const secret=process.env.PERSONAL_IDEMPOTENCY_SECRET;if(!secret)throw Object.assign(Error("No se pudo verificar la referencia de transferencia; conserva la solicitud"),{statusCode:503});
   const eventId="fp-transfer-"+crypto.createHmac("sha256",secret).update(String(usuarioId)+":"+externalId).digest("hex");
   const previo=await Outbox.findOne({usuarioId,eventId}).session(session);
   if(previo){if(previo.payload?.registroTransferencia!==undefined)throw Object.assign(Error("Transferencia versionada sin recibo protegido; conserva sus originales"),{statusCode:409});return validarReplayTransferenciaPersonal(previo,{origenId,destinoId,monto});}
   const anterior={origen:await Cuenta.findOne({_id:origenId,usuarioId,activa:true,moneda:"COP"}).session(session).lean(),destino:await Cuenta.findOne({_id:destinoId,usuarioId,activa:true,moneda:"COP"}).session(session).lean()};
   if(!anterior.origen||!anterior.destino)throw Object.assign(Error("Cuentas propias activas requeridas para la transferencia"),{statusCode:409});
   exigirSaldoCuentaSeguro(anterior.origen);exigirSaldoCuentaSeguro(anterior.destino);
   for(const c of [anterior.origen,anterior.destino])await require("./cicloCuentaPersonal.service").verificarCuenta(usuarioId,c,{session});
   const origen=await Cuenta.findOneAndUpdate({_id:origenId,usuarioId,activa:true,moneda:"COP",saldoMinor:{$gte:monto}},{$inc:{saldoMinor:-monto},$set:{requiereReconciliacion:true}},{new:true,session});
   if(!origen)throw Object.assign(Error("Cuenta origen inválida o saldo insuficiente"),{statusCode:409});exigirSaldoCuentaSeguro(origen);
   const destino=await Cuenta.findOneAndUpdate({_id:destinoId,usuarioId,activa:true,moneda:"COP"},{$inc:{saldoMinor:monto},$set:{requiereReconciliacion:true}},{new:true,session});
   if(!destino)throw Object.assign(Error("Cuenta destino inválida"),{statusCode:409});exigirSaldoCuentaSeguro(destino);
   await Outbox.create([{usuarioId,eventId,eventName:"MOVIMIENTO_PATRIMONIAL",aggregateType:"TRANSFERENCIA_PROPIA",aggregateId:origen._id,payload:{tipo:"TRANSFERENCIA_PROPIA",origenId:String(origen._id),destinoId:String(destino._id),montoMinor:monto,saldoOrigenPosteriorMinor:origen.saldoMinor,saldoDestinoPosteriorMinor:destino.saldoMinor,requiereReconciliacion:true,registroTransferencia:recibos.VERSION,externalId}}],{session});
   const recibo=await recibos.registrar(usuarioId,solicitud,anterior,{origen,destino},eventId,historial,session,capturar);
   return {origen,destino,montoMinor:monto,duplicado:false,requiereReconciliacion:true,recibo:recibos.resumen(recibo)};
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
 }catch(error){if(error?.code===11000)throw Object.assign(Error("Transferencia concurrente; consulta el recibo propio con la misma referencia"),{statusCode:409});throw error;}finally{await session.endSession();}
}
function sumaPatrimonialSegura(valores){
 if(!Array.isArray(valores))throw new TypeError("Valores patrimoniales inválidos");
 let total=0n;
 for(const valor of valores){
  if(!Number.isSafeInteger(valor))
   throw Object.assign(new Error("Monto patrimonial inválido; requiere conciliación"),{statusCode:409});
  total+=BigInt(valor);
  if(total>BigInt(Number.MAX_SAFE_INTEGER)||total<BigInt(Number.MIN_SAFE_INTEGER))
   throw Object.assign(new Error("Suma patrimonial fuera de rango"),{statusCode:409});
 }
 return Number(total);
}
function exigirPrestamosPatrimonio(usuarioId,prestamos){
 if(!Array.isArray(prestamos)||prestamos.length>500)throw Object.assign(new Error("Préstamos fuera de capacidad verificable"),{statusCode:503});
 const ids=new Set();for(const p of prestamos){if(!p||!mongoose.isValidObjectId(p._id)||String(p.usuarioId)!==String(usuarioId)||ids.has(String(p._id))||!["POR_COBRAR","POR_PAGAR"].includes(p.direccion)||!["ACTIVO","VENCIDO"].includes(p.estado)||!Number.isSafeInteger(p.principalMinor)||p.principalMinor<=0||!Number.isSafeInteger(p.saldoMinor)||p.saldoMinor<0||p.saldoMinor>p.principalMinor)throw Object.assign(new Error("Fuente de préstamo no verificable; requiere revisión sin cambiar datos"),{statusCode:409});ids.add(String(p._id));}
}
async function snapshot(usuarioId){
 const session=await mongoose.startSession();
 try{let resultado;await session.withTransaction(async()=>{
  resultado=await snapshotEnSesion(usuarioId,session);
 },{readConcern:{level:"snapshot"},readPreference:"primary"});return resultado;
 }finally{await session.endSession();}
}
async function snapshotEnSesion(usuarioId,session){
 if(!session?.inTransaction())throw Object.assign(new Error("Snapshot patrimonial requiere transacción activa"),{statusCode:503});
 const todasLasCuentas=await Cuenta.find({usuarioId}).limit(501).maxTimeMS(5000).session(session).lean();
 const retiradas=await require("./cicloCuentaPersonal.service").verificarCuentas(usuarioId,todasLasCuentas,{session});
 const cuentas=todasLasCuentas.filter(c=>c.activa===true);
 const inversiones=await require("./lecturaInversionesPersonal.service").leer(usuarioId,{session});
 const activos=await Activo.find({usuarioId}).limit(501).maxTimeMS(5000).session(session).lean();
 const verificacionActivos=await require("./creacionActivoRecuperablePersonal.service").verificarActivos(usuarioId,activos,{session});
 const prestamos=await Prestamo.find({usuarioId,estado:{$in:["ACTIVO","VENCIDO"]}}).limit(501).maxTimeMS(5000).session(session).lean();exigirPrestamosPatrimonio(usuarioId,prestamos);
 await require("./conciliacionCuentaPersonal.service").verificarCuentas(usuarioId,todasLasCuentas,{session});exigirCuentasCopPatrimonio(cuentas);
 const rows=(await consultarCaja(usuarioId,{session})).filter(x=>
  ["INGRESO","GASTO","PAGO_DEUDA","PRESTAMO_RECIBIDO","PRESTAMO_OTORGADO","COBRO_PRESTAMO"].includes(x.tipo));
exigirMovimientosActivosCopPatrimonio(rows);exigirMovimientosUnicosPatrimonio(rows,{exigirId:true});for(const c of todasLasCuentas)if(retiradas.has(String(c._id)))await require("./cicloCuentaPersonal.service").exigirCero(usuarioId,c,session,rows);const movimientosCaja=rows.filter(x=>deltaCaja(x)!==0&&!retiradas.has(String(x.cuentaId)));exigirFechasCajaNoFuturasPatrimonio(movimientosCaja);const hayMovimientosLedger=movimientosCaja.length>0;const saldoDerivadoLedgerMinor=hayMovimientosLedger?saldoDesdeAncla(0,movimientosCaja):null;const {cuentasVerificadas,cuentasAncladas,anclaCompleta,saldoVerificado}=evaluarIntegridadAnclasPersonales(cuentas);let liquidez;if(anclaCompleta){liquidez=saldoCuentasDesdeAnclas(cuentasAncladas,movimientosCaja);}else if(cuentasVerificadas.length===0)liquidez=saldoDerivadoLedgerMinor??0;else liquidez=sumaPatrimonialSegura(cuentas.map(x=>x.saldoMinor));const activosNoLiquidos=verificacionActivos.activosNoLiquidosMinor;const porCobrar=sumaPatrimonialSegura(prestamos.filter(x=>x.direccion==="POR_COBRAR").map(x=>x.saldoMinor));const porPagar=sumaPatrimonialSegura(prestamos.filter(x=>x.direccion==="POR_PAGAR").map(x=>x.saldoMinor));const activosTotales=sumaPatrimonialSegura([liquidez,activosNoLiquidos,inversiones.valorInversionesMinor]);const patrimonioNeto=sumaPatrimonialSegura([activosTotales,porCobrar,-porPagar]);return{...inversiones,activosPreviosPorRevisar:verificacionActivos.previos,liquidezMinor:liquidez,activosNoLiquidosMinor:activosNoLiquidos,activosTotalesMinor:activosTotales,cuentasPorCobrarMinor:porCobrar,pasivosMinor:porPagar,patrimonioFinancieroNetoMinor:patrimonioNeto,cuentas,activos:activos.map(x=>({...x,retirado:verificacionActivos.retirados.has(String(x._id))})),prestamos,saldoDerivadoLedgerMinor,hayMovimientosLedger,saldoVerificado,cuentasVerificadas:cuentasVerificadas.map(x=>String(x._id)),fuenteLiquidez:anclaCompleta?"ANCLA_RECONCILIADA":(cuentasVerificadas.length===0?"LEDGER_DERIVADO":"CUENTAS_PARCIALMENTE_VERIFICADAS"),anclaCompleta}}
module.exports={normalizarIdCuentaTransferencia,validarReplayTransferenciaPersonal,exigirSaldoCuentaSeguro,safeMontoPatrimonial:safe,exigirCuentasCopPatrimonio,exigirFechasCajaNoFuturasPatrimonio,sumaPatrimonialSegura,exigirMovimientosActivosCopPatrimonio,exigirMovimientosUnicosPatrimonio,evaluarIntegridadAnclasPersonales,deltaCaja,saldoDesdeAncla,saldoCuentasDesdeAnclas,crearCuenta,reconciliarCuenta,crearPrestamo,cobrarCuentaPorCobrar,pagarCuotaCredito,deshacerUltimaCuotaCredito,corregirPrestamo,retirarDeudaVisible,transferir,snapshot,snapshotEnSesion,exigirPrestamosPatrimonio};