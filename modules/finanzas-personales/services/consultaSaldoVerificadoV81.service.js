"use strict";
const mongoose=require("mongoose");
const Evento=require("../models/eventoV81.model");
const Cabeza=require("../models/cabezaV81.model");
const {verificarCadena,eventoDesdeDocumentoV81}=require("./cadenaEventosV81.service");
const {proyectarLedger}=require("./proyeccionLedgerV81.service");
// La verificación y la proyección comparten la misma instantánea de MongoDB.
async function consultarSaldoVerificadoV81(usuarioId){
 if(!mongoose.isValidObjectId(usuarioId))throw new TypeError("Usuario inválido");
 const session=await mongoose.startSession();
 try{
  return await session.withTransaction(async()=>{
   const cabeza=await Cabeza.findOne({usuarioId}).session(session).lean();
   const rows=await Evento.find({usuarioId}).sort({version:1}).session(session).lean();
   if(!cabeza||!Number.isSafeInteger(cabeza.version)||rows.length!==cabeza.version)
    return {integridad:"FALLIDA",cantidad:rows.length};
   try{require("./formatoLedgerV81.service").exigirCabeza(cabeza);}catch{return{integridad:"FALLIDA",cantidad:rows.length};}
   let eventos;
   try{eventos=rows.map(eventoDesdeDocumentoV81);}
   catch(_){return {integridad:"FALLIDA",cantidad:rows.length};}
   if(!verificarCadena(eventos,cabeza.hashActual))return {integridad:"FALLIDA",cantidad:rows.length};
   try{
    const proyeccion=proyectarLedger(eventos,String(usuarioId));
    return {integridad:"VERIFICADA",cantidad:rows.length,saldoCentavos:proyeccion.saldoCentavos.toString(),ingresosCentavos:proyeccion.ingresosCentavos.toString(),gastosCentavos:proyeccion.gastosCentavos.toString()};
   }catch(_){return {integridad:"NO_CONCILIABLE",cantidad:rows.length};}
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
 }finally{await session.endSession();}
}
module.exports={consultarSaldoVerificadoV81};
