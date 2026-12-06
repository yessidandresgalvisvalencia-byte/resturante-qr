"use strict";
const mongoose=require("mongoose");
const crypto=require("node:crypto");
const Venta=require("../../models/Venta");
const Sede=require("../../models/sede");
const Movimiento=require("./models/MovimientoCaja");
const Cuenta=require("./models/CuentaTesoreria");
const {cents,safeCents}=require("./dineroExacto");
const {confirmarVentaEnTransaccion}=require("./caja.service");
const {emitirVentaCompletada}=require("../../services/ventas.service");
const error=(statusCode,message)=>Object.assign(Error(message),{statusCode});
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/i.test(v);
const metodos=new Set(["efectivo","transferencia","tarjeta","nequi","daviplata","otro"]);
async function scope(auth){
 if(!auth||!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)||!["ADMIN","RESTAURANTE","USUARIO"].includes(auth.identityType)||![auth.empresaId,auth.sedeId,auth.usuarioId].every(oid))throw error(403,"Vuelve a iniciar sesión con una sede autorizada");
 if(!await Sede.exists({_id:auth.sedeId,empresaId:auth.empresaId}))throw error(403,"Sede no autorizada");
 return {empresaId:auth.empresaId,sedeId:auth.sedeId};
}
function validar(b){
 if(!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).some(k=>!["operacionId","cliente","descripcion","total","metodo","cuentaId","recibido"].includes(k)))throw error(400,"Datos de pago inválidos");
 if(typeof b.operacionId!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(b.operacionId)||!metodos.has(b.metodo)||typeof b.cliente!=="string"||b.cliente.trim().length>120||typeof b.descripcion!=="string"||!b.descripcion.trim()||b.descripcion.trim().length>500||b.cuentaId!=null&&!oid(b.cuentaId))throw error(400,"Completa los datos del pago");
 let total,recibido;
 try{if(typeof b.total!=="string"||b.total.length>20)throw Error();total=cents(b.total);recibido=b.metodo==="efectivo"&&typeof b.recibido==="string"&&b.recibido.length<=20?cents(b.recibido):b.metodo==="efectivo"?0n:total;if(total<=0n||recibido<total)throw Error();}catch{throw error(400,"Revisa el valor y el dinero recibido");}
 return {operacionId:b.operacionId,cliente:b.cliente.trim(),descripcion:b.descripcion.trim(),total:safeCents(total),metodo:b.metodo,cuentaId:b.cuentaId||null,recibido:safeCents(recibido),cambio:safeCents(recibido-total)};
}
function presentar(v,m){return {id:String(v._id),fecha:v.fecha,cliente:v.metadata?.clienteCaja||"",descripcion:v.concepto,total:v.total,metodo:v.metodoPago,recibido:v.metadata?.recibido,cambio:v.metadata?.cambio,estado:v.estado,cuentaId:m?.cuentaTesoreriaId||null,asignacion:m?.estadoAsignacionCuenta||"SIN_ASIGNAR",tipoVenta:"manual"};}
async function registrar(auth,body){
 const s=await scope(auth),b=validar(body);
 const origenId=new mongoose.Types.ObjectId(crypto.createHash("sha256").update(s.empresaId+":"+s.sedeId+":"+b.operacionId).digest("hex").slice(0,24));
 const filtro={...s,origen:"caja_manual",origenId};
 const huella=crypto.createHash("sha256").update(JSON.stringify(b)).digest("hex");
 const session=await mongoose.startSession();let result,post;
 async function ejecutar(){
  post=null;
  let venta=await Venta.findOne(filtro).session(session);
  if(venta){
   if(venta.metadata?.huellaCaja!==huella||venta.estado!=="pagada")throw error(409,"Este pago ya existe con otros datos o fue anulado");
   const m=await Movimiento.findOne({...s,origenTipo:"VENTA",origenId:venta._id,tipoAsiento:"CONFIRMACION",deletedAt:null}).session(session).lean();
   if(!m||await Movimiento.exists({...s,movimientoOriginalId:m._id,tipoAsiento:"REVERSION",deletedAt:null}).session(session))throw error(409,"El pago necesita revisión antes de confirmarlo");
   result={pago:presentar(venta,m),repetido:true};return;
  }
  // The server chooses only a unique configured branch account; never guess.
  let cuentaId=b.cuentaId;
  if(!cuentaId){const cuentas=await Cuenta.find({...s,estado:"activa",deletedAt:null,moneda:"COP",metodosPagoAsociados:b.metodo}).select("_id").limit(2).session(session).lean();if(cuentas.length>1)throw error(409,"Elige dónde recibiste el pago");if(cuentas.length===1)cuentaId=String(cuentas[0]._id);}
  [venta]=await Venta.create([{...filtro,concepto:b.descripcion,cantidad:1,precioUnitario:b.total,total:b.total,metodoPago:b.metodo,estado:"pagada",metadata:{huellaCaja:huella,clienteCaja:b.cliente,recibido:b.recibido,cambio:b.cambio,usuarioCaja:auth.usuarioId,costoCongelado:false,costoFuente:"NO_CONFIGURADO"}}],{session});
  const m=await confirmarVentaEnTransaccion({venta,cuentaId,usuarioId:auth.usuarioId,session});
  result={pago:presentar(venta,m),repetido:false};post=venta;
 }
 try{
  try{await session.withTransaction(ejecutar);}catch(e){if(e.code!==11000)throw e;await session.withTransaction(ejecutar);}
 }finally{await session.endSession();}
 if(post){try{emitirVentaCompletada(post);}catch(e){console.error("[CAJA] evento posterior pendiente de conciliación");}}
 return result;
}
// Internal entry point only: do not expose until mixed refunds and history are certified.
async function registrarMixto(auth,body){
 const s=await scope(auth);
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["operacionId","cliente","descripcion","total","componentes"].includes(k)))throw error(400,"Datos de pago mixto inválidos");
 const b=validar({operacionId:body.operacionId,cliente:body.cliente,descripcion:body.descripcion,total:body.total,metodo:"otro"});
 const {validarComponentesPago}=require("./pagoMixto.validacion");
 const partes=validarComponentesPago(body.total,body.componentes);
 const componentes=partes.map(p=>({...p,monto:String(p.monto)}));
 const origenId=new mongoose.Types.ObjectId(crypto.createHash("sha256").update(s.empresaId+":"+s.sedeId+":"+b.operacionId).digest("hex").slice(0,24));
 const filtro={...s,origen:"caja_manual",origenId};
 const huella=crypto.createHash("sha256").update(JSON.stringify({cliente:b.cliente,descripcion:b.descripcion,total:b.total,metodo:"mixto",componentes})).digest("hex");
 const {confirmarPagoMixtoEnTransaccion}=require("./caja.service");
 const session=await mongoose.startSession();let resultado,post;
 async function ejecutar(){
  post=null;
  let venta=await Venta.findOne(filtro).session(session);
  const repetido=!!venta;
  if(venta){
   if(venta.estado!=="pagada"||venta.metodoPago!=="mixto"||venta.metadata?.huellaCaja!==huella)throw error(409,"La operación ya existe con otros datos");
   const previos=await Movimiento.find({...s,origenTipo:"VENTA",origenId:venta._id,tipoAsiento:"CONFIRMACION",deletedAt:null}).session(session).lean();
   if(previos.length!==componentes.length||await Movimiento.exists({...s,origenTipo:"VENTA",origenId:venta._id,tipoAsiento:"REVERSION",deletedAt:null}).session(session))throw error(409,"El pago mixto requiere conciliación");
  }else{
   [venta]=await Venta.create([{...filtro,concepto:b.descripcion,cantidad:1,precioUnitario:b.total,total:b.total,metodoPago:"mixto",estado:"pagada",metadata:{huellaCaja:huella,clienteCaja:b.cliente,componentesPago:componentes,usuarioCaja:auth.usuarioId,costoCongelado:false,costoFuente:"NO_CONFIGURADO"}}],{session});
   post=venta;
  }
  const movimientos=await confirmarPagoMixtoEnTransaccion({venta,componentes,usuarioId:auth.usuarioId,session});
  resultado={pago:{...presentar(venta,null),asignacion:movimientos.every(m=>m.estadoAsignacionCuenta==="ASIGNADA")?"ASIGNADA":"SIN_ASIGNAR",componentes:movimientos.map(m=>({id:String(m._id),metodo:m.metodoPago,monto:m.monto,cuentaId:m.cuentaTesoreriaId||null,asignacion:m.estadoAsignacionCuenta}))},repetido};
 }
 try{try{await session.withTransaction(ejecutar);}catch(e){if(e.code!==11000)throw e;await session.withTransaction(ejecutar);}}finally{await session.endSession();}
 if(post){try{emitirVentaCompletada(post);}catch{console.error("[CAJA] evento mixto pendiente de conciliación");}}
 return resultado;
}
async function historial(auth){
 const s=await scope(auth);
 const ventas=await Venta.find({...s,origen:"caja_manual"}).sort({fecha:-1,_id:-1}).limit(100).lean();
 const movimientos=await Movimiento.find({...s,origenTipo:"VENTA",origenId:{$in:ventas.map(v=>v._id)},tipoAsiento:"CONFIRMACION",deletedAt:null}).lean();
 const mapa=new Map(),porId=new Map();
 for(const m of movimientos){
  const id=String(m.origenId),lista=mapa.get(id)||[];
  lista.push(m);mapa.set(id,lista);porId.set(String(m._id),m);
 }
 const reversos=await Movimiento.find({...s,origenTipo:"VENTA",origenId:{$in:ventas.map(v=>v._id)},tipoAsiento:"REVERSION",deletedAt:null}).lean();
 const acumulados=new Map();
 for(const rev of reversos){
  const id=String(rev.movimientoOriginalId),m=porId.get(id),valor=cents(rev.monto);
  if(!m||String(m.origenId)!==String(rev.origenId)||valor<=0n||m.direccion!==rev.direccion||String(m.cuentaTesoreriaId||"")!==String(rev.cuentaTesoreriaId||""))throw error(409,"El historial contiene devoluciones inconsistentes");
  acumulados.set(id,(acumulados.get(id)||0n)+valor);
 }
 return ventas.map(v=>{
  const partes=mapa.get(String(v._id))||[],total=cents(v.total),mixto=v.metodoPago==="mixto";
  if((mixto?partes.length<2:partes.length!==1)||partes.reduce((a,m)=>a+cents(m.monto),0n)!==total)throw error(409,"El historial contiene pagos pendientes de conciliación");
  let devuelto=0n;
  const componentes=partes.map(m=>{
   const monto=cents(m.monto),d=acumulados.get(String(m._id))||0n;
   if(monto<=0n||d<0n||d>monto||m.direccion!=="ENTRADA")throw error(409,"El historial contiene componentes inconsistentes");
   devuelto+=d;
   return {id:String(m._id),metodo:m.metodoPago,monto:m.monto,cuentaId:m.cuentaTesoreriaId||null,asignacion:m.estadoAsignacionCuenta,totalDevuelto:safeCents(d),saldoPorDevolver:safeCents(monto-d)};
  });
  if((v.estado==="anulada"&&devuelto!==total)||(v.estado==="pagada"&&devuelto===total))throw error(409,"Estado de devolución inconsistente");
  return {...presentar(v,mixto?null:partes[0]),...(mixto?{componentes,asignacion:componentes.every(x=>x.asignacion==="ASIGNADA")?"ASIGNADA":"SIN_ASIGNAR"}:{}),totalDevuelto:safeCents(devuelto),saldoPorDevolver:safeCents(total-devuelto)};
 });
}
// Resolve a recorded receipt, without creating a second sale or changing its amount.
// CAS on the original ledger row makes retries and simultaneous assignments safe.
async function asignar(auth,ventaId,cuentaId){
 const s=await scope(auth);
 if(!oid(ventaId)||!oid(cuentaId))throw error(400,"Selecciona un pago y una cuenta válidos");
 const session=await mongoose.startSession();let resultado;
 try{await session.withTransaction(async()=>{
  const v=await Venta.findOne({...s,_id:ventaId,estado:"pagada"}).session(session).lean();
  if(!v)throw error(404,"Pago no encontrado");
  const m=await Movimiento.findOne({...s,origenTipo:"VENTA",origenId:v._id,tipoAsiento:"CONFIRMACION",deletedAt:null}).session(session).lean();
  if(!m||cents(m.monto)!==cents(v.total))throw error(409,"Este pago requiere revisión");
  if(await Movimiento.exists({...s,movimientoOriginalId:m._id,tipoAsiento:"REVERSION",deletedAt:null}).session(session))throw error(409,"Este pago fue revertido");
  if(m.estadoAsignacionCuenta==="ASIGNADA"){
   if(String(m.cuentaTesoreriaId)!==cuentaId)throw error(409,"El pago ya pertenece a otra cuenta");
   resultado=presentar(v,m);return;
  }
  const metodo=require("./tesoreria.service").normalizarMetodoPago(m.metodoPago);
  const cuenta=await Cuenta.findOne({...s,_id:cuentaId,estado:"activa",deletedAt:null,moneda:"COP",metodosPagoAsociados:metodo}).session(session).lean();
  if(!cuenta||+new Date(cuenta.saldoInicialAt)>+new Date(m.confirmadoAt))throw error(409,"La cuenta no admite este pago por su método o fecha de apertura");
  const r=await Movimiento.updateOne({...s,_id:m._id,estadoAsignacionCuenta:"SIN_ASIGNAR",cuentaTesoreriaId:null},{$set:{cuentaTesoreriaId:cuenta._id,estadoAsignacionCuenta:"ASIGNADA","metadata.asignacionPosterior":{usuarioId:auth.usuarioId,fecha:new Date(),estadoAnterior:"SIN_ASIGNAR"}}},{session});
  if(r.modifiedCount!==1)throw error(409,"El pago cambió. Consulta nuevamente");
  resultado=presentar(v,{...m,cuentaTesoreriaId:cuenta._id,estadoAsignacionCuenta:"ASIGNADA"});
 });}finally{await session.endSession();}
 return resultado;
}
// Assign an existing mixed receipt component without creating another income.
async function asignarComponente(auth,ventaId,componenteId,cuentaId){
 const s=await scope(auth);
 if(![ventaId,componenteId,cuentaId].every(oid))throw error(400,"Selecciona un componente y una cuenta válidos");
 const session=await mongoose.startSession();let resultado;
 try{await session.withTransaction(async()=>{
  const v=await Venta.findOne({...s,_id:ventaId,origen:"caja_manual",metodoPago:"mixto",estado:"pagada"}).session(session).lean();
  if(!v)throw error(404,"Pago mixto no encontrado");
  const filtro={...s,origenTipo:"VENTA",origenId:v._id,tipoAsiento:"CONFIRMACION",deletedAt:null};
  const partes=await Movimiento.find(filtro).session(session).lean();
  if(partes.length<2||partes.some(x=>x.direccion!=="ENTRADA"||cents(x.monto)<=0n)||partes.reduce((a,x)=>a+cents(x.monto),0n)!==cents(v.total))throw error(409,"El pago requiere conciliación");
  const m=partes.find(x=>String(x._id)===componenteId.toLowerCase());
  if(!m)throw error(404,"Componente no encontrado");
  const respuesta=()=>({id:String(m._id),ventaId:String(v._id),metodo:m.metodoPago,monto:m.monto,cuentaId:cuentaId.toLowerCase(),asignacion:"ASIGNADA"});
  if(m.estadoAsignacionCuenta==="ASIGNADA"){
   if(String(m.cuentaTesoreriaId)!==cuentaId.toLowerCase())throw error(409,"El componente ya pertenece a otra cuenta");
   resultado=respuesta();return;
  }
  if(m.estadoAsignacionCuenta!=="SIN_ASIGNAR"||m.cuentaTesoreriaId)throw error(409,"El componente requiere conciliación");
  if(await Movimiento.exists({...s,origenTipo:"VENTA",origenId:v._id,movimientoOriginalId:m._id,tipoAsiento:"REVERSION",deletedAt:null}).session(session))throw error(409,"El componente tiene devoluciones; requiere conciliación");
  const cuenta=await Cuenta.findOne({...s,_id:cuentaId,estado:"activa",deletedAt:null,moneda:"COP",metodosPagoAsociados:m.metodoPago,saldoInicialAt:{$lte:m.confirmadoAt}}).session(session).lean();
  if(!cuenta)throw error(409,"La cuenta no admite el componente por método o fecha");
  // Refunds also write this same original row, so concurrent changes conflict.
  const cambio=await Movimiento.updateOne({...filtro,_id:m._id,estadoAsignacionCuenta:"SIN_ASIGNAR",cuentaTesoreriaId:null},{$set:{cuentaTesoreriaId:cuenta._id,estadoAsignacionCuenta:"ASIGNADA","metadata.asignacionPosterior":{usuarioId:auth.usuarioId,fecha:new Date(),estadoAnterior:"SIN_ASIGNAR"}}},{session});
  if(cambio.modifiedCount!==1)throw error(409,"El componente cambió. Consulta nuevamente");
  resultado=respuesta();
 });}finally{await session.endSession();}
 return resultado;
}
// Manual receipts only. Serialize refunds on the original ledger row so
// concurrent refunds and account assignments cannot spend the same receipt.
async function devolver(auth,ventaId,{motivo,monto=null,operacionId=null}={}){
 const s=await scope(auth);
 if(!oid(ventaId)||typeof motivo!=="string"||motivo.trim().length<10||motivo.length>300)throw error(400,"Explica por qué se devuelve el pago");
 if(monto!==null&&(typeof monto!=="string"||monto.length>20||typeof operacionId!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(operacionId)))throw error(400,"Datos de devolución inválidos");
 let solicitado=null;
 if(monto!==null){try{solicitado=cents(monto);if(solicitado<=0n)throw Error();safeCents(solicitado);}catch{throw error(400,"Monto de devolución inválido");}}
 const session=await mongoose.startSession();let resultado;
 try{await session.withTransaction(async()=>{
  const v=await Venta.findOne({...s,_id:ventaId,origen:"caja_manual"}).session(session);
  if(!v)throw error(404,"Pago manual no encontrado");
  const m=await Movimiento.findOne({...s,origenTipo:"VENTA",origenId:v._id,tipoAsiento:"CONFIRMACION",deletedAt:null}).session(session).lean();
  if(!m||cents(m.monto)!==cents(v.total))throw error(409,"Este pago requiere revisión");
  // Write lock shared with account assignment and other refunds.
  await Movimiento.updateOne({...s,_id:m._id},{$inc:{"metadata.versionDevolucion":1}},{session});
  const reversos=await Movimiento.find({...s,movimientoOriginalId:m._id,tipoAsiento:"REVERSION",deletedAt:null}).session(session).lean();
  const total=cents(m.monto), devuelto=reversos.reduce((sum,x)=>sum+cents(x.monto),0n);
  if(devuelto<0n||devuelto>total)throw error(409,"Devoluciones inconsistentes");
  const clave="CAJA_MANUAL_REVERSION:"+v._id+(monto===null?"":":"+operacionId.toLowerCase());
  const previo=reversos.find(x=>x.claveIdempotencia===clave);
  const respuesta=valor=>({...presentar(v,m),totalDevuelto:safeCents(valor),saldoPorDevolver:safeCents(total-valor)});
  if(previo){
   if((solicitado!==null&&cents(previo.monto)!==solicitado)||previo.metadata?.motivo!==motivo.trim())throw error(409,"La devolución ya existe con otros datos");
   resultado=respuesta(devuelto);return;
  }
  if(v.estado!=="pagada"||devuelto===total)throw error(409,"El pago no admite más devoluciones");
  const importe=solicitado===null?total-devuelto:solicitado;
  if(importe>total-devuelto)throw error(409,"La devolución supera el saldo del pago");
  await Movimiento.create([{...s,origenTipo:"VENTA",origenId:v._id,tipoAsiento:"REVERSION",movimientoOriginalId:m._id,cuentaTesoreriaId:m.cuentaTesoreriaId,estadoAsignacionCuenta:m.estadoAsignacionCuenta,direccion:m.direccion,monto:safeCents(importe),moneda:"COP",concepto:"Devolución: "+motivo.trim(),metodoPago:m.metodoPago,claveIdempotencia:clave,confirmadoAt:new Date(),createdBy:auth.usuarioId,deletedAt:null,metadata:{motivo:motivo.trim(),registroCentral:true}}],{session});
  const acumulado=devuelto+importe;
  v.set("metadata.totalDevueltoCaja",safeCents(acumulado));
  if(acumulado===total){v.estado="anulada";v.set("metadata.anulacionCaja",{motivo:motivo.trim(),usuarioId:auth.usuarioId,fecha:new Date()});}
  await v.save({session});
  resultado=respuesta(acumulado);
 });}finally{await session.endSession();}
 return resultado;
}
// Internal mixed refund: one explicit source component per operation.
async function devolverMixto(auth,ventaId,body){
 const s=await scope(auth);
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["componenteId","monto","motivo","operacionId"].includes(k)))throw error(400,"Datos de devolución inválidos");
 const {componenteId,monto,motivo,operacionId}=body;
 if(!oid(ventaId)||!oid(componenteId)||typeof monto!=="string"||monto.length>20||typeof motivo!=="string"||motivo.trim().length<10||motivo.length>300||typeof operacionId!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(operacionId))throw error(400,"Datos de devolución inválidos");
 let importe;
 try{importe=cents(monto);if(importe<=0n)throw Error();safeCents(importe);}catch{throw error(400,"Monto de devolución inválido");}
 const session=await mongoose.startSession();let resultado;
 try{await session.withTransaction(async()=>{
  const v=await Venta.findOne({...s,_id:ventaId,origen:"caja_manual",metodoPago:"mixto"}).session(session);
  if(!v)throw error(404,"Pago mixto no encontrado");
  // All component refunds write the same sale, preventing write skew.
  const lock=await Venta.updateOne({...s,_id:v._id},{$inc:{"metadata.versionDevolucionMixta":1}},{session});
  if(lock.modifiedCount!==1)throw error(409,"No se pudo bloquear el pago");
  const filtro={...s,origenTipo:"VENTA",origenId:v._id,deletedAt:null};
  const originales=await Movimiento.find({...filtro,tipoAsiento:"CONFIRMACION"}).session(session).lean();
  const total=cents(v.total);
  if(originales.length<2||originales.some(x=>x.direccion!=="ENTRADA"||cents(x.monto)<=0n)||originales.reduce((sum,x)=>sum+cents(x.monto),0n)!==total)throw error(409,"El pago mixto requiere conciliación");
  const m=originales.find(x=>String(x._id)===componenteId.toLowerCase());
  if(!m)throw error(404,"Componente no encontrado");
  const bloqueo=await Movimiento.updateOne({...filtro,_id:m._id,tipoAsiento:"CONFIRMACION"},{$inc:{"metadata.versionDevolucion":1}},{session});
  if(bloqueo.modifiedCount!==1)throw error(409,"No se pudo bloquear el componente");
  const reversos=await Movimiento.find({...filtro,tipoAsiento:"REVERSION"}).session(session).lean();
  const saldos=new Map(originales.map(x=>[String(x._id),cents(x.monto)]));
  for(const rev of reversos){
   const id=String(rev.movimientoOriginalId),original=originales.find(x=>String(x._id)===id),valor=cents(rev.monto);
   if(!original||valor<=0n||rev.direccion!==original.direccion||String(rev.cuentaTesoreriaId||"")!==String(original.cuentaTesoreriaId||"")||saldos.get(id)<valor)throw error(409,"Devoluciones inconsistentes");
   saldos.set(id,saldos.get(id)-valor);
  }
  const clave="CAJA_MIXTO_REVERSION:"+v._id+":"+operacionId.toLowerCase();
  const previo=reversos.find(x=>x.claveIdempotencia===clave);
  if(previo){
   if(String(previo.movimientoOriginalId)!==String(m._id)||cents(previo.monto)!==importe||previo.metadata?.motivo!==motivo.trim())throw error(409,"La devolución ya existe con otros datos");
  }else{
   if(v.estado!=="pagada"||importe>saldos.get(String(m._id)))throw error(409,"La devolución supera el saldo del componente");
   await Movimiento.create([{...filtro,tipoAsiento:"REVERSION",movimientoOriginalId:m._id,cuentaTesoreriaId:m.cuentaTesoreriaId,estadoAsignacionCuenta:m.estadoAsignacionCuenta,direccion:m.direccion,monto:safeCents(importe),moneda:"COP",concepto:"Devolución: "+motivo.trim(),metodoPago:m.metodoPago,claveIdempotencia:clave,confirmadoAt:new Date(),createdBy:auth.usuarioId,metadata:{motivo:motivo.trim(),registroCentral:true}}],{session});
   saldos.set(String(m._id),saldos.get(String(m._id))-importe);
   const restante=[...saldos.values()].reduce((a,b)=>a+b,0n);
   v.set("metadata.totalDevueltoCaja",safeCents(total-restante));
   if(restante===0n){v.estado="anulada";v.set("metadata.anulacionCaja",{motivo:motivo.trim(),usuarioId:auth.usuarioId,fecha:new Date()});}
   await v.save({session});
  }
  const restante=[...saldos.values()].reduce((a,b)=>a+b,0n);
  resultado={...presentar(v,null),totalDevuelto:safeCents(total-restante),saldoPorDevolver:safeCents(restante),componentes:originales.map(x=>({id:String(x._id),metodo:x.metodoPago,cuentaId:x.cuentaTesoreriaId||null,monto:x.monto,saldoPorDevolver:safeCents(saldos.get(String(x._id)))}))};
 });}finally{await session.endSession();}
 return resultado;
}
async function anular(auth,ventaId,motivo){return devolver(auth,ventaId,{motivo});}
module.exports={registrar,registrarMixto,historial,scope,validar,asignar,asignarComponente,anular,devolver,devolverMixto};
