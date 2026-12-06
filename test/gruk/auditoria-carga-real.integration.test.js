"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const {leerEvidenciaFinanciera}=require("../../core/finanzas/auditoriaLectura.service");
const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
const uri=process.env.TEST_MONGO_URI;
const {performance}=require("node:perf_hooks");
test("real Mongo concurrent financial snapshots isolate ten tenants",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:60000},async t=>{
 const connection=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000,maxPoolSize:20});
 try{
 await connection.asPromise();
 const models={Venta:require("../../models/Venta"),Gasto:require("../../models/Gasto"),MovimientoCaja:require("../../core/finanzas/models/MovimientoCaja"),CuentaTesoreria:require("../../core/finanzas/models/CuentaTesoreria")};
 const deps={connection};for(const [k,m] of Object.entries(models))deps[k]=connection.model(m.modelName,m.schema,m.collection.name);
 await Promise.all(Object.keys(models).map(k=>deps[k].init()));
 const oid=()=>new mongoose.Types.ObjectId(),fecha=new Date("2026-11-15T12:00:00Z"),scopes=[],ventas=[];
 for(let i=0;i<10;i++){
 const empresaId=oid(),sedeId=oid(),cuentaId=oid();
 await deps.CuentaTesoreria.collection.insertOne({_id:cuentaId,empresaId,sedeId,moneda:"COP",deletedAt:null});
 scopes.push({empresaId:String(empresaId),sedeId:String(sedeId),cuentaId:String(cuentaId),moneda:"COP"});
 for(let j=0;j<100;j++)ventas.push({empresaId,sedeId,fecha,estado:"pagada",total:i+1,origen:"restaurante",origenId:oid()});
 }
 await deps.Venta.collection.insertMany(ventas);
 const inicio=performance.now(),memoriaInicial=process.memoryUsage().heapUsed;
 const latencias=await Promise.all(scopes.map(async(scope,i)=>{
 const t0=performance.now();
 const r=await ejecutarAuditoriaFinanciera({scope,desde:new Date("2026-11-01"),hasta:new Date("2026-12-01"),incluirMulticuenta:true},a=>leerEvidenciaFinanciera(a,deps));
 assert.deepEqual(r.scope.empresaId,scope.empresaId);
 const c=r.controles.find(x=>x.control==="AF-C009");
 assert.equal(c.evidencia.registros,100);
 assert.equal(c.evidencia.totalesCentavos["Venta:PAGADO_DECLARADO"],String((i+1)*10000));
 assert.equal(r.resumen.ERROR,0);
 return performance.now()-t0;
 }));
 latencias.sort((a,b)=>a-b);
 assert.equal(await deps.Venta.countDocuments(),1000);
 assert.equal(await deps.MovimientoCaja.countDocuments(),0);
 const p=q=>latencias[Math.ceil(q*latencias.length)-1];
 t.diagnostic(JSON.stringify({empresas:10,registros:1000,totalMs:performance.now()-inicio,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),heapDeltaBytes:process.memoryUsage().heapUsed-memoriaInicial}));
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});

