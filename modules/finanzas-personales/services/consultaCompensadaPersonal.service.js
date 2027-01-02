"use strict";
const mongoose=require("mongoose");
const Transaccion=require("../models/TransaccionPersonal");
const Evento=require("../models/EventoCompensatorioPersonal");
const Cursor=require("../models/CursorCompensacionPersonal");
const {vigente}=require("./estadoCompensadoPersonal.service");
const {verificarCadena,originalDesdeFuente,validarDocumento}=require("./eventoCompensatorioPersonal.service");
const Registro=require("./auditoriaRegistroPersonal.service");
const {leerCadenaBson,MAX_EVENTOS}=require("./bytesCompensacionPersonal.service");
function fuenteVisible(f){const {auditoriaRegistro,...visible}=f;return visible;}
const GENESIS="0".repeat(64),MAX_MOVIMIENTOS=5000;
function integridad(){throw new Error("INTEGRIDAD_LEDGER: lectura compensada inconsistente");}
// Recibe la cadena COMPLETA del usuario. Un subconjunto no permite verificar el cursor.
function proyectar({usuarioId,fuentes,eventos,cursor}){
 if(!Array.isArray(fuentes)||!Array.isArray(eventos))integridad();
 for(const e of eventos)validarDocumento(e,usuarioId);
 if(eventos.some(e=>e.usuarioId!==usuarioId)||
    !verificarCadena(eventos,{prevHash:GENESIS}))integridad();
 if(cursor){
  if(cursor._id!==usuarioId||cursor.secuencia!==eventos.length||
     cursor.hashActual!==(eventos.at(-1)?.hashActual||GENESIS))integridad();
 }else if(eventos.length)integridad();
 const porMovimiento=new Map();
 for(const e of eventos){
  const historial=porMovimiento.get(e.movimientoId)||[];
  historial.push(e);porMovimiento.set(e.movimientoId,historial);
 }
 const ids=new Set();
 return fuentes.map(f=>{
  const id=String(f._id);
  if(String(f.usuarioId)!==usuarioId||ids.has(id))integridad();
  ids.add(id);
  Registro.verificar(f);
  const visible=fuenteVisible(f);
  const historial=porMovimiento.get(id)||[];
  if(!historial.length)return Object.freeze(visible);
  if(f.estado!=="ACTIVA")integridad();
  for(const e of historial)if(e.tarjeta)require("./contratoCompensacionTarjetaPersonal.service").verificarFuente(e,f);
  const original=originalDesdeFuente(f);
  const estado=vigente(original,historial);
  const {usuarioId:_,movimientoId:__,...campos}=estado.actual;
  return Object.freeze({...visible,...campos,estado:estado.anulado?"ANULADA":"ACTIVA",
   compensacionHash:historial.at(-1).hashActual,...(historial[0].tarjeta?{compensacionTarjeta:true}:{})});
 });
}
// Para reconstruir saldos desde anclas se conserva el flujo original y se añaden
// los deltas en la fecha de compensación. No reubicar el efecto en la fecha del gasto.
function proyectarCaja(datos){
 proyectar(datos); // valida cadena completa, cursor, fuente y estado de cada movimiento.
 const porId=new Map(datos.fuentes.map(f=>[String(f._id),f]));
 if(datos.eventos.some(e=>!porId.has(e.movimientoId)))integridad();
 const rows=datos.fuentes.filter(f=>f.estado!=="ANULADA").map(fuenteVisible);
 for(const e of datos.eventos){
  const fuente=porId.get(e.movimientoId);if(!fuente)continue;
  // Reclasificar un cobro de trabajo no cambia la caja ni su fecha de entrada.
  if(e.version===3&&e.tipo==="CORRECCION"&&e.deltaCajaMinor==="0"&&fuente.prestamoId&&
   ((e.original.tipo==="COBRO_PRESTAMO"&&e.cambios.tipo==="INGRESO")||
    (e.original.tipo==="INGRESO"&&e.cambios.tipo==="COBRO_PRESTAMO")))continue;
  if(e.tarjeta?.tipoOperacion==="COMPRA"){if(e.deltaCajaMinor!=="0")integridad();continue;}
  const tarjetaPago=e.tarjeta?.tipoOperacion==="PAGO"&&[8,9].includes(e.version)&&["ANULACION","RESTAURACION"].includes(e.tipo);
  const deuda=fuente.tipo==="PAGO_DEUDA";
  const restauracionCuota=deuda&&e.version===6&&e.tipo==="RESTAURACION"&&!fuente.prestamoId;
  const credito=deuda&&(e.version===4&&e.tipo==="ANULACION"||e.version===7&&e.tipo==="RESTAURACION")&&e.original.prestamoId===String(fuente.prestamoId);
  if((fuente.impactoCaja!==true&&!(deuda&&fuente.impactoCaja===false))||
     (deuda&&e.tipo!=="ANULACION"&&!restauracionCuota&&!credito&&!tarjetaPago)||fuente.medioPago==="CREDITO"||fuente.recurrente||
     (fuente.recurrenteOrigenId&&!(e.tipo==="ANULACION"||e.tipo==="RESTAURACION"&&e.version===5&&fuente.tipo==="GASTO"))||(fuente.prestamoId&&!credito))integridad();
  const delta=BigInt(e.deltaCajaMinor);if(delta===0n)continue;
  const monto=Number(delta<0n?-delta:delta);
  if(!Number.isSafeInteger(monto))integridad();
  rows.push({_id:new mongoose.Types.ObjectId(e.hashActual.slice(0,24)),
   usuarioId:fuente.usuarioId,cuentaId:fuente.cuentaId,cuenta:fuente.cuenta,moneda:"COP",
   tipo:delta>0n?"INGRESO":"GASTO",montoMinor:monto,impactoCaja:true,
   medioPago:fuente.medioPago,estado:"ACTIVA",fecha:new Date(e.fechaISO),
   compensacionHash:e.hashActual,movimientoOrigenId:fuente._id});
 }
 return rows;
}
// Consulta de transición, acotada y sin rutas: fallar explícitamente antes de devolver un
// resultado parcial. Filtros mutables se aplican DESPUÉS de reconstruir el estado vigente.
async function leerPeriodo({usuarioId,desde,hasta,tipo,categoria,incluirAnuladas=false},{session:externa,modoCaja=false}={},referencias=null){
 if(!mongoose.isObjectIdOrHexString(usuarioId))throw new TypeError("Usuario inválido");
 if(typeof desde!=="string"||typeof hasta!=="string")throw new TypeError("Período inválido");
 const inicio=new Date(desde),fin=new Date(hasta);
 if(!Number.isFinite(+inicio)||!Number.isFinite(+fin)||inicio>=fin)throw new TypeError("Período inválido");
 if(tipo!==undefined&&!["INGRESO","GASTO"].includes(tipo)||
    categoria!==undefined&&(typeof categoria!=="string"||!categoria.trim()||categoria.length>80)||
    typeof incluirAnuladas!=="boolean")throw new TypeError("Filtros inválidos");
 if(externa&&(typeof externa.inTransaction!=="function"||!externa.inTransaction()))throw new TypeError("Transacción externa activa requerida");
 const session=externa||await mongoose.startSession();
 try{
  let resultado;
  const leer=async()=>{
   const fuentes=await Transaccion.find({usuarioId,moneda:"COP",fecha:{$gte:inicio,$lt:fin}}).select("+auditoriaRegistro")
    .sort({fecha:1,_id:1}).limit(MAX_MOVIMIENTOS+1).maxTimeMS(5000).session(session).lean();
   const eventos=await leerCadenaBson(Evento,String(usuarioId),session);
   if(fuentes.length>MAX_MOVIMIENTOS||eventos.length>MAX_EVENTOS)
    throw Object.assign(new Error("Consulta compensada excede el límite verificable"),{statusCode:422});
   const cursor=await Cursor.findById(String(usuarioId)).maxTimeMS(5000).session(session).lean();
   const proyeccion=(modoCaja?proyectarCaja:proyectar)({usuarioId:String(usuarioId),fuentes,eventos,cursor});
   if(referencias){const porHash=new Map(eventos.map(e=>[e.hashActual,e]));
    if(referencias.some(c=>{const e=porHash.get(c.hash);return !e||e.movimientoId!==c.movimientoId||e.secuencia!==c.secuencia||e.tipo!=="CORRECCION"||e.cambios?.tipo!=="INGRESO"||e.deltaCajaMinor!=="0";}))throw Object.assign(Error("Compensaciones conservadas no verificables"),{statusCode:409});
   }
   resultado=proyeccion.filter(f=>
    (incluirAnuladas||f.estado!=="ANULADA")&&(tipo===undefined||f.tipo===tipo)&&
    (categoria===undefined||f.categoria===categoria));
  };
  if(externa)await leer();
  else await session.withTransaction(leer,{readConcern:{level:"snapshot"},readPreference:"primary"});
  return resultado;
 }finally{if(!externa)await session.endSession();}
}
// Entrada solo del servidor: captura referencias históricas antes de cualquier await.
// La evidencia se contrasta con la MISMA cadena completa/cursor/fuentes del snapshot.
async function verificarReferenciasTrabajo(usuarioId,referencias,{session}={}){
 if(!Array.isArray(referencias)||referencias.length>5000||referencias.some(c=>!c||!mongoose.isObjectIdOrHexString(c.movimientoId)||typeof c.hash!=="string"||!/^[a-f0-9]{64}$/.test(c.hash)||!Number.isSafeInteger(c.secuencia)||c.secuencia<1))throw Object.assign(Error("Referencias de revisión no verificables"),{statusCode:409});
 const capturadas=referencias.map(c=>({movimientoId:String(c.movimientoId),hash:c.hash,secuencia:c.secuencia}));
 if(new Set(capturadas.map(c=>c.movimientoId)).size!==capturadas.length||new Set(capturadas.map(c=>c.hash)).size!==capturadas.length)throw Object.assign(Error("Referencias de revisión no verificables"),{statusCode:409});
 await leerPeriodo({usuarioId:String(usuarioId),desde:"0001-01-01T00:00:00.000Z",hasta:"9999-12-31T23:59:59.999Z"},{session},capturadas);
}
async function consultarPeriodo(parametros,opciones){return leerPeriodo(parametros,opciones);}
async function consultarCaja(usuarioId,{session}={}){
 return consultarPeriodo({usuarioId,desde:"0001-01-01T00:00:00.000Z",hasta:"9999-12-31T23:59:59.999Z"},
  {session,modoCaja:true});
}
module.exports={proyectar,proyectarCaja,consultarPeriodo,consultarCaja,verificarReferenciasTrabajo};
