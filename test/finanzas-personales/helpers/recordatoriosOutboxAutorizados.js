"use strict";
const assert=require("node:assert/strict"),mongoose=require("mongoose"),P=require("../../../modules/finanzas-personales/models/prestamoPersonal.model"),N=require("../../../modules/finanzas-personales/models/notificacionPersonal.model"),O=require("../../../modules/finanzas-personales/models/outboxPersonal.model"),S=require("../../../modules/finanzas-personales/services/recordatoriosCobro.service");
// Conexión y rol restringido del ensayo aislado existente; no DDL ni limpieza.
async function probarRecordatoriosOutboxAutorizados(){
 const u=new mongoose.Types.ObjectId(),corte=new Date("2026-12-04T15:00:00-05:00"),crear=()=>P.create({usuarioId:u,direccion:"POR_COBRAR",principalMinor:25000,saldoMinor:25000,contraparte:"Ensayo sintético",fechaInicio:new Date("2026-12-01T12:00:00-05:00"),fechaVencimiento:new Date("2026-12-05T12:00:00-05:00")});
 const p=await crear(),foto=await P.findById(p._id).lean();
 const rs=await Promise.allSettled([S.registrarRecordatorio(String(u),String(p._id),corte),S.registrarRecordatorio(String(u),String(p._id),corte)]);
 assert.ok(rs.some(r=>r.status==="fulfilled"&&["ENCOLADO","YA_ENCOLADO"].includes(r.value.estado)));for(const r of rs)if(r.status==="rejected")assert.equal(r.reason.code,"RECORDATORIOS_NO_CONFIRMADOS");
 const replay=await S.registrarRecordatorio(String(u),String(p._id),corte);assert.equal(replay.estado,"YA_ENCOLADO");assert.equal(await N.countDocuments({usuarioId:u}),1);assert.equal(await O.countDocuments({usuarioId:u}),1);
 const n=await N.findOne({usuarioId:u}).lean(),o=await O.findOne({usuarioId:u,eventId:replay.eventId}).lean();assert.equal(o.estado,"PENDIENTE");assert.equal(o.eventName,"RECORDATORIO_COBRO");assert.equal(n.entregaVersion,S.VERSION);assert.equal(o.payload.notificacionId,String(n._id));assert.equal(o.payload.saldoMinor,25000);assert.deepEqual(await P.findById(p._id).lean(),foto);
 const p2=await crear(),insertar=O.create;
 try{O.create=async function(rows,...args){if(rows[0]?.eventName==="RECORDATORIO_COBRO"&&String(rows[0].usuarioId)===String(u))throw Error("FALLO_ENSAYO");return insertar.call(this,rows,...args);};await assert.rejects(S.registrarRecordatorio(String(u),String(p2._id),corte),e=>e.code==="RECORDATORIOS_NO_CONFIRMADOS");}finally{O.create=insertar;}
 assert.equal(await N.countDocuments({usuarioId:u}),1);assert.equal(await O.countDocuments({usuarioId:u}),1);assert.equal((await S.registrarRecordatorio(String(u),String(p2._id),corte)).estado,"ENCOLADO");
 const legado=await crear(),viejo=await N.create({usuarioId:u,clave:"COBRO:"+String(legado._id)+":2026-12-04",tipo:"RECORDATORIO_COBRO",titulo:"Ensayo legacy",mensaje:"Sin recibo previo",payload:{prestamoId:String(legado._id)}}),antes=await N.findById(viejo._id).lean();assert.equal((await S.registrarRecordatorio(String(u),String(legado._id),corte)).estado,"LEGADO_REQUIERE_REVISION");assert.deepEqual(await N.findById(viejo._id).lean(),antes);assert.equal(await O.countDocuments({usuarioId:u}),2);
 assert.equal(await require("../../../modules/finanzas-personales/models/TransaccionPersonal").countDocuments({usuarioId:u}),0);assert.equal(await require("../../../modules/finanzas-personales/models/cuentaFinanciera.model").countDocuments({usuarioId:u}),0);
 const lectura=require("../../../modules/finanzas-personales/services/consultaNotificacionesPersonal.service"),antesAvisos=await N.find({usuarioId:u}).sort({_id:1}).lean();
 assert.equal((await lectura.listar(String(u),{ahora:corte})).notificaciones.find(x=>x._id===String(n._id)).verificacion,"COINCIDE_CON_PROYECCION");
 // Cambio solo de la proyección sintética del ensayo; no representa un pago financiero.
 await P.updateOne({_id:p._id,usuarioId:u},{$set:{saldoMinor:0,estado:"PAGADO"}});
 const anterior=(await lectura.listar(String(u),{ahora:corte})).notificaciones.find(x=>x._id===String(n._id));assert.equal(anterior.verificacion,"OBSERVACION_ANTERIOR");assert.doesNotMatch(anterior.mensaje,/25000|25\.000|te debe/);assert.deepEqual(await N.find({usuarioId:u}).sort({_id:1}).lean(),antesAvisos);
 console.log("FP_RECORDATORIO_OBSERVADO_V1: cambio sintético de proyección retira importe de respuesta y conserva aviso original");
 const extras=Array.from({length:51},()=>{const id=new mongoose.Types.ObjectId();return{_id:id,usuarioId:u,clave:"PAGINACION_ENSAYO:"+id,tipo:"RECORDATORIO_COBRO",titulo:"Ensayo de lectura",mensaje:"Solo observación sintética",payload:{prestamoId:String(p._id)}};});await N.create(extras);
 const primera=await lectura.listar(String(u),{ahora:corte});assert.equal(primera.hayMas,true);assert.equal(primera.notificaciones.length,50);const segunda=await lectura.listar(String(u),{ahora:corte,antes:primera.cursorSiguiente});assert.equal(segunda.hayMas,false);assert.equal(new Set([...primera.notificaciones,...segunda.notificaciones].map(x=>x._id)).size,await N.countDocuments({usuarioId:u,leidaEn:null}));
 console.log("FP_AVISOS_CURSOR_PROPIO_V1: páginas por referencia del propietario sin duplicación, solo lecturas del visor");
 console.log("FP_RECORDATORIO_OUTBOX_ATOMICO_V1: carrera/replay conserva una notificación/evento; fallo Outbox revierte notificación; legacy intacto, sin caja/pagos nuevos");
}
module.exports={probarRecordatoriosOutboxAutorizados};
