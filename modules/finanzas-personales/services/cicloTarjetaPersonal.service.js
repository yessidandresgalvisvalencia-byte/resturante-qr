"use strict";
const mongoose=require("mongoose"),crypto=require("node:crypto"),S=require("./operacionTarjetaRecuperablePersonal.service"),Contrato=require("./contratoCompensacionTarjetaPersonal.service"),Core=require("./eventoCompensatorioPersonal.service"),Estado=require("./estadoCompensadoPersonal.service"),Reg=require("./registradorCompensacionPersonal.service"),Plan=require("./planAnulacionTarjetaPersonal.service"),Aud=require("../security/contextoAuditoriaCompensacionPersonal.service"),{copiarSolicitudCaja}=require("./copiaSolicitudCajaPersonal.service"),{serializarEscrituraFuente}=require("./proteccionOriginalCompensadoPersonal.service"),{indiceExacto}=require("../security/auditoriaIndicesMongoV81.service"),R=require("../models/reciboOperacionTarjetaPersonal.model"),D=require("../models/DeudaPersonal"),C=require("../models/cuentaFinanciera.model"),O=require("../models/outboxPersonal.model");
const Cierre=require("./cierreCicloTarjetaPersonal.service");
const registrar=Reg.crearRegistrador(),MAX=1024*1024,hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v),falla=(m,c=409)=>Object.assign(Error(m),{statusCode:c}),oid=v=>new mongoose.Types.ObjectId(v),sha=v=>crypto.createHash("sha256").update(JSON.stringify(S.canon(v))).digest("hex"),igual=(a,b)=>sha(a)===sha(b);
function identidad(u,original,t){if(typeof u!=="string"||!/^[a-f0-9]{24}$/.test(u)||typeof original!=="string"||!/^tarjeta_[A-Za-z0-9_-]{8,80}$/.test(original)||!["COMPRA","PAGO"].includes(t))throw falla("Propietario y referencia original de tarjeta requeridos",400);}
function clave(k){if(typeof k!=="string"||!/^ciclo_tarjeta_[A-Za-z0-9_-]{8,80}$/.test(k))throw falla("Clave estable del ciclo de tarjeta requerida",400);}
function solicitudValida(s,tipo){const keys=tipo==="RESTAURACION"?"anulacionHash,confirmacion,motivo,versionContexto":"confirmacion,motivo,versionContexto";if(!["ANULACION","RESTAURACION"].includes(tipo)||!s||Object.getPrototypeOf(s)!==Object.prototype||Object.keys(s).sort().join(",")!==keys||s.confirmacion!==true||typeof s.motivo!=="string"||s.motivo!==s.motivo.trim()||s.motivo.length<8||s.motivo.length>240||/[\x00-\x1f\x7f]/.test(s.motivo)||!hex(s.versionContexto)||tipo==="RESTAURACION"&&!hex(s.anulacionHash))throw falla("Confirma motivo, versión y anulación exacta del ciclo",400);}
const eventoId=(u,k)=>"FP_CICLO_TARJETA_"+sha({usuarioId:u,solicitudId:k}),huellaSolicitud=(u,original,t,tipo,s)=>sha({usuarioId:u,originalSolicitudId:original,tipoOperacion:t,tipo,solicitud:s});
async function indices(){await S.exigirIndices();await Cierre.indices();await Reg.exigirIndices();let xs;try{xs=await O.collection.indexes();}catch{throw falla("Índice de recibos de auditoría no disponible",503);}if(!indiceExacto(xs,["eventId"])||xs.some(i=>i.expireAfterSeconds!==undefined))throw falla("Índice único o retención sin TTL de auditoría no verificados",503);}
async function cargar(u,original,t,session){
 const r=await S.leer(R,{usuarioId:oid(u),solicitudId:original},session,{usuarioId:1,solicitudId:1});if(!r||r.tipo!==t)throw falla("Recibo original propio no disponible",404);await S.verificarFuentes(r,session);
 if(r.transaccion.estado!=="ACTIVA"||r.transaccion.prestamoId||r.transaccion.recurrente||r.transaccion.recurrenteOrigenId)throw falla("Original requiere revisión específica");
 const {cadena,cursor}=await Reg.leerCadenaVerificada(u,{session}),historial=cadena.filter(e=>e.movimientoId===String(r.transaccionId)),tarjeta=Contrato.desdeRecibo(r),fuente=Core.originalDesdeFuente(r.transaccion);
 for(const e of historial){if(!e.tarjeta||!igual(e.tarjeta,tarjeta)||!hex(e.solicitudTarjetaHuella)||!hex(e.ejecucionTarjetaHuella))throw falla("Ciclo histórico sin recibo completo; requiere revisión");Contrato.verificarFuente(e,r.transaccion);}
 const estado=Estado.vigente(fuente,historial);if(!cursor||cursor._id!==u||!Number.isSafeInteger(cursor.revisionCompatibilidad)||cursor.revisionCompatibilidad<1)throw falla("Control de fuentes no verificable");const c={r,cadena,cursor,historial,tarjeta,fuente,estado};c.cierres=await Cierre.leer(u,c,session);return c;
}
const fuente=(M,id,u,s)=>S.leer(M,{_id:oid(String(id)),usuarioId:oid(u)},s);
const version=(u,original,t,r,tarjeta,deuda,cuenta,cursor)=>sha({version:"FP_CICLO_TARJETA_CONTEXTO_V1",usuarioId:u,originalSolicitudId:original,tipoOperacion:t,reciboHash:r.hashActual,tarjeta,deuda,cuenta,cursor});
function plan(r,tarjeta,tipo,deuda,cuenta){return Plan.calcular({usuarioId:String(r.usuarioId),tipo:r.tipo,montoMinor:r.solicitud.montoMinor,deudaId:String(r.deudaId),cuentaId:tarjeta.cuentaId,cupoTotalOriginalMinor:tarjeta.cupoTotalMinor,deltaDeudaOriginalMinor:tarjeta.deltaDeudaOriginalMinor,deltaCupoOriginalMinor:tarjeta.deltaCupoOriginalMinor,deuda,cuenta,accion:tipo});}
function sustancia(x,campos){return x===null?null:Object.fromEntries(Object.entries(S.canon(x)).filter(([k])=>!campos.includes(k)));}
function verificarEjecucion(x,e,r,tarjeta){
 if(!x||Object.keys(x).sort().join(",")!=="antes,cicloId,cursorAntes,deltaCajaMinor,deltaCupoMinor,deltaDeudaMinor,despues,fechaISO,originalSolicitudId,reciboOriginalHash,solicitud,tipo,tipoOperacion,usuarioId,version"||x.version!=="FP_EJECUCION_CICLO_TARJETA_V1"||x.usuarioId!==e.usuarioId||x.cicloId!==e.idempotencyKey||x.originalSolicitudId!==r.solicitudId||x.tipoOperacion!==r.tipo||x.tipo!==e.tipo||x.reciboOriginalHash!==r.hashActual||x.fechaISO!==e.fechaISO||x.cursorAntes?._id!==e.usuarioId||x.cursorAntes.hashActual!==e.prevHash||x.cursorAntes.secuencia!==e.secuencia-1||!Number.isSafeInteger(x.cursorAntes.revisionCompatibilidad)||x.cursorAntes.revisionCompatibilidad<1)throw falla("Ejecución de tarjeta no verificable");
 solicitudValida(x.solicitud,e.tipo);if(e.tipo==="RESTAURACION"&&e.anulacionHash!==x.solicitud.anulacionHash||e.solicitudTarjetaHuella!==huellaSolicitud(e.usuarioId,r.solicitudId,r.tipo,e.tipo,x.solicitud)||e.ejecucionTarjetaHuella!==sha(x)||x.solicitud.versionContexto!==version(e.usuarioId,r.solicitudId,r.tipo,r,tarjeta,x.antes?.deuda,x.antes?.cuenta,x.cursorAntes))throw falla("Huellas del recibo de tarjeta no coinciden");
 const p=plan(r,tarjeta,e.tipo,x.antes?.deuda,x.antes?.cuenta),a=x.despues?.deuda,b=x.despues?.cuenta;
 if(!a||a.saldoMinor!==p.simulado.deuda.saldoMinor||a.cupoDisponibleMinor!==p.simulado.deuda.cupoDisponibleMinor||!igual(sustancia(a,["saldoMinor","cupoDisponibleMinor","updatedAt","__v"]),sustancia(x.antes.deuda,["saldoMinor","cupoDisponibleMinor","updatedAt","__v"])))throw falla("Efecto de deuda/cupo no verificable");
 if(tarjeta.tipoOperacion==="PAGO"){if(!b||b.saldoMinor!==p.simulado.cuenta.saldoMinor||b.requiereReconciliacion!==true||!igual(sustancia(b,["saldoMinor","requiereReconciliacion","updatedAt","__v"]),sustancia(x.antes.cuenta,["saldoMinor","requiereReconciliacion","updatedAt","__v"])))throw falla("Efecto de caja no verificable");}else if(b!==null)throw falla("Compra no puede inventar caja");
 for(const k of ["deltaDeudaMinor","deltaCupoMinor","deltaCajaMinor"])if(x[k]!==e[k])throw falla("Delta del recibo de tarjeta no coincide");return x;
}
async function recibo(e,c,u,original,t,session){
 if(e.movimientoId!==String(c.r.transaccionId)||!igual(e.tarjeta,c.tarjeta)||![8,9].includes(e.version))throw falla("Clave de ciclo usada para otra operación");Core.validarDocumento(e,u);
 const o=await S.leer(O,{eventId:eventoId(u,e.idempotencyKey),usuarioId:oid(u)},session,{eventId:1}),p=o?.payload;
 if(!o||o.eventId!==eventoId(u,e.idempotencyKey)||o.eventName!==(e.tipo==="ANULACION"?"MOVIMIENTO_ANULADO":"MOVIMIENTO_RESTAURADO")||o.aggregateType!=="TRANSACCION_PERSONAL"||String(o.aggregateId)!==e.movimientoId||!p||Object.keys(p).sort().join(",")!=="cicloTarjeta,compensacionHash,deltaCajaMinor,secuencia,transaccionId"||p.transaccionId!==e.movimientoId||p.compensacionHash!==e.hashActual||p.secuencia!==e.secuencia||p.deltaCajaMinor!==e.deltaCajaMinor)throw falla("Auditoría del ciclo ausente o contradictoria");
 const x=verificarEjecucion(p.cicloTarjeta,e,c.r,c.tarjeta);return{confirmado:true,version:"FP_RECIBO_CICLO_TARJETA_V1",certificaEstadoActual:false,usuarioId:u,solicitudId:e.idempotencyKey,originalSolicitudId:original,tipoOperacion:t,tipo:e.tipo,transaccionId:e.movimientoId,deudaId:c.tarjeta.deudaId,reciboOriginalHash:c.r.hashActual,hash:e.hashActual,solicitudHuella:e.solicitudTarjetaHuella,ejecucionHuella:e.ejecucionTarjetaHuella,secuencia:e.secuencia,deltaCajaMinor:e.deltaCajaMinor,deltaDeudaMinor:e.deltaDeudaMinor,deltaCupoMinor:e.deltaCupoMinor,motivo:x.solicitud.motivo,fechaISO:e.fechaISO};
}
async function enSesion(fn,escritura=false){const session=await mongoose.startSession();try{let out;await session.withTransaction(async()=>{out=await fn(session);},{readConcern:{level:"snapshot"},readPreference:"primary",...(escritura?{writeConcern:{w:"majority"}}:{})});return out;}finally{await session.endSession();}}
async function estado(usuarioId,originalSolicitudId,tipoOperacion){
 const copia=copiarSolicitudCaja(usuarioId,{originalSolicitudId,tipoOperacion}),u=String(copia.usuarioId),{originalSolicitudId:original,tipoOperacion:t}=copia.input;identidad(u,original,t);await indices();
 return enSesion(async session=>{const c=await cargar(u,original,t,session),deuda=await fuente(D,c.r.deudaId,u,session),cuenta=c.tarjeta.cuentaId?await fuente(C,c.tarjeta.cuentaId,u,session):null,tipo=c.estado.anulado?"RESTAURACION":"ANULACION",base={soloLectura:true,aplicacionPublicaHabilitada:false,usuarioId:u,originalSolicitudId:original,tipoOperacion:t,anulada:c.estado.anulado,ultimaSolicitudId:c.historial.at(-1)?.idempotencyKey??null,anulacionHash:c.estado.anulado?c.historial.at(-1).hashActual:null,siguienteTipo:tipo,versionContexto:version(u,original,t,c.r,c.tarjeta,deuda,cuenta,c.cursor)};try{return{...base,estadoPlan:"CALCULADO",...plan(c.r,c.tarjeta,tipo,deuda,cuenta)};}catch(e){if(e.statusCode!==409)throw e;return{...base,estadoPlan:"NO_APLICABLE",requiereRevision:true,motivoPlan:e.message};}});
}
// Evidencia de UN pago en el snapshot. No liquida extractos ni autoriza compras.
async function consultarVigenciaPago(usuarioId,deudaId,originalSolicitudId,{session:externa}={}){
 // Sólo del servidor. El llamador configura aislamiento, propaga errores y decide commit/abort.
 const exigirActiva=()=>{if(externa!==undefined&&(!externa||typeof externa.inTransaction!=="function"||externa.inTransaction()!==true))throw falla("Transacción externa activa requerida",400);};
 exigirActiva();
 const copia=copiarSolicitudCaja(usuarioId,{deudaId,originalSolicitudId}),u=String(copia.usuarioId),{deudaId:d,originalSolicitudId:original}=copia.input;
 identidad(u,original,"PAGO");if(typeof d!=="string"||!/^[a-f0-9]{24}$/.test(d))throw falla("Referencia de tarjeta requerida",400);await indices();
 exigirActiva();
 const leer=async session=>{
  const c=await cargar(u,original,"PAGO",session);if(String(c.r.deudaId)!==d)throw falla("Recibo original propio no disponible",404);
  // La cadena por sí sola no prueba los efectos: contrastar cada ejecución/outbox.
  for(const e of c.historial)await recibo(e,c,u,original,"PAGO",session);
  return{version:"FP_VIGENCIA_PAGO_TARJETA_V1",soloLectura:true,afectaCaja:false,autorizaCompra:false,certificaCiclo:false,certificaVerificacionBancaria:false,
   usuarioId:u,deudaId:d,originalSolicitudId:original,transaccionId:String(c.r.transaccionId),reciboOriginalHash:c.r.hashActual,moneda:"COP",
   estadoEnInstantanea:c.estado.anulado?"ANULADA":"ACTIVA",montoOriginalMinor:c.r.solicitud.montoMinor,montoVigenteMinor:c.estado.anulado?0:c.r.solicitud.montoMinor,
   ultimaCompensacionHash:c.historial.at(-1)?.hashActual??null,secuenciaCompensaciones:c.cursor.secuencia,revisionFuente:c.cursor.revisionCompatibilidad,
   versionContexto:sha({version:"FP_VIGENCIA_PAGO_TARJETA_V1",usuarioId:u,deudaId:d,reciboHash:c.r.hashActual,cursor:c.cursor})};
 };
 return externa?leer(externa):enSesion(leer);
}
async function consultar(usuarioId,originalSolicitudId,tipoOperacion,solicitudId){
 const copia=copiarSolicitudCaja(usuarioId,{originalSolicitudId,tipoOperacion,solicitudId}),u=String(copia.usuarioId),{originalSolicitudId:original,tipoOperacion:t,solicitudId:k}=copia.input;identidad(u,original,t);clave(k);await indices();return enSesion(async session=>{const c=await cargar(u,original,t,session),e=c.cadena.find(e=>e.idempotencyKey===k);if(!e){const cierre=c.cierres.find(x=>x.solicitudId===k);if(!cierre)throw falla("Sin recibo verificable del ciclo; conserva la clave",404);if(cierre.originalSolicitudId!==original||cierre.tipoOperacion!==t)throw falla("Clave de cierre usada para otro original");return Cierre.resumen(cierre);}return recibo(e,c,u,original,t,session);});
}
async function aplicar(entrada,opciones={}){
 const d=copiarSolicitudCaja(null,entrada).input;if(Object.keys(d).sort().join(",")!=="originalSolicitudId,solicitud,solicitudId,tipo,tipoOperacion,usuarioId")throw falla("Solicitud del ciclo no válida",400);
 const {usuarioId:u,originalSolicitudId:original,tipoOperacion:t,tipo,solicitudId:k,solicitud:s}=d;identidad(u,original,t);clave(k);solicitudValida(s,tipo);const h=huellaSolicitud(u,original,t,tipo,s),capturar=Aud.resolver(u,opciones);await indices();
 try{return await enSesion(async session=>{
  const c=await cargar(u,original,t,session),previo=c.cadena.find(e=>e.idempotencyKey===k);
  if(c.cierres.some(x=>x.solicitudId===k))throw falla("Solicitud cerrada sin aplicar; consulta su recibo y conserva originales");
  if(previo){if(previo.solicitudTarjetaHuella!==h||previo.tipo!==tipo)throw falla("Clave idempotente del ciclo usada con otros datos");return{duplicado:true,recibo:await recibo(previo,c,u,original,t,session)};}
  if(tipo==="ANULACION"&&c.estado.anulado||tipo==="RESTAURACION"&&(!c.estado.anulado||c.historial.at(-1)?.hashActual!==s.anulacionHash))throw falla("El ciclo cambió; consulta su estado antes de confirmar");
  const deuda=await fuente(D,c.r.deudaId,u,session),cuenta=c.tarjeta.cuentaId?await fuente(C,c.tarjeta.cuentaId,u,session):null;
  if(s.versionContexto!==version(u,original,t,c.r,c.tarjeta,deuda,cuenta,c.cursor))throw falla("La versión de tarjeta cambió; vuelve a revisar");const p=plan(c.r,c.tarjeta,tipo,deuda,cuenta),fechaISO=new Date().toISOString();
  if(cuenta?.saldoAnclaEn!=null&&(!Number.isFinite(+new Date(cuenta.saldoAnclaEn))||+new Date(cuenta.saldoAnclaEn)>=Date.parse(fechaISO)))throw falla("Ancla de cuenta incompatible con el ciclo");const auditoriaContexto=capturar();await serializarEscrituraFuente(u,session);
  const cambio=await D.findOneAndUpdate({_id:c.r.deudaId,usuarioId:u,tipo:"TARJETA_CREDITO",activa:true,moneda:"COP",saldoMinor:deuda.saldoMinor,cupoDisponibleMinor:deuda.cupoDisponibleMinor,cupoTotalMinor:deuda.cupoTotalMinor},{$inc:{saldoMinor:Number(p.deltasSimulados.deudaMinor),cupoDisponibleMinor:Number(p.deltasSimulados.cupoMinor)}},{session,returnDocument:"after"});if(!cambio)throw falla("Tarjeta cambió antes de aplicar el ciclo");
  if(cuenta){const cambioCaja=await C.findOneAndUpdate({_id:cuenta._id,usuarioId:u,activa:true,moneda:"COP",saldoMinor:{$eq:cuenta.saldoMinor}},{$inc:{saldoMinor:Number(p.deltasSimulados.cajaMinor)},$set:{requiereReconciliacion:true}},{session,returnDocument:"after"});if(!cambioCaja)throw falla("La cuenta cambió o no permite el ciclo");}
  const despues={deuda:await fuente(D,c.r.deudaId,u,session),cuenta:cuenta?await fuente(C,cuenta._id,u,session):null},x={version:"FP_EJECUCION_CICLO_TARJETA_V1",usuarioId:u,originalSolicitudId:original,tipoOperacion:t,cicloId:k,tipo,solicitud:s,reciboOriginalHash:c.r.hashActual,cursorAntes:S.canon(c.cursor),antes:{deuda:S.canon(deuda),cuenta:S.canon(cuenta)},despues:S.canon(despues),deltaDeudaMinor:p.deltasSimulados.deudaMinor,deltaCupoMinor:p.deltasSimulados.cupoMinor,deltaCajaMinor:p.deltasSimulados.cajaMinor,fechaISO};
  const e=await registrar({original:c.fuente,tarjeta:c.tarjeta,tipo,cambios:{},idempotencyKey:k,fechaISO,auditoriaContexto,solicitudTarjetaHuella:h,ejecucionTarjetaHuella:sha(x),...(tipo==="RESTAURACION"?{anulacionHash:s.anulacionHash}:{})},{session});verificarEjecucion(x,e,c.r,c.tarjeta);
  const outbox={usuarioId:u,eventId:eventoId(u,k),eventName:tipo==="ANULACION"?"MOVIMIENTO_ANULADO":"MOVIMIENTO_RESTAURADO",aggregateType:"TRANSACCION_PERSONAL",aggregateId:c.r.transaccionId,payload:{transaccionId:e.movimientoId,compensacionHash:e.hashActual,secuencia:e.secuencia,deltaCajaMinor:e.deltaCajaMinor,cicloTarjeta:x}};if(mongoose.mongo.BSON.calculateObjectSize(outbox)>MAX)throw falla("Recibo de ciclo fuera de capacidad",422);await O.create([outbox],{session});const final=await cargar(u,original,t,session),guardado=final.cadena.find(a=>a.idempotencyKey===k);if(!guardado||guardado.hashActual!==e.hashActual)throw falla("Ciclo persistido no verificable");return{duplicado:false,recibo:await recibo(guardado,final,u,original,t,session)};
 },true);}catch(e){if(e.code===11000)throw falla("Ciclo concurrente; conserva la clave y consulta su recibo");throw e;}
}
// El cursor es una referencia comprobable, no una autorización ni un ancla independiente.
// Fija el prefijo inicial: nuevos eventos se ven al volver a consultar desde el inicio.
function leerCursorHistorial(texto,u,original,t){
 if(texto==="")return null;
 try{
  if(typeof texto!=="string"||texto.length>1024||! /^[A-Za-z0-9_-]+$/.test(texto))throw Error();
  const raw=Buffer.from(texto,"base64url");if(raw.toString("base64url")!==texto)throw Error();
  const x=JSON.parse(raw.toString("utf8"));
  if(!x||Object.keys(x).sort().join(",")!=="despues,despuesHash,limite,limiteHash,originalSolicitudId,reciboOriginalHash,tipoOperacion,usuarioId,version"||x.version!=="FP_CURSOR_CICLO_TARJETA_V1"||x.usuarioId!==u||x.originalSolicitudId!==original||x.tipoOperacion!==t||!Number.isSafeInteger(x.despues)||x.despues<1||!Number.isSafeInteger(x.limite)||x.limite<x.despues||!hex(x.despuesHash)||!hex(x.limiteHash)||!hex(x.reciboOriginalHash))throw Error();
  return x;
 }catch{throw falla("Cursor del historial de ciclos no válido",400);}
}
async function listar(usuarioId,originalSolicitudId,tipoOperacion,cursorTexto=""){
 const copia=copiarSolicitudCaja(usuarioId,{originalSolicitudId,tipoOperacion,cursorTexto}),u=String(copia.usuarioId),{originalSolicitudId:original,tipoOperacion:t,cursorTexto:texto}=copia.input;
 identidad(u,original,t);const avance=leerCursorHistorial(texto,u,original,t);await indices();
 return enSesion(async session=>{
  const c=await cargar(u,original,t,session),limite=avance?.limite??c.cursor.secuencia,limiteHash=avance?.limiteHash??c.cursor.hashActual,despues=avance?.despues??0;
  const hashEn=n=>n===0?Reg.GENESIS:c.cadena[n-1]?.hashActual;
  if(limite>c.cursor.secuencia||hashEn(limite)!==limiteHash||avance&&(avance.reciboOriginalHash!==c.r.hashActual||hashEn(despues)!==avance.despuesHash||!c.historial.some(e=>e.secuencia===despues)))throw falla("El prefijo del historial cambió; conserva referencias y vuelve a consultar");
  const elegidos=c.historial.filter(e=>e.secuencia>despues&&e.secuencia<=limite).slice(0,6),verificados=[];
  // También se verifica la fila de anticipación; nunca se devuelve un prefijo de una página dañada.
  for(const e of elegidos)verificados.push(await recibo(e,c,u,original,t,session));
  const filas=verificados.slice(0,5),ultimo=filas.at(-1),siguiente=verificados.length>5?Buffer.from(JSON.stringify({version:"FP_CURSOR_CICLO_TARJETA_V1",usuarioId:u,originalSolicitudId:original,tipoOperacion:t,reciboOriginalHash:c.r.hashActual,limite,limiteHash,despues:ultimo.secuencia,despuesHash:ultimo.hash})).toString("base64url"):null;
  return{version:"FP_HISTORIAL_CICLO_TARJETA_V1",soloLectura:true,certificaEstadoActual:false,instantaneaEntrePaginas:false,usuarioId:u,originalSolicitudId:original,tipoOperacion:t,transaccionId:String(c.r.transaccionId),deudaId:String(c.r.deudaId),reciboOriginalHash:c.r.hashActual,montoMinor:c.r.solicitud.montoMinor,orden:"SECUENCIA_ASC",limite:{secuencia:limite,hash:limiteHash},despues,filas,siguiente};
 });
}
async function cerrar(usuarioId,originalSolicitudId,tipoOperacion,solicitudId,body,opciones={}){
 const copia=copiarSolicitudCaja(usuarioId,{originalSolicitudId,tipoOperacion,solicitudId,body}),u=String(copia.usuarioId),{originalSolicitudId:original,tipoOperacion:t,solicitudId:k,body:b}=copia.input;
 identidad(u,original,t);clave(k);Cierre.decision(b);const capturar=Aud.resolver(u,opciones),h=huellaSolicitud(u,original,t,b.solicitud.tipo,b.solicitud.body);await indices();
 try{return await enSesion(async session=>{
  const c=await cargar(u,original,t,session),e=c.cadena.find(x=>x.idempotencyKey===k),previo=c.cierres.find(x=>x.solicitudId===k);
  if(e){if(e.solicitudTarjetaHuella!==h||e.tipo!==b.solicitud.tipo)throw falla("La clave corresponde a otra aplicación");return{duplicado:true,recibo:await recibo(e,c,u,original,t,session)};}
  if(previo){if(!Cierre.coincide(previo,original,t,b.solicitud)||!igual(previo.decision,{confirmacionCierre:true,motivoCierre:b.motivoCierre}))throw falla("Cierre con otra solicitud o decisión");return{duplicado:true,recibo:Cierre.resumen(previo)};}
  const ctx=capturar();if(ctx.origen!=="HTTP_SOCKET")throw falla("Contexto HTTP de cierre requerido",503);
  await serializarEscrituraFuente(u,session);const r=await Cierre.registrar(u,k,b,c,session,ctx),final=await cargar(u,original,t,session),guardado=final.cierres.find(x=>x.solicitudId===k);
  if(!guardado||guardado.hashActual!==r.hashActual)throw falla("Cierre persistido no recuperable");return{duplicado:false,recibo:Cierre.resumen(guardado)};
 },true);}catch(e){if(e.code===11000)throw falla("Cierre concurrente; conserva la misma clave");throw e;}
}