test("real Mongo concurrent financial snapshots isolate fifty tenants",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:120000},async t=>{
 const connection=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000,maxPoolSize:20});
 try{
 await connection.asPromise();
 const models={Venta:require("../../models/Venta"),Gasto:require("../../models/Gasto"),MovimientoCaja:require("../../core/finanzas/models/MovimientoCaja"),CuentaTesoreria:require("../../core/finanzas/models/CuentaTesoreria")};
 const deps={connection};for(const [k,m] of Object.entries(models))deps[k]=connection.model(m.modelName,m.schema,m.collection.name);
 await Promise.all(Object.keys(models).map(k=>deps[k].init()));
 const oid=()=>new mongoose.Types.ObjectId(),fecha=new Date("2026-11-15T12:00:00Z"),scopes=[],ventas=[];
 for(let i=0;i<50;i++){
 const empresaId=oid(),sedeId=oid(),cuentaId=oid();
 await deps.CuentaTesoreria.collection.insertOne({_id:cuentaId,empresaId,sedeId,moneda:"COP",deletedAt:null});
 scopes.push({empresaId:String(empresaId),sedeId:String(sedeId),cuentaId:String(cuentaId),moneda:"COP"});
 for(let j=0;j<200;j++)ventas.push({empresaId,sedeId,fecha,estado:"pagada",total:i+1,origen:"restaurante",origenId:oid()});
 }
 await deps.Venta.collection.insertMany(ventas);
 const inicio=performance.now(),memoriaInicial=process.memoryUsage().heapUsed;
 const latencias=await Promise.all(scopes.map(async(scope,i)=>{
 const t0=performance.now();
 const r=await ejecutarAuditoriaFinanciera({scope,desde:new Date("2026-11-01"),hasta:new Date("2026-12-01"),incluirMulticuenta:true},a=>leerEvidenciaFinanciera(a,deps));
 assert.deepEqual(r.scope.empresaId,scope.empresaId);
 const c=r.controles.find(x=>x.control==="AF-C009");
 assert.equal(c.evidencia.registros,200);
 assert.equal(c.evidencia.totalesCentavos["Venta:PAGADO_DECLARADO"],String((i+1)*20000));
 assert.equal(r.resumen.ERROR,0);
 return performance.now()-t0;
 }));
 latencias.sort((a,b)=>a-b);
 assert.equal(await deps.Venta.countDocuments(),10000);
 assert.equal(await deps.MovimientoCaja.countDocuments(),0);
 const p=q=>latencias[Math.ceil(q*latencias.length)-1];
 t.diagnostic(JSON.stringify({empresas:50,registros:10000,totalMs:performance.now()-inicio,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),heapDeltaBytes:process.memoryUsage().heapUsed-memoriaInicial}));
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});

test("real Mongo concurrent financial snapshots isolate one hundred tenants",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:180000},async t=>{
 const connection=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000,maxPoolSize:20});
 try{
 await connection.asPromise();
 const models={Venta:require("../../models/Venta"),Gasto:require("../../models/Gasto"),MovimientoCaja:require("../../core/finanzas/models/MovimientoCaja"),CuentaTesoreria:require("../../core/finanzas/models/CuentaTesoreria")};
 const deps={connection};for(const [k,m] of Object.entries(models))deps[k]=connection.model(m.modelName,m.schema,m.collection.name);
 await Promise.all(Object.keys(models).map(k=>deps[k].init()));
 const oid=()=>new mongoose.Types.ObjectId(),fecha=new Date("2026-11-15T12:00:00Z"),scopes=[],ventas=[];
 for(let i=0;i<100;i++){
 const empresaId=oid(),sedeId=oid(),cuentaId=oid();
 await deps.CuentaTesoreria.collection.insertOne({_id:cuentaId,empresaId,sedeId,moneda:"COP",deletedAt:null});
 scopes.push({empresaId:String(empresaId),sedeId:String(sedeId),cuentaId:String(cuentaId),moneda:"COP"});
 for(let j=0;j<1000;j++)ventas.push({empresaId,sedeId,fecha,estado:"pagada",total:i+1,origen:"restaurante",origenId:oid()});
 }
 for(let i=0;i<ventas.length;i+=5000)await deps.Venta.collection.insertMany(ventas.slice(i,i+5000));
 const inicio=performance.now(),memoriaInicial=process.memoryUsage().heapUsed;
 let picoHeap=memoriaInicial;
 const medir=()=>{picoHeap=Math.max(picoHeap,process.memoryUsage().heapUsed);};
 const muestreo=setInterval(medir,20);
 const latencias=await Promise.all(scopes.map(async(scope,i)=>{
 const t0=performance.now();
 const r=await ejecutarAuditoriaFinanciera({scope,desde:new Date("2026-11-01"),hasta:new Date("2026-12-01"),incluirMulticuenta:true},a=>leerEvidenciaFinanciera(a,deps));
 assert.deepEqual(r.scope.empresaId,scope.empresaId);
 const c=r.controles.find(x=>x.control==="AF-C009");
 assert.equal(c.evidencia.registros,1000);
 assert.equal(c.evidencia.totalesCentavos["Venta:PAGADO_DECLARADO"],String((i+1)*100000));
 assert.equal(r.resumen.ERROR,0);
 medir();return performance.now()-t0;
 })).finally(()=>clearInterval(muestreo));
 latencias.sort((a,b)=>a-b);
 assert.equal(await deps.Venta.countDocuments(),100000);
 assert.equal(await deps.MovimientoCaja.countDocuments(),0);
 const p=q=>latencias[Math.ceil(q*latencias.length)-1];
 t.diagnostic(JSON.stringify({empresas:100,registros:100000,concurrencia:100,picoHeapBytes:picoHeap,picoIncrementalBytes:picoHeap-memoriaInicial,totalMs:performance.now()-inicio,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),heapDeltaBytes:process.memoryUsage().heapUsed-memoriaInicial}));
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});

