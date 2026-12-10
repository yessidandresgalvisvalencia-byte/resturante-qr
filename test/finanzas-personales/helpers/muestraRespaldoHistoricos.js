"use strict";
const assert=require("node:assert/strict"),mongoose=require("mongoose"),crypto=require("node:crypto"),{BSON}=mongoose.mongo,root="../../../modules/finanzas-personales/";
const L=require(root+"models/movimiento.model"),T=require(root+"models/TransaccionPersonal"),M=require(root+"models/migracionPersonal.model"),G=require(root+"models/CursorCompensacionPersonal"),I=require(root+"models/identidadPersonal.model"),C=require(root+"models/cuentaFinanciera.model"),O=require(root+"models/outboxPersonal.model"),E=require(root+"models/EventoCompensatorioPersonal"),S=require(root+"services/migracionLedgerPersonal.service");
async function sembrarHistoricos(db){
 const u=new mongoose.Types.ObjectId(),fallido=new mongoose.Types.ObjectId(),fecha=new Date(Date.now()-60000),datos=(userId,tipo,monto,fecha)=>({userId,tipo,monto,fecha,concepto:"Histórico sintético",categoria:"Prueba",externalId:crypto.randomUUID()});
 await I.create([u,fallido].map(_id=>({_id,email:crypto.randomUUID()+"@example.test",nombre:"Históricos sintéticos",passwordHash:"NO_ES_CREDENCIAL_REAL"})));
 await L.create([datos(u,"INGRESO",250,fecha),datos(u,"GASTO",100,fecha),datos(fallido,"INGRESO",20,fecha),datos(fallido,"GASTO",10,new Date(Date.now()+86400000))]);
 const raw=async(Model,query)=>(await db.collection(Model.collection.collectionName).find(query,{raw:true}).sort({_id:1}).toArray()).map(b=>b.toString("base64")),originales=await raw(L,{userId:u}),originalesFallidos=await raw(L,{userId:fallido}),antes={fuentes:await raw(L,{userId:fallido}),tx:await raw(T,{usuarioId:fallido}),reportes:await raw(M,{usuarioId:fallido}),cursor:await raw(G,{_id:String(fallido)})};
 await assert.rejects(S.migrar(fallido),e=>e.statusCode===422);assert.deepEqual({fuentes:await raw(L,{userId:fallido}),tx:await raw(T,{usuarioId:fallido}),reportes:await raw(M,{usuarioId:fallido}),cursor:await raw(G,{_id:String(fallido)})},antes);
 const previo=await S.reconciliar(u);assert.equal(previo.estado,"ERROR");assert.equal(await T.countDocuments({usuarioId:u}),0);
 const migrado=await S.migrar(u);assert.equal(migrado.estado,"RECONCILIADA");assert.equal(migrado.diferenciaMinor,0);const asientos=await raw(T,{usuarioId:u}),cursor=await G.findById(String(u)).lean();await S.migrar(u);assert.deepEqual(await raw(T,{usuarioId:u}),asientos);assert.deepEqual(await raw(L,{userId:u}),originales);const despues=await G.findById(String(u)).lean();assert.equal(despues.revisionCompatibilidad,cursor.revisionCompatibilidad+1);assert.deepEqual({...despues,revisionCompatibilidad:cursor.revisionCompatibilidad},cursor);
 for(const id of [u,fallido])for(const Model of [C,O,E])assert.equal(await Model.countDocuments({usuarioId:Model===E?String(id):id}),0);
 return{usuarioId:String(u),fallidoId:String(fallido),originales,originalesFallidos};
}
function verificarHistoricos(filas,m){
 const propios=(Model,field,id)=>filas(Model.collection.collectionName).filter(x=>String(x[field])===id),fuentes=propios(L,"userId",m.usuarioId),asientos=propios(T,"usuarioId",m.usuarioId),reportes=propios(M,"usuarioId",m.usuarioId),fallidas=propios(L,"userId",m.fallidoId);
 assert.deepEqual(fuentes.map(x=>BSON.serialize(x).toString("base64")),m.originales);assert.deepEqual(fallidas.map(x=>BSON.serialize(x).toString("base64")),m.originalesFallidos);
 const reporte=S.reporte(fuentes.map(x=>S.preparar(m.usuarioId,x)),asientos);assert.equal(reporte.estado,"RECONCILIADA");assert.equal(reporte.legacyCount,2);assert.equal(reporte.ledgerCount,2);assert.equal(reporte.legacyIngresosMinor,250);assert.equal(reporte.legacyGastosMinor,100);assert.equal(reporte.diferenciaMinor,0);assert.equal(reportes.length,1);assert.equal(reportes[0].version,S.VERSION);for(const [k,v]of Object.entries(reporte))assert.deepEqual(reportes[0][k],v);
 assert.equal(fallidas.length,2);for(const Model of [T,M])assert.equal(propios(Model,"usuarioId",m.fallidoId).length,0);assert.equal(propios(G,"_id",m.fallidoId).length,0);
 for(const id of [m.usuarioId,m.fallidoId])for(const Model of [C,O,E])assert.equal(propios(Model,"usuarioId",id).length,0);
 return{historicosFuentes:4,historicosImportados:2,historicosRechazados:2,netoHistoricoImportadoMinor:150,acreditaCajaHistorica:false};
}
module.exports={sembrarHistoricos,verificarHistoricos};