function leerCursorCierres(texto,u,original,t){
 if(texto==="")return null;
 try{
  if(typeof texto!=="string"||texto.length>1024||! /^[A-Za-z0-9_-]+$/.test(texto))throw Error();
  const raw=Buffer.from(texto,"base64url");if(raw.toString("base64url")!==texto)throw Error();const x=JSON.parse(raw.toString("utf8"));
  if(!x||Object.keys(x).sort().join(",")!=="despues,despuesHash,limite,limiteHash,originalSolicitudId,reciboOriginalHash,tipoOperacion,usuarioId,version"||x.version!=="FP_CURSOR_CIERRES_TARJETA_V1"||x.usuarioId!==u||x.originalSolicitudId!==original||x.tipoOperacion!==t||!Number.isSafeInteger(x.despues)||x.despues<1||!Number.isSafeInteger(x.limite)||x.limite<x.despues||![x.despuesHash,x.limiteHash,x.reciboOriginalHash].every(hex))throw Error();return x;
 }catch{throw falla("Cursor de cierres de tarjeta no válido",400);}
}
async function listarCierres(usuarioId,originalSolicitudId,tipoOperacion,cursorTexto=""){
 const copia=copiarSolicitudCaja(usuarioId,{originalSolicitudId,tipoOperacion,cursorTexto}),u=String(copia.usuarioId),{originalSolicitudId:original,tipoOperacion:t,cursorTexto:texto}=copia.input;
 identidad(u,original,t);const avance=leerCursorCierres(texto,u,original,t);await indices();
 return enSesion(async session=>{
  const c=await cargar(u,original,t,session),head=Cierre.cabeza(c.cursor),limite=avance?.limite??head.secuencia,limiteHash=avance?.limiteHash??head.hash,despues=avance?.despues??0,hashEn=n=>n===0?Reg.GENESIS:c.cierres[n-1]?.hashActual;
  if(limite>head.secuencia||hashEn(limite)!==limiteHash||avance&&(avance.reciboOriginalHash!==c.r.hashActual||hashEn(despues)!==avance.despuesHash||!c.cierres.some(x=>x.secuencia===despues&&x.originalSolicitudId===original&&x.tipoOperacion===t)))throw falla("El prefijo de cierres cambió; conserva referencias y vuelve al inicio");
  const elegidos=c.cierres.filter(x=>x.originalSolicitudId===original&&x.tipoOperacion===t&&x.secuencia>despues&&x.secuencia<=limite).slice(0,6),filas=elegidos.slice(0,5).map(Cierre.resumen),ultimo=filas.at(-1),siguiente=elegidos.length>5?Buffer.from(JSON.stringify({version:"FP_CURSOR_CIERRES_TARJETA_V1",usuarioId:u,originalSolicitudId:original,tipoOperacion:t,reciboOriginalHash:c.r.hashActual,limite,limiteHash,despues:ultimo.secuencia,despuesHash:ultimo.hash})).toString("base64url"):null;
  return{version:"FP_HISTORIAL_CIERRES_TARJETA_V1",soloLectura:true,afectaCaja:false,autorizaGasto:false,certificaEstadoActual:false,instantaneaEntrePaginas:false,usuarioId:u,originalSolicitudId:original,tipoOperacion:t,transaccionId:String(c.r.transaccionId),deudaId:String(c.r.deudaId),reciboOriginalHash:c.r.hashActual,orden:"SECUENCIA_ASC",limite:{secuencia:limite,hash:limiteHash},despues,filas,siguiente};
 });
}
module.exports={consultarVigenciaPago,listarCierres,cerrar,aplicar,consultar,estado,listar,indices,eventoId,huellaSolicitud,verificarEjecucion};
