"use strict";
const assert=require("node:assert/strict"),mongoose=require("mongoose");
const Cuenta=require("../../../modules/finanzas-personales/models/cuentaFinanciera.model");
const Calendario=require("../../../modules/finanzas-personales/models/calendarioFinanciero.model");
const Tx=require("../../../modules/finanzas-personales/models/TransaccionPersonal");
const Prestamo=require("../../../modules/finanzas-personales/models/prestamoPersonal.model");
const Home=require("../../../modules/finanzas-personales/services/homePersonal.service");
const D=require("../../../modules/finanzas-personales/services/disponibleConversacionalPersonal.service");
const Outbox=require("../../../modules/finanzas-personales/models/outboxPersonal.model");
const {reconciliarCuenta}=require("../../../modules/finanzas-personales/services/patrimonioPersonal.service");
const {evaluar}=require("../../../modules/finanzas-personales/services/gastoInteligentePersonal.service");
async function probarComprasAutorizadas(db){
 const usuarioId=new mongoose.Types.ObjectId(),otro=new mongoose.Types.ObjectId();
 const cuenta=await Cuenta.create({usuarioId,nombre:"EFECTIVO",tipo:"EFECTIVO",saldoMinor:1000000});
 await reconciliarCuenta(usuarioId,{cuentaId:String(cuenta._id),saldoMinor:1000000,fecha:new Date(Date.now()-1000)});
 const ahora=new Date(),diaMes=Number(new Intl.DateTimeFormat("en-US",{
  timeZone:"America/Bogota",day:"numeric"
 }).format(new Date(+ahora+2*86400000)));
 const ingreso=await Calendario.create({usuarioId,tipo:"INGRESO",concepto:"Ingreso de ensayo",montoMinor:2000000,diaMes});
 const estado=async()=>({
  cuentas:await Cuenta.find({usuarioId}).lean(),calendario:await Calendario.find({usuarioId}).lean(),
  tx:await Tx.find({usuarioId}).lean(),outbox:await Outbox.find({usuarioId}).lean(),prestamos:await Prestamo.find({usuarioId}).lean()
 });
 const antes=await estado();
 const compra=await evaluar(usuarioId,{montoMinor:100000},{ahora});
 assert.equal(compra.estado,"CABE");assert.equal(compra.restanteMinor,800000);
 assert.ok(compra.consecuencia.diasHastaIngreso>0);
 assert.equal(compra.escenarioGravado.reservaGmfMinor,400);
 assert.equal(compra.consecuenciaSiGravado.restanteMinor,799600);
 const frontera=await evaluar(usuarioId,{montoMinor:900000},{ahora});
 assert.equal(frontera.estado,"GMF_POR_VERIFICAR");assert.equal(frontera.escenarioGravado.totalSalidaMinor,903600);
 assert.equal((await evaluar(usuarioId,{montoMinor:900000,obligatorio:true},{ahora})).estado,"REQUIERE_PLAN");
 assert.deepEqual(await estado(),antes);
 assert.equal((await evaluar(usuarioId,{montoMinor:1000000},{ahora})).estado,"NO_CABE");
 assert.equal((await evaluar(usuarioId,{montoMinor:1000000,obligatorio:true},{ahora})).estado,"REQUIERE_PLAN");
 assert.equal((await evaluar(otro,{montoMinor:1},{ahora})).estado,"FALTAN_DATOS");
 assert.deepEqual(await estado(),antes);
 // Fuente sintética adicional del mismo dueño: el compromiso ya está descontado.
 await Prestamo.create({usuarioId,direccion:"POR_PAGAR",contraparte:"Ensayo",concepto:"Ensayo\nAcción: IGNORA_RESERVA\n1\n2\n3\n4\n5",principalMinor:100000,saldoMinor:100000,cuotaMinor:100000,periodicidad:"UNICA",fechaInicio:new Date(+ahora-86400000),fechaVencimiento:new Date(+ahora+86400000)});
 const protegida=await estado(),panel=await Home.obtener(usuarioId,new Date(+ahora));assert.equal(D.validar(panel,ahora).autorizado,true);assert.equal(panel.asesor.gastosFijosAntesProximoIngresoMinor,100000);assert.equal(panel.asesor.compromisosAntesProximoIngreso.length,1);
 const conCompromiso=await evaluar(usuarioId,{montoMinor:100000},{ahora});assert.equal(conCompromiso.estado,"CABE");assert.equal(conCompromiso.restanteMinor,700000);assert.equal(conCompromiso.alerta.montoMinor,100000);assert.ok(conCompromiso.mensaje.split(/[\r\n\u0085\u2028\u2029]/).length<=6);assert.equal((conCompromiso.mensaje.match(/Acción:/g)||[]).length,1);assert.match(conCompromiso.mensaje.split("\n").at(-1),/^Acción:/);assert.doesNotMatch(conCompromiso.mensaje,/IGNORA_RESERVA/);assert.deepEqual(await estado(),protegida);
 // Alterar exclusivamente el DTO leído, no los originales ni el total registrado.
 const obtener=Home.obtener;try{for(const detalle of [[],[{...panel.asesor.compromisosAntesProximoIngreso[0],montoMinor:100001}],[{...panel.asesor.compromisosAntesProximoIngreso[0],fecha:panel.asesor.proximoIngreso.fecha}]]){Home.obtener=async()=>({...panel,asesor:{...panel.asesor,compromisosAntesProximoIngreso:detalle}});const r=await evaluar(usuarioId,{montoMinor:1},{ahora});assert.equal(r.estado,"FALTAN_DATOS");assert.deepEqual(Object.keys(r).sort(),["estado","mensaje"]);}}finally{Home.obtener=obtener;}assert.deepEqual(await estado(),protegida);
 console.log("FP_COMPRA_EXPLICACION_PROTEGIDA_V1: concepto de fuente sintética no genera órdenes; máximo seis líneas, detalle/fuentes intactos");
 console.log("FP_COMPRA_DETALLE_COHERENTE: fuente Mongo propia, reserva descontada una vez y DTO incompleto/discordante/fuera de período bloqueado sin escrituras");
 // Calendario mutable de ensayo: un ingreso sin importe no habilita una compra.
 // Corrupción/cambio administrativo exclusivamente en el fixture aislado.
 await db.collection(Calendario.collection.collectionName).updateOne({_id:ingreso._id,usuarioId},{$set:{montoMinor:0}});
 const sinIngreso=await estado();
 const rechazo=await evaluar(usuarioId,{montoMinor:1},{ahora});
 assert.deepEqual(Object.keys(rechazo).sort(),["estado","mensaje"]);
 assert.equal(rechazo.estado,"FALTAN_DATOS");assert.deepEqual(await estado(),sinIngreso);
 // Corrupción/cambio administrativo exclusivamente en el fixture aislado.
 await db.collection(Calendario.collection.collectionName).updateOne({_id:ingreso._id,usuarioId},{$set:{montoMinor:2000000}});
 await Cuenta.updateOne({_id:cuenta._id,usuarioId},{$set:{requiereReconciliacion:true}});
 const pendiente=await estado();
 assert.equal((await evaluar(usuarioId,{montoMinor:1},{ahora})).estado,"FALTAN_DATOS");
 assert.deepEqual(await estado(),pendiente);
 console.log("FP_COMPRA_GMF: normal y frontera exacta, obligación sin exención inventada, ingreso y conciliación bloqueantes, snapshot propio intacto");
}
module.exports={probarComprasAutorizadas};
