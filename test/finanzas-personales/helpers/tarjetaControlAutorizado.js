"use strict";
// Invocar solo dentro del fixture Mongo autenticado/aislado autorizado. No conecta,
// provisiona índices/roles, borra bases ni modifica credenciales por su cuenta.
const assert=require("node:assert/strict"),mongoose=require("mongoose"),root="../../../modules/finanzas-personales/";
const S=require(root+"services/tarjetaCreditoPersonal.service"),D=require(root+"models/DeudaPersonal"),C=require(root+"models/cuentaFinanciera.model"),T=require(root+"models/TransaccionPersonal"),O=require(root+"models/outboxPersonal.model"),Cursor=require(root+"models/CursorCompensacionPersonal");
async function probarTarjetaControlAutorizado(){
 const u=new mongoose.Types.ObjectId(),ajeno=new mongoose.Types.ObjectId(),ahora=Date.now(),ancla=new Date(ahora-120000),fecha=new Date(ahora-60000);
 const deuda=await D.create({usuarioId:u,nombre:"Tarjeta sintética r186",tipo:"TARJETA_CREDITO",saldoMinor:1000,cuotaMensualMinor:100,pagoMinimoMinor:100,cupoTotalMinor:5000,cupoDisponibleMinor:4000,tasaMensualPct:0,mesesRestantes:0,diaCorte:1,diaPago:15,moneda:"COP",activa:true});
 const cuenta=await C.create({usuarioId:u,nombre:"EFECTIVO",tipo:"EFECTIVO",moneda:"COP",saldoMinor:2000,saldoAnclaMinor:2000,saldoAnclaEn:ancla,saldoVerificadoEn:ancla,origenSaldo:"USUARIO",requiereReconciliacion:false});
 const foto=async()=>({d:await D.find({usuarioId:u}).lean(),c:await C.find({usuarioId:u}).lean(),t:await T.find({usuarioId:u}).sort({_id:1}).lean(),o:await O.find({usuarioId:u}).sort({_id:1}).lean(),control:await Cursor.findById(String(u)).lean()}),b={deudaId:String(deuda._id),montoMinor:100,concepto:"Operación de ensayo",fecha};
 const compra=await S.comprar(u,b),uno=await foto();assert.equal(compra.impactoCaja,false);assert.equal(uno.c[0].saldoMinor,2000);assert.equal(uno.d[0].saldoMinor,1100);assert.equal(uno.d[0].cupoDisponibleMinor,3900);assert.deepEqual(uno.control,{_id:String(u),revisionCompatibilidad:1,secuencia:0,hashActual:"0".repeat(64)});
 const pago=await S.pagar(u,b),dos=await foto();assert.equal(String(pago.cuentaId),String(cuenta._id));assert.equal(dos.c[0].saldoMinor,1900);assert.equal(dos.d[0].saldoMinor,1000);assert.equal(dos.d[0].cupoDisponibleMinor,4000);assert.equal(dos.control.revisionCompatibilidad,2);assert.equal(dos.t.length,2);assert.equal(dos.o.length,2);
 await assert.rejects(S.pagar(ajeno,b),e=>e.statusCode===404);await assert.rejects(S.pagar(u,{...b,fecha:ancla}),e=>e.statusCode===409);await assert.rejects(S.comprar(u,{...b,montoMinor:5001}),e=>e.statusCode===409);assert.deepEqual(await foto(),dos);
 const crear=O.create;O.create=async()=>{throw Error("TARJETA_OUTBOX_FALLIDO");};try{await assert.rejects(S.pagar(u,b),/TARJETA_OUTBOX_FALLIDO/);}finally{O.create=crear;}assert.deepEqual(await foto(),dos);
 console.log("FP_TARJETA_CONTROL_EXACTITUD: compra sin caja, pago vinculado, rollback conjunto y aislamiento");
}
module.exports={probarTarjetaControlAutorizado};
