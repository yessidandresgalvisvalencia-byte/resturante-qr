"use strict";
const assert=require("node:assert/strict"),mongoose=require("mongoose");
const Borrador=require("../../../modules/finanzas-personales/models/borradorFinanciero.model");
const Cuenta=require("../../../modules/finanzas-personales/models/cuentaFinanciera.model");
const Tx=require("../../../modules/finanzas-personales/models/TransaccionPersonal");
const Outbox=require("../../../modules/finanzas-personales/models/outboxPersonal.model");
const Recibo=require("../../../modules/finanzas-personales/models/reciboAprobacionPersonal.model");
const {aprobar}=require("../../../modules/finanzas-personales/services/aprobacionConversacional.service");
const {reconciliarCuenta}=require("../../../modules/finanzas-personales/services/patrimonioPersonal.service");
async function probarTransferenciasConversacionalesAutorizadas(){
 const fecha=new Date(Date.now()-3600000);
 async function fixture(){
  const usuarioId=new mongoose.Types.ObjectId();
  const crear=(nombre,saldoMinor)=>Cuenta.create({usuarioId,nombre,tipo:"EFECTIVO",saldoMinor,
   saldoAnclaMinor:saldoMinor,saldoAnclaEn:fecha,saldoVerificadoEn:fecha,origenSaldo:"USUARIO",requiereReconciliacion:false});
  return {usuarioId,origen:await crear("EFECTIVO",10000),destino:await crear("NEQUI",2000)};
 }
 const draft=(f,montoMinor=3000,tipo="TRANSFERENCIA_PROPIA",cuentaDestino="NEQUI")=>Borrador.create({
  usuarioId:f.usuarioId,canal:"TEXTO",textoOriginal:(tipo==="AHORRO_ACTIVO"?"Ahorré ":"Pasé ")+montoMinor+" pesos de efectivo a "+cuentaDestino,
  items:[{tipo,montoMinor,cuentaOrigen:"EFECTIVO",cuentaDestino,concepto:"Traspaso",categoria:"Ahorro",fecha,confianza:100,estado:"LISTO"}]});
 const estado=async f=>({cuentas:await Cuenta.find({usuarioId:f.usuarioId}).sort({_id:1}).lean(),
  tx:await Tx.find({usuarioId:f.usuarioId}).sort({_id:1}).lean(),
  outbox:await Outbox.find({usuarioId:f.usuarioId}).sort({_id:1}).lean(),
  borradores:await Borrador.find({usuarioId:f.usuarioId}).sort({_id:1}).lean(),
  recibos:await Recibo.find({usuarioId:f.usuarioId}).sort({_id:1}).lean()});
 const f=await fixture(),b=await draft(f),recibos=require("../../../modules/finanzas-personales/services/reciboAprobacionPersonal.service"),solicitud={confirmacion:true,versionBorrador:recibos.versionBorrador(await Borrador.findById(b._id).lean()),solicitudId:"traspaso_"+require("node:crypto").randomUUID()};
 const primera=await aprobar(f.usuarioId,b._id,null,solicitud);
 assert.equal((await Cuenta.findById(f.origen._id).lean()).saldoMinor,7000);
 assert.equal((await Cuenta.findById(f.destino._id).lean()).saldoMinor,5000);
 const cuentas=(await estado(f)).cuentas;
 assert.equal(cuentas.reduce((n,c)=>n+BigInt(c.saldoMinor),0n),12000n);
 assert.ok(cuentas.every(c=>c.requiereReconciliacion));
 assert.equal(await Tx.countDocuments({usuarioId:f.usuarioId}),0,"Un traspaso no se presenta como ingreso o gasto");
 const evento=await Outbox.findOne({usuarioId:f.usuarioId}).lean();
 assert.equal(evento.aggregateType,"TRANSFERENCIA_PROPIA");
 assert.equal(evento.payload.origenId,String(f.origen._id));assert.equal(evento.payload.destinoId,String(f.destino._id));
 const antesReplay=await estado(f);
 const repetida=await aprobar(f.usuarioId,b._id,null,solicitud),consultada=await recibos.consultar(f.usuarioId,solicitud.solicitudId);
 assert.equal(repetida.recibo.duplicado,true);assert.equal(repetida.recibo.hash,primera.recibo.hash);assert.equal(consultada.hash,primera.recibo.hash);
 assert.equal(consultada.traspasos.alcance,"ESTA_APROBACION");assert.equal(consultada.traspasos.certificaSaldoActual,false);assert.deepEqual(consultada.traspasos,primera.recibo.traspasos);
 assert.deepEqual(await estado(f),antesReplay,"Consultar/repetir recibo tras respuesta perdida no duplica caja ni outbox");
 const Evento=require("../../../modules/finanzas-personales/services/eventoTraspasoConversacionalPersonal.service"),guardado=await Recibo.findOne({usuarioId:f.usuarioId,solicitudId:solicitud.solicitudId}).lean(),mov=guardado.resultado.operaciones[0].eventoFinanciero;
 assert.equal(guardado.resultado.traspasosVersion,Evento.VERSION);assert.equal(mov.origen.saldoAnteriorMinor,10000);assert.equal(mov.origen.saldoPosteriorMinor,7000);assert.equal(mov.destino.saldoAnteriorMinor,2000);assert.equal(mov.destino.saldoPosteriorMinor,5000);assert.equal(mov.outboxEventId,evento.eventId);Evento.verificarRecibo(guardado);
 // Solo outbox sintético del fixture: ausencia por referencia/payload alterado fallan cerrado.
 for(const cambio of [{eventId:require("node:crypto").randomUUID()},{payload:{...evento.payload,montoMinor:3001}}]){
  await Outbox.collection.updateOne({_id:evento._id,usuarioId:f.usuarioId},{$set:cambio});
  const alterado=await estado(f);try{await assert.rejects(recibos.consultar(f.usuarioId,solicitud.solicitudId),e=>e.statusCode===409);await assert.rejects(aprobar(f.usuarioId,b._id,null,solicitud),e=>e.statusCode===409);await assert.rejects(require("../../../modules/finanzas-personales/services/patrimonioPersonal.service").snapshot(f.usuarioId),e=>e.statusCode===409);await assert.rejects(reconciliarCuenta(f.usuarioId,{cuentaId:f.origen._id,saldoMinor:7000,fecha:new Date()}),e=>e.statusCode===409);assert.deepEqual(await estado(f),alterado);assert.deepEqual(await Recibo.findById(guardado._id).lean(),guardado);}finally{await Outbox.collection.updateOne({_id:evento._id,usuarioId:f.usuarioId},{$set:{eventId:evento.eventId,payload:evento.payload}});}
 }
 assert.deepEqual(await estado(f),antesReplay);

 await assert.rejects(aprobar(f.usuarioId,b._id),e=>e.statusCode===404);
 for(const cuentaId of [f.origen._id,f.destino._id]){
  await assert.rejects(reconciliarCuenta(f.usuarioId,{cuentaId,saldoMinor:1,fecha:new Date(+evento.createdAt-1)}),e=>e.statusCode===409);
 }
 assert.deepEqual(await estado(f),antesReplay);
 // La fecha protegida no depende de createdAt mutable del transporte sintético.
 await Outbox.collection.updateOne({_id:evento._id,usuarioId:f.usuarioId},{$set:{createdAt:new Date(Date.now()-7200000)}});
 try{await assert.rejects(reconciliarCuenta(f.usuarioId,{cuentaId:f.origen._id,saldoMinor:7000,fecha:new Date(mov.fechaRegistro)}),e=>e.statusCode===409);}finally{await Outbox.collection.updateOne({_id:evento._id,usuarioId:f.usuarioId},{$set:{createdAt:evento.createdAt}});}
 assert.deepEqual(await estado(f),antesReplay);
 // Ahorro explícito a una cuenta propia existente, nunca EFECTIVO/AHORRO inferidos.
 await Cuenta.create({usuarioId:f.usuarioId,nombre:"AHORRO",tipo:"AHORROS",saldoMinor:0});
 const ahorro=await draft(f,2000,"AHORRO_ACTIVO","AHORRO");await aprobar(f.usuarioId,ahorro._id);
 assert.equal((await Cuenta.findOne({usuarioId:f.usuarioId,nombre:"AHORRO"}).lean()).saldoMinor,2000);
 assert.equal((await Cuenta.findById(f.origen._id).lean()).saldoMinor,5000);
 assert.equal((await estado(f)).cuentas.reduce((n,c)=>n+BigInt(c.saldoMinor),0n),12000n);
 for(const caso of ["insuficiente","overflow","fraccion","moneda","misma","outbox","recibo","crear-destino"]){
  const x=await fixture();
  if(caso==="overflow")await Cuenta.updateOne({_id:x.destino._id},{$set:{saldoMinor:Number.MAX_SAFE_INTEGER}});
  if(caso==="fraccion")await Cuenta.collection.updateOne({_id:x.destino._id},{$set:{saldoMinor:1.5}});
  if(caso==="moneda")await Cuenta.collection.updateOne({_id:x.destino._id},{$set:{moneda:"USD"}});
  const d=await draft(x,caso==="insuficiente"?10001:100,
   "TRANSFERENCIA_PROPIA",caso==="misma"?"EFECTIVO":caso==="crear-destino"?"NUEVA":"NEQUI");
  const antes=await estado(x),crear=Outbox.create,crearRecibo=Recibo.create;
  if(caso==="outbox")Outbox.create=async()=>{throw Error("OUTBOX_TRANSFER_FALLIDO");};
  if(caso==="recibo")Recibo.create=async()=>{throw Error("RECIBO_TRASPASO_FALLIDO");};
  try{await assert.rejects(aprobar(x.usuarioId,d._id),e=>caso==="outbox"?e.message==="OUTBOX_TRANSFER_FALLIDO":caso==="recibo"?e.message==="RECIBO_TRASPASO_FALLIDO":e.statusCode===409);}
  finally{Outbox.create=crear;Recibo.create=crearRecibo;}
  assert.deepEqual(await estado(x),antes);
 }
 // Borradores anteriores LISTO pero incompletos también fallan sin tocar originales.
 for(const variante of ["origen-ausente","destino-ausente","cuenta-ajena","nombre-ambiguo","direccion-invertida","texto-ausente"]){
  const x=await fixture();if(variante==="nombre-ambiguo")await Cuenta.create({usuarioId:x.usuarioId,nombre:"nequi",tipo:"AHORROS",saldoMinor:0});
  if(variante==="cuenta-ajena"){await Cuenta.create({usuarioId:new mongoose.Types.ObjectId(),nombre:"AJENA",tipo:"AHORROS",saldoMinor:10});}
  const d=await draft(x,100,"AHORRO_ACTIVO",variante==="destino-ausente"?"":variante==="cuenta-ajena"?"AJENA":"NEQUI");
  if(variante==="origen-ausente")await Borrador.collection.updateOne({_id:d._id},{$set:{"items.0.cuentaOrigen":""}});
  if(variante==="direccion-invertida")await Borrador.collection.updateOne({_id:d._id},{$set:{textoOriginal:"Ahorré 100 pesos de NEQUI a EFECTIVO"}});
  if(variante==="texto-ausente")await Borrador.collection.updateOne({_id:d._id},{$set:{textoOriginal:"Transferencia antigua sin detalle"}});
  const antes=await estado(x);await assert.rejects(aprobar(x.usuarioId,d._id),e=>e.statusCode===409);assert.deepEqual(await estado(x),antes);
 }
 const carrera=await fixture(),drafts=await Promise.all([draft(carrera,7000),draft(carrera,7000)]);
 const resultados=await Promise.allSettled(drafts.map(d=>aprobar(carrera.usuarioId,d._id)));
 assert.equal(resultados.filter(r=>r.status==="fulfilled").length,1);
 const fin=await estado(carrera);
 assert.equal(fin.cuentas.reduce((n,c)=>n+BigInt(c.saldoMinor),0n),12000n);
 assert.equal((await Cuenta.findById(carrera.origen._id).lean()).saldoMinor,3000);
 assert.equal(fin.outbox.length,1);
 // Conciliación posterior legítima verifica la caja sin volver a sumar el traspaso.
 const posterior=await fixture(),bp=await draft(posterior);await aprobar(posterior.usuarioId,bp._id);
 await reconciliarCuenta(posterior.usuarioId,{cuentaId:posterior.origen._id,saldoMinor:7000,fecha:new Date()});
 await reconciliarCuenta(posterior.usuarioId,{cuentaId:posterior.destino._id,saldoMinor:5000,fecha:new Date()});
 const pat=await require("../../../modules/finanzas-personales/services/patrimonioPersonal.service").snapshot(posterior.usuarioId);assert.equal(pat.saldoVerificado,true);assert.equal(pat.liquidezMinor,12000);assert.equal(await Recibo.countDocuments({usuarioId:posterior.usuarioId}),1);
 // Cualquier orden de commit conserva 7000/5000: conciliación previa o rechazo al reintentar.
 const concurrente=await fixture(),bc=await draft(concurrente),corte=new Date(),race=await Promise.allSettled([aprobar(concurrente.usuarioId,bc._id),reconciliarCuenta(concurrente.usuarioId,{cuentaId:concurrente.origen._id,saldoMinor:10000,fecha:corte})]);
 assert.equal(race[0].status,"fulfilled");if(race[1].status==="rejected")assert.equal(race[1].reason.statusCode,409);
 assert.equal((await Cuenta.findById(concurrente.origen._id).lean()).saldoMinor,7000);assert.equal((await Cuenta.findById(concurrente.destino._id).lean()).saldoMinor,5000);assert.equal(await Recibo.countDocuments({usuarioId:concurrente.usuarioId}),1);assert.equal(await Outbox.countDocuments({usuarioId:concurrente.usuarioId,aggregateType:"TRANSFERENCIA_PROPIA"}),1);
 await require("./transferenciaDirectaAutorizada").probarTransferenciaDirecta();
 console.log("FP_TRASPASO_CUENTAS_EXPLICITAS_MONGO",JSON.stringify({direccion:true,cuentasExistentes:true,origenDestinoSinDefault:true,ambiguedadBloqueada:true,ajenoBloqueado:true,rollback:true,replayRecibo:true,consultaPropia:true,concurrencia:true,totalConservado:true,eventoAppendOnly:true,outboxAusenteAlteradoBloquea:true,originalesIntactos:true,anclaProtegida:true,homeBloqueaTransporteAlterado:true,conciliacionPosteriorSinDuplicar:true,carreraConciliacion:true,datos:"sinteticos"}));
}
module.exports={probarTransferenciasConversacionalesAutorizadas};
