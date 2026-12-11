"use strict";
const mongoose=require("mongoose");
const Evento=require("../models/eventoV81.model");
const Cabeza=require("../models/cabezaV81.model");
const {crearEvento,verificarCadena,GENESIS,eventoDesdeDocumentoV81}=require("./cadenaEventosV81.service");
const {proyectarLedger}=require("./proyeccionLedgerV81.service");
// Debe invocarse únicamente en una transacción MongoDB con writeConcern majority.
// No registra efectos en caja: la integración contable requiere conciliación previa.
async function anexarEventoV81(usuarioId,datos,opciones={}){
 if(!mongoose.isValidObjectId(usuarioId))throw new TypeError("Usuario inválido");
 const userId=String(usuarioId);usuarioId=userId;
 if (!datos || typeof datos !== "object" || typeof datos.id !== "string" || !datos.id.trim()) throw new TypeError("eventId obligatorio para idempotencia");
 if(Object.hasOwn(datos,"auditoriaContexto")||Object.hasOwn(datos,"auditoriaCompromiso"))throw Object.assign(new Error("El contexto V81 no proviene de la solicitud"),{statusCode:400});
 const capturar=require("../security/contextoAuditoriaRestitucionV81.service").resolver(userId,{capturarContexto:opciones.capturarContexto});
 datos={...datos}; // Capturar primitivas antes del primer await; no seguir la mutación del llamador.
 if(datos.tipo==="RESTAURACION"){if(datos.id.length>128||typeof datos.corrigeId!=="string"||!datos.corrigeId.trim()||datos.corrigeId.length>128||typeof datos.motivo!=="string"||datos.motivo.length>240)throw Object.assign(new Error("Solicitud de restauración V81 fuera de límites"),{statusCode:400});try{crearEvento({...datos,userId,version:1});}catch(_){throw Object.assign(new Error("Datos de restauración V81 inválidos"),{statusCode:400});}validarFechaRestauracionV81(datos);await exigirIndicesRestauracionV81();}
 const session=await mongoose.startSession();
 try {
  let evento;
  await session.withTransaction(async()=>{
   const existente=await Evento.findOne({usuarioId,eventId:datos.id}).session(session).lean();
   let cabeza=await Cabeza.findOne({usuarioId}).session(session).lean();
   if(!cabeza){
    try {
     await Cabeza.create([{usuarioId,version:0,hashActual:GENESIS}],{session});
    } catch(e) { throw e; } // Un alta concurrente falla: el llamador reintenta toda la operación.
    cabeza={version:0,hashActual:GENESIS};
   }
   // Antes de anexar, comprobar que la cabeza apunta al último evento real.
   // Evita seguir escribiendo si se borró o alteró el evento final.
   const ultimo=cabeza.version>0
    ? await Evento.findOne({usuarioId,version:cabeza.version}).session(session).lean()
    : null;
   if((cabeza.version===0 && cabeza.hashActual!==GENESIS) ||
      (cabeza.version>0 && (!ultimo || ultimo.hashActual!==cabeza.hashActual))) {
    throw Object.assign(new Error("Integridad V81 comprometida: cabeza sin último evento coincidente"),{statusCode:409});
   }
   // La verificación del último hash por sí sola no detecta eventos intermedios eliminados.
   const cantidadEventos=await Evento.countDocuments({usuarioId}).session(session);
   if(cantidadEventos!==cabeza.version){
    throw Object.assign(new Error("Integridad V81 comprometida: cantidad de eventos distinta de la secuencia"),{statusCode:409});
   }
   // Auditoría completa en el snapshot transaccional antes de cada nueva escritura.
   // Conservador (O(n)): reemplazar por checkpoints verificables antes de escalar.
   let cadena=[];
   if(cabeza.version>0){
    const rows=await Evento.find({usuarioId}).sort({version:1}).session(session).lean();
    let validos=false;
    try{
     cadena=rows.map(eventoDesdeDocumentoV81);
     validos=verificarCadena(cadena,cabeza.hashActual);
    }catch(_){validos=false;}
    if(!validos)throw Object.assign(new Error("Integridad V81 comprometida: cadena criptográfica inválida"),{statusCode:409});
   }
   try{proyectarLedger(cadena,userId);}catch(_){throw Object.assign(new Error("Integridad V81 comprometida: estado contable no conciliable"),{statusCode:409});}
   // Incluso un reintento idempotente debe pasar la auditoría del ledger.
   if(existente){
    const candidato=crearEvento({...datos,...(existente.auditoriaContexto===undefined?{}:{auditoriaContexto:existente.auditoriaContexto}),userId,version:existente.version},existente.hashAnterior);
    if(candidato.hashActual!==existente.hashActual)throw Object.assign(new Error("Identificador reutilizado con contenido diferente"),{statusCode:409});
    evento=candidato;
    return;
   }
   if(["CORRECCION","ANULACION","RESTAURACION"].includes(datos.tipo)){
    if(typeof datos.corrigeId!=="string"||!datos.corrigeId.trim())throw Object.assign(new Error("Referencia de compensación obligatoria"),{statusCode:400});
    if(datos.tipo==="CORRECCION"&&(typeof datos.montoCentavos!=="bigint"||datos.montoCentavos<=0n))throw Object.assign(new Error("Corrección V81 exige un monto positivo en centavos"),{statusCode:400});
    if(["CORRECCION","ANULACION"].includes(datos.tipo)&&!cadena.some(e=>e.id===datos.corrigeId&&(e.tipo==="INGRESO"||e.tipo==="GASTO"||datos.tipo==="ANULACION"&&e.tipo==="RESTAURACION")))throw Object.assign(new Error("Movimiento original inexistente para este usuario"),{statusCode:409});
    if(["ANULACION","RESTAURACION"].includes(datos.tipo)&&datos.montoCentavos!==0n)throw Object.assign(new Error("Anulación/restauración debe tener monto cero"),{statusCode:400});
   }
   const version=cabeza.version+1;
   evento=crearEvento({...datos,...(datos.tipo==="RESTAURACION"?{auditoriaContexto:JSON.parse(JSON.stringify(capturar()))}:{}),userId,version},cabeza.hashActual);
   try{proyectarLedger([...cadena,evento],userId);}catch(_){throw Object.assign(new Error(["CORRECCION","ANULACION"].includes(datos.tipo)?"Movimiento ya anulado: no admite nuevas compensaciones o referencia de ciclo obsoleta":"Referencia o estado V81 no conciliable para este propietario"),{statusCode:409});}
   // Comparación y sustitución: solo una escritura puede avanzar esta versión.
   const update=await Cabeza.updateOne({usuarioId,version:cabeza.version,hashActual:cabeza.hashActual},
     {$set:{version,hashActual:evento.hashActual}},{session});
   if(update.modifiedCount!==1)throw Object.assign(new Error("Conflicto de concurrencia en ledger V81: reintenta con el mismo eventId"),{statusCode:409,codigo:"REINTENTAR_MISMO_ID"});
   await Evento.create([{usuarioId,eventId:evento.id,version,tipo:evento.tipo,
    montoCentavos:evento.montoCentavos.toString(),fechaContable:evento.fechaContable,
    timestamp:evento.timestamp,corrigeId:evento.corrigeId||null,motivo:evento.motivo||null,
    tipoCorregido:evento.tipoCorregido||null,...(evento.tipo==="RESTAURACION"?{anulacionHash:evento.anulacionHash,confirmacion:true,auditoriaContexto:evento.auditoriaContexto}:{}),hashAnterior:evento.hashAnterior,hashActual:evento.hashActual}],{session});
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});
  return evento;
 } catch(error) {
  throw normalizarErrorTransaccionalV81(error);
 } finally {await session.endSession();}
}
// Los conflictos transitorios no prueban que la operación no se haya confirmado.
// El cliente debe recuperar el resultado reintentando con exactamente el mismo eventId.
function normalizarErrorTransaccionalV81(error){
 if(error && error.code===11000)
  return Object.assign(new Error("Conflicto de clave única: reintenta con el mismo eventId"),{statusCode:409,codigo:"REINTENTAR_MISMO_ID"});
 if(error && (
  error.code===112 || error.code===251 ||
  error.hasErrorLabel?.("TransientTransactionError")===true ||
  error.hasErrorLabel?.("UnknownTransactionCommitResult")===true ||
  error.errorLabels?.includes?.("TransientTransactionError") ||
  error.errorLabels?.includes?.("UnknownTransactionCommitResult")
 )){
  return Object.assign(new Error("Resultado transaccional incierto: reintenta con el mismo eventId"),{statusCode:409,codigo:"REINTENTAR_MISMO_ID"});
 }
 return error;
}
async function exigirIndicesRestauracionV81(){
 let indices;try{indices=await Evento.collection.indexes();}catch(_){throw Object.assign(new Error("Índice de restauración V81 no disponible"),{statusCode:503});}
 if(!Array.isArray(indices)||!indices.some(x=>x?.name==="fp_v81_restauracion_unica_v1"&&x.unique===true&&x.sparse!==true&&!x.collation&&x.key&&Object.keys(x.key).join(",")==="usuarioId,tipo,corrigeId"&&Object.values(x.key).every(v=>v===1)&&Object.keys(x.partialFilterExpression||{}).length===1&&x.partialFilterExpression.tipo==="RESTAURACION"))throw Object.assign(new Error("Índice único de restauración V81 no verificado"),{statusCode:503});
}
function validarFechaRestauracionV81({timestamp,fechaContable}){
 const {fechaVerificable,diaCivilBogota}=require("./fechaPersonal.service"),fecha=typeof timestamp==="string"?fechaVerificable(timestamp):null;
 if(!fecha||+fecha>Date.now()||fechaContable!==new Date(diaCivilBogota(fecha)).toISOString().slice(0,10))throw Object.assign(new Error("Fecha de restauración V81 inválida o futura"),{statusCode:400});
}
async function restaurarEventoV81(usuarioId,solicitud,opciones={}){
 const campos=["id","anulacionId","anulacionHash","fechaContable","timestamp","motivo","confirmacion"];
 if(!solicitud||Object.getPrototypeOf(solicitud)!==Object.prototype||Object.keys(solicitud).some(k=>!campos.includes(k)))throw Object.assign(new Error("Solicitud de restauración V81 inválida"),{statusCode:400});
 const {id,anulacionId,anulacionHash,fechaContable,timestamp,motivo,confirmacion}=solicitud;
 if(typeof id!=="string"||!id.trim()||id.length>128||typeof anulacionId!=="string"||!anulacionId.trim()||anulacionId.length>128||typeof motivo!=="string"||!motivo.trim()||motivo.length>240||confirmacion!==true||typeof anulacionHash!=="string"||!/^[a-f0-9]{64}$/.test(anulacionHash))throw Object.assign(new Error("Confirma motivo y anulación exacta para restaurar V81"),{statusCode:400});
 const evento=await anexarEventoV81(usuarioId,{id,tipo:"RESTAURACION",montoCentavos:0n,corrigeId:anulacionId,anulacionHash,confirmacion,fechaContable,timestamp,motivo},opciones);
 return Object.freeze({confirmado:true,evento,modificaCaja:false,certificaEstadoActual:false});
}
module.exports={anexarEventoV81,normalizarErrorTransaccionalV81,restaurarEventoV81,exigirIndicesRestauracionV81};
