"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {leerEvidenciaOperativa,ejecutarAuditoriaOperativa}=require("../../core/operaciones/auditoriaOperativaLectura.service");
const URI="mongodb://127.0.0.1:27017/?replicaSet=rs0";
const oid=()=>new mongoose.Types.ObjectId();
const auth={empresaId:"a".repeat(24),sedeId:"b".repeat(24),rol:"DUEÑO",identityType:"ADMIN"};
const desde=new Date("2026-11-01"),hasta=new Date("2026-12-01"),clock=()=>new Date("2026-12-02");
test("operational reader denies unauthorized identities and invalid periods before database access",async()=>{
 for(const a of [{...auth,rol:"CAJERO"},{...auth,identityType:"LEGACY"},{...auth,empresaId:"invalid"}]){
  const r=await leerEvidenciaOperativa({auth:a,desde,hasta},{},clock);assert.equal(r.codigo,"ALCANCE_NO_AUTORIZADO_O_INVALIDO");
 }
 assert.equal((await leerEvidenciaOperativa({auth,desde,hasta:new Date("2027-01-01")},{},clock)).codigo,"ALCANCE_NO_AUTORIZADO_O_INVALIDO");
 assert.equal((await leerEvidenciaOperativa({auth,desde,hasta,limite:5001},{},clock)).codigo,"ALCANCE_NO_AUTORIZADO_O_INVALIDO");
});
test("operational reader rejects inconsistent connection",async()=>{
 assert.equal((await leerEvidenciaOperativa({auth,desde,hasta},{connection:{}},clock)).codigo,"CONEXION_INCONSISTENTE");
});
test("real MongoDB operational snapshot isolates tenants and branches, bounds evidence and never writes",{skip:!(process.env.NODE_ENV==="test"&&process.env.TEST_MONGO_URI===URI),timeout:90000},async()=>{
 const connection=mongoose.createConnection(URI,{dbName:"gruk_operativa_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await connection.asPromise();
 const d={connection};
 for(const [k,path] of Object.entries({Sede:"../../models/sede",Inventario:"../../models/Inventario",MovimientoInventario:"../../models/MovimientoInventario",Venta:"../../models/Venta",Compra:"../../models/Compra",AsistenciaLaboral:"../../models/AsistenciaLaboral"})){
  const m=require(path);d[k]=connection.model(m.modelName,m.schema,m.collection.name);
 }
 await Promise.all(Object.keys(d).filter(k=>k!=="connection").map(k=>d[k].init()));
 const empresa=oid(),sede=oid(),otraSede=oid(),otro=oid(),sedeAjena=oid();
 await d.Sede.collection.insertMany([{_id:sede,empresaId:empresa,codigoSede:"A"},{_id:otraSede,empresaId:empresa,codigoSede:"B"},{_id:sedeAjena,empresaId:otro,codigoSede:"C"}]);
 const base={empresaId:empresa,sedeId:sede},fecha=new Date("2026-11-15");
 await d.Inventario.collection.insertMany([{...base,anulado:false,cantidad:0,estado:"agotado"},{...base,sedeId:otraSede,anulado:false,cantidad:7,estado:"vigente"},{empresaId:otro,sedeId:sedeAjena,anulado:false,cantidad:9,estado:"vigente"},{...base,anulado:true,cantidad:4,estado:"vigente"}]);
 await d.Venta.collection.insertMany([{...base,fecha,estado:"anulada"},{...base,fecha:hasta,estado:"pagada"},{...base,sedeId:otraSede,fecha,estado:"pagada"}]);
 await d.Compra.collection.insertOne({...base,fecha,estado:"registrada",proveedor:"",numeroDocumento:""});
 await d.MovimientoInventario.collection.insertOne({...base,fecha,tipo:"salida",motivo:"desperdicio",cantidad:2,stockAnterior:3,stockNuevo:1});
 await d.AsistenciaLaboral.collection.insertMany([{...base,empleadoId:String(oid()),entradaReal:"2026-11-15T08:00:00.000Z",salidaReal:"2026-11-15T16:00:00.000Z"},{...base,sedeId:otraSede,empleadoId:String(oid()),entradaReal:"2026-11-15T08:00:00.000Z",salidaReal:"2026-11-15T18:00:00.000Z"}]);
 const a={...auth,empresaId:String(empresa),sedeId:String(sede)};
 const before=await Promise.all([d.Inventario,d.Venta,d.Compra,d.MovimientoInventario].map(m=>m.countDocuments()));
 const r=await ejecutarAuditoriaOperativa({auth:a,desde,hasta},d,clock);
 assert.equal(r.completo,true);assert.equal(r.controles.find(c=>c.control==="AO-C014").evidencia.milisegundosPresenciaParcial,"28800000");assert.equal(r.controles.length,60);assert.equal(new Set(r.controles.map(c=>c.control)).size,60);assert.equal(r.controles.find(c=>c.control==="AO-C047").estado,"NO_EVALUABLE");assert.equal(r.controles.find(c=>c.control==="AO-C057").estado,"NO_EVALUABLE");assert.equal(r.controles.find(c=>c.control==="AO-C052").estado,"NO_EVALUABLE");assert.equal(r.controles.find(c=>c.control==="AO-C017").estado,"NO_EVALUABLE");assert.equal(r.controles.find(c=>c.control==="AO-C001").evidencia.observados,1);assert.equal(r.controles.find(c=>c.control==="AO-C006").evidencia.registros,1);
 assert.equal(r.controles.find(c=>c.control==="AO-C004").evidencia.observados,1);
 assert.equal((await leerEvidenciaOperativa({auth:{...a,sedeId:String(sedeAjena)},desde,hasta},d,clock)).codigo,"SEDE_NO_DISPONIBLE");
 const after=await Promise.all([d.Inventario,d.Venta,d.Compra,d.MovimientoInventario].map(m=>m.countDocuments()));assert.deepEqual(after,before);
 await d.Venta.collection.insertOne({...base,fecha,estado:"pagada"});
 const bounded=await ejecutarAuditoriaOperativa({auth:a,desde,hasta,limite:1},d,clock);
 assert.equal(bounded.completo,false);assert.equal(bounded.fuentes.Venta.codigo,"LIMITE_EXCEDIDO");assert.equal(bounded.controles.find(c=>c.control==="AO-C006").estado,"NO_EVALUABLE");assert.equal(bounded.controles.find(c=>c.control==="AO-C001").estado,"OBSERVACION");
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});