test("real Mongo concurrent financial snapshots isolate one hundred tenants with bounded batches",{skip:!(process.env.NODE_ENV==="test"&&uri==="mongodb://127.0.0.1:27017/?replicaSet=rs0"),timeout:180000},async t=>{
 const connection=mongoose.createConnection(uri,{dbName:"gruk_audit_ci_"+randomUUID().replace(/-/g,""),serverSelectionTimeoutMS:5000,maxPoolSize:20});
 try{
 await connection.asPromise();
 const models={Venta:require("../../models/Venta"),Gasto:require("../../models/Gasto"),MovimientoCaja:require("../../core/finanzas/models/MovimientoCaja"),CuentaTesoreria:require("../../core/finanzas/models/CuentaTesoreria")};
 const deps={connection};for(const [k,m] of Object.entries(models))deps[k]=connection.model(m.modelName,m.schema,m.collection.name);
 await Promise.all(Object.keys(models).map(k=>deps[k].init()));
 const oid=()=>new mongoose.Types.ObjectId(),fecha=new Date("2026-11-15T12:00:00Z"),scopes=[],ventas=[];
 for(let i=0;i<100;i++){
 const empresaId=oid(),sedeId=oid(),cuentaId=oid();
 await deps.CuentaTesoreria.collection.insertOne({_id:cuentaId,empresaId,sedeId,moneda:"COP",deletedAt:null});
 scopes.push({empresaId:String(empresaId),sedeId:String(sedeId),cuentaId:String(cuentaId),moneda:"COP"});
 for(let j=0;j<1000;j++)ventas.push({empresaId,sedeId,fecha,estado:"pagada",total:i+1,origen:"restaurante",origenId:oid()});
 }
 for(let i=0;i<ventas.length;i+=5000)await deps.Venta.collection.insertMany(ventas.slice(i,i+5000));
 const inicio=performance.now(),memoriaInicial=process.memoryUsage().heapUsed;
 let activas=0,maxActivas=0,picoHeap=memoriaInicial;
 const medir=()=>{picoHeap=Math.max(picoHeap,process.memoryUsage().heapUsed);};
 const latencias=[],latenciasExtremo=[];
 const procesar=async(scope,i)=>{
 activas++;maxActivas=Math.max(maxActivas,activas);medir();
 try{
 const t0=performance.now();
 const r=await ejecutarAuditoriaFinanciera({scope,desde:new Date("2026-11-01"),hasta:new Date("2026-12-01"),incluirMulticuenta:true},a=>leerEvidenciaFinanciera(a,deps));
 assert.deepEqual(r.scope.empresaId,scope.empresaId);
 const c=r.controles.find(x=>x.control==="AF-C009");
 assert.equal(c.evidencia.registros,1000);
 assert.equal(c.evidencia.totalesCentavos["Venta:PAGADO_DECLARADO"],String((i+1)*100000));
 assert.equal(r.resumen.ERROR,0);
 latenciasExtremo.push(performance.now()-inicio);return performance.now()-t0;
 }finally{medir();activas--;}
 };
 const muestreo=setInterval(medir,20);
 try{for(let i=0;i<scopes.length;i+=10){latencias.push(...await Promise.all(scopes.slice(i,i+10).map((scope,j)=>procesar(scope,i+j))));}}finally{clearInterval(muestreo);}
 assert.equal(maxActivas,10);
 latencias.sort((a,b)=>a-b);
 assert.equal(await deps.Venta.countDocuments(),100000);
 assert.equal(await deps.MovimientoCaja.countDocuments(),0);
 latenciasExtremo.sort((a,b)=>a-b);
 const p=q=>latencias[Math.ceil(q*latencias.length)-1];
 t.diagnostic(JSON.stringify({empresas:100,registros:100000,concurrencia:maxActivas,p95ExtremoMs:latenciasExtremo[94],picoHeapBytes:picoHeap,picoIncrementalBytes:picoHeap-memoriaInicial,totalMs:performance.now()-inicio,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),heapDeltaBytes:process.memoryUsage().heapUsed-memoriaInicial}));
 }finally{try{if(connection.readyState===1)await connection.dropDatabase();}finally{await connection.close();}}
});
