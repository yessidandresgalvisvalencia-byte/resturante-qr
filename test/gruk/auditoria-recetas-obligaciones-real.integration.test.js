"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {leerEvidenciaFinanciera}=require("../../core/finanzas/auditoriaLectura.service");
const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
const uri=process.env.TEST_MONGO_URI;
test("real Mongo recurring obligations and recipe ownership are isolated",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async()=>{
 const connection=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000});
 try{
 await connection.asPromise();
 const models={Venta:require("../../models/Venta"),Gasto:require("../../models/Gasto"),MovimientoCaja:require("../../core/finanzas/models/MovimientoCaja"),CuentaTesoreria:require("../../core/finanzas/models/CuentaTesoreria")};
 Object.assign(models,{Compra:require("../../models/Compra"),Inventario:require("../../models/Inventario"),MovimientoInventario:require("../../models/MovimientoInventario"),FacturacionDocumento:require("../../core/facturacion/FacturacionDocumento")});
 Object.assign(models,{ObligacionRecurrente:require("../../core/finanzas/models/ObligacionRecurrente"),Sede:require("../../models/sede"),Restaurante:require("../../models/restaurante"),Receta:require("../../models/Receta")});
 const deps={connection};for(const [k,m] of Object.entries(models))deps[k]=connection.model(m.modelName,m.schema,m.collection.name);
 await Promise.all(Object.keys(models).map(k=>deps[k].init()));
 const oid=()=>new mongoose.Types.ObjectId(),empresaId=oid(),sedeId=oid(),cuentaId=oid(),otra=oid(),ventaId=oid(),fecha=new Date("2026-11-15T12:00:00Z");
 await deps.CuentaTesoreria.collection.insertOne({_id:cuentaId,empresaId,sedeId,moneda:"COP",deletedAt:null});
 await deps.Venta.collection.insertMany([{_id:ventaId,empresaId,sedeId,fecha,estado:"pagada",total:1500.01,origen:"restaurante",origenId:oid()},{empresaId:otra,sedeId,fecha,estado:"pagada",total:99999,origen:"restaurante",origenId:oid()}]);
 await deps.Gasto.collection.insertOne({empresaId,sedeId,fecha,estado:"registrado",estadoPago:"pagado",monto:200.01});
 await deps.MovimientoCaja.collection.insertOne({empresaId,sedeId,cuentaTesoreriaId:cuentaId,moneda:"COP",direccion:"ENTRADA",monto:1500.01,tipoAsiento:"CONFIRMACION",estadoAsignacionCuenta:"ASIGNADA",deletedAt:null,confirmadoAt:fecha,origenTipo:"VENTA",origenId:ventaId,claveIdempotencia:randomUUID()});
 const scope={empresaId:String(empresaId),sedeId:String(sedeId),cuentaId:String(cuentaId),moneda:"COP"},args={scope,desde:new Date("2026-11-01"),hasta:new Date("2026-12-01"),incluirMulticuenta:true};
 await deps.Compra.collection.insertMany([{empresaId,sedeId,estado:"registrada",estadoPago:"pendiente",total:1200.01},{empresaId:otra,sedeId,estado:"registrada",estadoPago:"pendiente",total:99999}]);
 await deps.Inventario.collection.insertMany([{empresaId,sedeId,anulado:false,cantidad:3,costo:100.01,estado:"disponible"},{empresaId:otra,sedeId,anulado:false,cantidad:999,costo:999}]);
 await deps.MovimientoInventario.collection.insertMany([{empresaId,sedeId,fecha,tipo:"SALIDA",motivo:"MERMA",cantidad:1,stockAnterior:3,stockNuevo:2,costoUnitario:100.01},{empresaId:otra,sedeId,fecha,tipo:"SALIDA",cantidad:999}]);
 await deps.FacturacionDocumento.collection.insertMany([{empresaId,sedeId,createdAt:fecha,deletedAt:null,ventaId,tipoDocumento:"FACTURA",estado:"pendiente"},{empresaId:otra,sedeId,createdAt:fecha,deletedAt:null,ventaId,tipoDocumento:"FACTURA",estado:"pendiente"}]);
 const vencimiento=new Date();vencimiento.setUTCHours(12,0,0,0);vencimiento.setUTCDate(vencimiento.getUTCDate()+1);
 await deps.ObligacionRecurrente.collection.insertMany([{empresaId,sedeId,estado:"activa",deletedAt:null,monto:500.01,frecuencia:"MENSUAL",proximoVencimiento:vencimiento},{empresaId:otra,sedeId,estado:"activa",deletedAt:null,monto:99999,frecuencia:"MENSUAL",proximoVencimiento:vencimiento}]);
 const restaurantId=randomUUID(),otroRestaurantId=randomUUID();
 await deps.Sede.collection.insertOne({_id:sedeId,empresaId,restauranteId:restaurantId,codigoSede:randomUUID()});
 await deps.Restaurante.collection.insertOne({empresaId,restaurantId,usuarioAdmin:randomUUID()});
 await deps.Receta.collection.insertMany([{restaurantId,activa:true,materiaPrima:100.01,manoObra:20,cis:10,costoTotal:130.01,porciones:1,costoPorPorcion:130.01},{restaurantId:otroRestaurantId,activa:true,costoTotal:99999}]);
 const snapshot=await leerEvidenciaFinanciera(args,deps);
 assert.equal(snapshot.obligaciones.alcance,"COMPRAS_GASTOS_Y_PROYECCIONES_REGISTRADAS");
 const recurrentes=snapshot.obligaciones.registros.filter(x=>x.origenTipo==="RECURRENTE");
 assert.equal(recurrentes.length,1);assert.equal(recurrentes[0].montoPendiente,500.01);
 assert.equal(snapshot.recetas.completo,true);assert.equal(snapshot.recetas.registros.length,1);assert.equal(snapshot.recetas.registros[0].costoTotal,130.01);
 await deps.Sede.collection.insertOne({empresaId:otra,restauranteId:restaurantId,codigoSede:randomUUID()});
 const ambiguo=await leerEvidenciaFinanciera(args,deps);assert.equal(ambiguo.recetas,null);

 assert.equal(snapshot.completo,true);
 for(const k of ["inventario","mermas","fiscal"]){assert.equal(snapshot[k].completo,true,k);assert.equal(snapshot[k].registros.length,1,k);assert.equal(snapshot[k].registros[0].empresaId,String(empresaId),k);}
 assert.equal(snapshot.obligaciones.registros[0].montoPendiente,1200.01);
 assert.equal(snapshot.inventario.registros[0].costo,100.01);
 assert.equal(snapshot.mermas.registros[0].costoUnitario,100.01);
 assert.equal(snapshot.fiscal.registros[0].ventaId,String(ventaId));
 const r=await ejecutarAuditoriaFinanciera(args,a=>leerEvidenciaFinanciera(a,deps));
 const c=r.controles.find(x=>x.control==="AF-C009");
 assert.deepEqual(c.evidencia.totalesCentavos,{"Venta:PAGADO_DECLARADO":"150001","Gasto:PAGADO_DECLARADO":"20001"});
 assert.deepEqual(r.controles.find(x=>x.control==="AF-C007").evidencia.diferencias,[]);
 assert.equal((await leerEvidenciaFinanciera({...args,scope:{...scope,empresaId:String(otra)}},deps)).codigo,"CUENTA_NO_DISPONIBLE");
 assert.equal(await deps.Venta.countDocuments(),2);assert.equal(await deps.MovimientoCaja.countDocuments(),1);
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});
