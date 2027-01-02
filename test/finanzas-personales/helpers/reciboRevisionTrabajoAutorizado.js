"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),express=require("express"),jwt=require("jsonwebtoken"),root="../../../modules/finanzas-personales/",I=require(root+"models/identidadPersonal.model"),P=require(root+"models/prestamoPersonal.model"),C=require(root+"models/cuentaFinanciera.model"),T=require(root+"models/TransaccionPersonal"),O=require(root+"models/outboxPersonal.model"),E=require(root+"models/correccionPrestamoPersonal.model"),F=require(root+"models/EventoCompensatorioPersonal"),Cursor=require(root+"models/CursorCompensacionPersonal"),R=require(root+"models/reciboRevisionTrabajoPersonal.model"),Service=require(root+"services/reciboRevisionTrabajoPersonal.service");
async function probarReciboRevision(db){
 const keys=["PERSONAL_JWT_SECRET","PERSONAL_IDEMPOTENCY_SECRET","PERSONAL_AUDIT_CONTEXT_KEY","PERSONAL_AUDIT_CONTEXT_KEY_ID"],prev=Object.fromEntries(keys.map(k=>[k,process.env[k]])),u=new mongoose.Types.ObjectId(),otro=new mongoose.Types.ObjectId();let server;
 try{for(const k of keys)process.env[k]=crypto.randomBytes(32).toString("hex");process.env.PERSONAL_AUDIT_CONTEXT_KEY=crypto.randomBytes(32).toString("base64");process.env.PERSONAL_AUDIT_CONTEXT_KEY_ID="revision_recibo_test";
 await I.create([u,otro].map(_id=>({_id,email:crypto.randomUUID()+"@example.test",nombre:"Recibo revisión sintético",passwordHash:"fixture"})));const tokens=[u,otro].map(id=>jwt.sign({scope:"finanzas:personal",tokenVersion:1},process.env.PERSONAL_JWT_SECRET,{subject:String(id),audience:"gruk-finanzas-personales",issuer:"gruk",expiresIn:300})),app=express();app.use(express.json());app.use("/api",require(root+"routes"));server=await new Promise(r=>{const s=app.listen(0,"127.0.0.1",()=>r(s));});
 const http=async(path,body,{key=crypto.randomUUID(),owner=0}={})=>{const r=await fetch("http://127.0.0.1:"+server.address().port+"/api"+path,{method:body?"POST":"GET",headers:{authorization:"Bearer "+tokens[owner],"content-type":"application/json","idempotency-key":key,"x-forwarded-for":"203.0.113.44","user-agent":"Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});return{status:r.status,headers:r.headers,body:await r.json()};};
 const foto=async()=>({p:await P.find({usuarioId:u}).lean(),c:await C.find({usuarioId:u}).lean(),t:await T.find({usuarioId:u}).lean(),e:await E.find({usuarioId:u}).lean(),f:await F.find({usuarioId:String(u)}).sort({secuencia:1}).lean(),cursor:await Cursor.findById(String(u)).lean(),o:await O.find({usuarioId:u}).sort({_id:1}).lean(),r:await R.find({usuarioId:u}).select("+seleccion +fuentes +compensaciones +auditoriaContexto").sort({_id:1}).lean()});
 const fecha=new Date(Date.now()-60000),c=await C.create({usuarioId:u,nombre:"EFECTIVO",tipo:"EFECTIVO",saldoMinor:1000}),p=await P.create({usuarioId:u,direccion:"POR_COBRAR",origenCuentaPorCobrar:"TRABAJO",contraparte:"Recibo prueba",concepto:"Servicio sintético",principalMinor:1000,saldoMinor:0,fechaInicio:fecha,estado:"PAGADO"});await T.create({usuarioId:u,prestamoId:p._id,cuentaId:c._id,cuenta:c.nombre,tipo:"COBRO_PRESTAMO",montoMinor:1000,concepto:"Histórico sintético",categoria:"Cuentas por cobrar",impactoCaja:true,medioPago:"EFECTIVO",fecha});await require(root+"services/patrimonioPersonal.service").corregirPrestamo(u,p._id,{origenCuentaPorCobrar:"TRABAJO",versionOrigen:(await require(root+"services/diagnosticoOrigenCobroPersonal.service").consultar(u,p._id)).versionOrigen},{confirmacion:true,solicitudId:crypto.randomUUID()});
 const vista=await http("/reconciliar-ingresos-trabajo/previsualizacion");assert.equal(vista.body.reclasificacionesPropuestas,1);const body={confirmacion:true,versionSeleccion:vista.body.versionSeleccion},path="/reconciliar-ingresos-trabajo",key="revision_trabajo_"+crypto.randomUUID(),reciboPath=path+"/recibos/"+key,antes=await foto();
 assert.equal((await http(reciboPath)).status,404);assert.equal((await http(path,body,{key:"x"})).status,400);assert.deepEqual(await foto(),antes);
 // FP_REVISION_FUENTES_CURSOR_RAW: fallo de cierre en fuentes, sin confirmar efectos/recibos.
 const cierreRawFallido=async fn=>{
  const findOriginal=T.collection.find;let lecturas=0,cierres=0;
  T.collection.find=function(...args){
   const cursor=findOriginal.apply(this,args);if(args[1]?.raw){lecturas++;const cerrar=cursor.close;
    cursor.close=async function(...opciones){cierres++;await cerrar.apply(this,opciones);throw Error("CIERRE_FUENTES_REVISION_ENSAYO");};}
   return cursor;
  };
  try{await fn();}finally{T.collection.find=findOriginal;}
  assert.ok(lecturas>=1);assert.ok(cierres>=1);
 };
 await cierreRawFallido(async()=>{assert.equal((await http(path,body,{key})).status,503);});
 assert.deepEqual(await foto(),antes,"fallo de cierre revierte compensación/outbox/cursor y no crea recibo");
 // FP_REVISION_RECIBO_RAW_POSTINSERT: fallo de cierre en relectura impide commit.
 const findRecibo=R.collection.find;let lecturasRecibo=0,cierresRecibo=0;
 R.collection.find=function(...args){
  const cursor=findRecibo.apply(this,args);assert.equal(args[1]?.raw,true);lecturasRecibo++;
  if(lecturasRecibo===2){const cerrar=cursor.close;cursor.close=async function(...opciones){cierresRecibo++;await cerrar.apply(this,opciones);throw Error("CIERRE_RECIBO_POSTINSERT_ENSAYO");};}
  return cursor;
 };
 try{const fallo=await http(path,body,{key});assert.equal(fallo.status,503);assert.doesNotMatch(JSON.stringify(fallo.body),/CIERRE_RECIBO_POSTINSERT_ENSAYO/);}
 finally{R.collection.find=findRecibo;}
 assert.equal(lecturasRecibo,2);assert.ok(cierresRecibo>=1);assert.deepEqual(await foto(),antes,"relectura fallida revierte recibo/compensación/cursor/outbox juntos");
 const crear=R.create;R.create=async(...args)=>{await crear.apply(R,args);throw Error("ENSAYO_FALLO_DESPUES_RECIBO");};try{assert.equal((await http(path,body,{key})).status,500);}finally{R.create=crear;}assert.deepEqual(await foto(),antes,"recibo y efectos revierten juntos");
 const carrera=await Promise.all([http(path,body,{key}),http(path,body,{key})]);assert.ok(carrera.some(r=>r.status===200));assert.ok(carrera.every(r=>[200,409].includes(r.status)));const r=await http(reciboPath);assert.equal(r.status,200);assert.equal(r.body.corregidos,1);assert.equal(r.body.recibo.confirmado,true);assert.equal(r.body.recibo.noAplicada,false);assert.equal(r.body.recibo.usuarioId,String(u));assert.equal(r.body.recibo.contextoAuditoria.ipExpuesta,false);assert.equal(r.body.recibo.contextoAuditoria.dispositivoDeclarado,"MOVIL");assert.match(r.headers.get("cache-control"),/no-store/);assert.equal(r.body.seleccion,undefined);assert.equal(r.body.auditoriaContexto,undefined);assert.equal((await http(reciboPath,undefined,{owner:1})).status,404);
 const despues=await foto();assert.equal(despues.r.length,1);assert.equal(despues.f.length,1);assert.deepEqual(despues.t,antes.t);assert.deepEqual(despues.c,antes.c);assert.deepEqual(despues.p,antes.p);assert.deepEqual(despues.e,antes.e);assert.equal(despues.r[0].auditoriaContexto.origen,"HTTP_SOCKET");assert.equal(JSON.stringify(r.body).includes(despues.r[0].auditoriaContexto.red.token),false);assert.equal(Service.verificar(despues.r[0]).hashActual,r.body.recibo.hash);
 await cierreRawFallido(async()=>{const fallo=await http(reciboPath);assert.equal(fallo.status,503);assert.doesNotMatch(JSON.stringify(fallo.body),/CIERRE_FUENTES_REVISION_ENSAYO/);});
 assert.deepEqual(await foto(),despues,"GET con cierre fallido no altera originales ni efectos");
 assert.equal((await http(reciboPath)).body.recibo.hash,r.body.recibo.hash);
 // FP_REVISION_REFERENCIAS_CADENA_RAW: referencias y cadena en una sola lectura.
 const cadenaRaw=async(fallarConfiguracion,fn)=>{
  const findOriginal=F.collection.find,findModelo=F.find;let lecturas=0,cierres=0;
  F.find=function(filtro,...args){assert.equal(filtro?.hashActual?.$in,undefined,"no materializar subconjunto compensatorio");return findModelo.call(this,filtro,...args);};
  F.collection.find=function(...args){
   const cursor=findOriginal.apply(this,args);assert.equal(args[1]?.raw,true);lecturas++;
   const cerrar=cursor.close;cursor.close=async function(...opciones){cierres++;return cerrar.apply(this,opciones);};
   if(fallarConfiguracion)cursor.sort=()=>{throw Object.assign(Error("CONFIGURACION_CURSOR_REVISION_ENSAYO"),{statusCode:422});};
   return cursor;
  };
  try{await fn();}finally{F.collection.find=findOriginal;F.find=findModelo;}
  assert.equal(lecturas,1);assert.ok(cierres>=1);
 };
 await cadenaRaw(false,async()=>{const verificado=await http(reciboPath);assert.equal(verificado.status,200);assert.equal(verificado.body.recibo.hash,r.body.recibo.hash);});
 await cadenaRaw(true,async()=>{const fallo=await http(reciboPath);assert.equal(fallo.status,503);assert.doesNotMatch(JSON.stringify(fallo.body),/CONFIGURACION_CURSOR_REVISION_ENSAYO/);});
 assert.deepEqual(await foto(),despues,"verificar referencias y fallo de configuración no escriben fuentes/efectos/recibos");
 const replay=await http(path,body,{key});assert.equal(replay.status,200);assert.equal(replay.body.recibo.duplicado,true);assert.equal(replay.body.recibo.hash,r.body.recibo.hash);assert.deepEqual(await foto(),despues);assert.equal((await http(path,{...body,versionSeleccion:"0".repeat(64)},{key})).status,409);assert.deepEqual(await foto(),despues);
 const staleKey="revision_trabajo_"+crypto.randomUUID(),rechazo=await http(path,body,{key:staleKey});assert.equal(rechazo.status,409);assert.equal(rechazo.body.recibo.noAplicada,true);assert.equal(rechazo.body.corregidos,0);assert.equal(rechazo.body.requierenRevisionManual,null);const cerrada=await foto(),getNo=await http(path+"/recibos/"+staleKey);assert.equal(getNo.status,200);assert.equal(getNo.body.recibo.hash,rechazo.body.recibo.hash);assert.equal((await http(path,body,{key:staleKey})).body.recibo.hash,rechazo.body.recibo.hash);assert.deepEqual(await foto(),cerrada);
 // El recibo acredita resultado histórico aunque después haya otra corrección legítima.
 await require(root+"services/patrimonioPersonal.service").corregirPrestamo(u,p._id,{origenCuentaPorCobrar:"PRESTAMO",versionOrigen:(await require(root+"services/diagnosticoOrigenCobroPersonal.service").consultar(u,p._id)).versionOrigen},{confirmacion:true,solicitudId:crypto.randomUUID()});assert.equal((await http(reciboPath)).body.recibo.hash,r.body.recibo.hash);
 const original=await db.collection(T.collection.collectionName).findOne({usuarioId:u});await db.collection(T.collection.collectionName).updateOne({_id:original._id},{$set:{concepto:"Adulteración de fixture"}});assert.equal((await http(reciboPath)).status,409);await db.collection(T.collection.collectionName).replaceOne({_id:original._id},original);assert.deepEqual(await db.collection(T.collection.collectionName).findOne({_id:original._id}),original);assert.equal((await http(reciboPath)).status,200);
 const compensacion=await db.collection(F.collection.collectionName).findOne({usuarioId:String(u),hashActual:despues.r[0].compensaciones[0].hash});assert.ok(compensacion);await db.collection(F.collection.collectionName).deleteOne({_id:compensacion._id});assert.equal((await http(reciboPath)).status,409);await db.collection(F.collection.collectionName).insertOne(compensacion);assert.deepEqual(await db.collection(F.collection.collectionName).findOne({_id:compensacion._id}),compensacion);assert.equal((await http(reciboPath)).status,200);
 const posterior=await db.collection(F.collection.collectionName).findOne({usuarioId:String(u),hashActual:{$ne:compensacion.hashActual}});assert.ok(posterior);await db.collection(F.collection.collectionName).deleteOne({_id:posterior._id});const incompleta=await http(reciboPath);assert.equal(incompleta.status,409);assert.match(incompleta.body.error,/Cadena de compensaciones/);await db.collection(F.collection.collectionName).insertOne(posterior);assert.deepEqual(await db.collection(F.collection.collectionName).findOne({_id:posterior._id}),posterior);assert.equal((await http(reciboPath)).status,200);
 const guardado=await db.collection(R.collection.collectionName).findOne({usuarioId:u,solicitudId:key});await db.collection(R.collection.collectionName).updateOne({_id:guardado._id},{$set:{"resultado.corregidos":2}});assert.equal((await http(reciboPath)).status,409);await db.collection(R.collection.collectionName).replaceOne({_id:guardado._id},guardado);assert.deepEqual(await db.collection(R.collection.collectionName).findOne({_id:guardado._id}),guardado);assert.equal((await http(reciboPath)).status,200);
 }finally{if(server)await new Promise(r=>server.close(r));for(const k of keys){if(prev[k]===undefined)delete process.env[k];else process.env[k]=prev[k];}}
}
module.exports={probarReciboRevision};
