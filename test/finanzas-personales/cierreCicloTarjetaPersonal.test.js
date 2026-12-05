"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),root="../../modules/finanzas-personales/",S=require(root+"services/cicloTarjetaPersonal.service"),B=require(root+"services/operacionTarjetaRecuperablePersonal.service"),C=require(root+"services/cierreCicloTarjetaPersonal.service"),M=require(root+"models/cierreCicloTarjetaPersonal.model"),Aud=require(root+"security/contextoAuditoriaCompensacionPersonal.service"),{entornoCiclo}=require("./helpers/cicloTarjetaFake"),{u,id,cid,fecha,copy}=require("./helpers/tarjetaPersistenciaFake");
const original="tarjeta_cierre_original_1234",k="ciclo_tarjeta_cerrar_1234",n="ciclo_tarjeta_aplicar_1234";
const ctx=()=>Aud.capturar({socket:{remoteAddress:"127.0.0.1"},get:()=>"Ensayo"},u,{env:{PERSONAL_AUDIT_CONTEXT_KEY:crypto.randomBytes(32).toString("base64"),PERSONAL_AUDIT_CONTEXT_KEY_ID:"cierre_tarjeta_test"}});
async function preparar(tipo="PAGO"){await B.crear(u,original,tipo,{confirmacion:true,deudaId:id,montoMinor:100,concepto:"Operación sintética original",cuenta:"EFECTIVO",fecha:fecha.toISOString()});const estado=await S.estado(u,original,tipo);return{confirmacionCierre:true,motivoCierre:"Cerrar intención sin aplicar",solicitud:{tipo:"ANULACION",body:{confirmacion:true,motivo:"Revisión explícita de operación",versionContexto:estado.versionContexto}}};}
const datos=(tipo,b,key=k)=>({usuarioId:u,originalSolicitudId:original,tipoOperacion:tipo,tipo:b.solicitud.tipo,solicitudId:key,solicitud:b.solicitud.body});
test("cierre de compra/pago conserva fuentes y caja, GET recupera respuesta y replay no duplica",async()=>{
 for(const tipo of ["COMPRA","PAGO"])await entornoCiclo(async f=>{
  const b=await preparar(tipo),antes=f.foto();await assert.rejects(S.consultar(u,original,tipo,k),e=>e.statusCode===404);
  const r=await S.cerrar(u,original,tipo,k,b,{capturarContexto:ctx});assert.equal(r.duplicado,false);assert.equal(r.recibo.noAplicada,true);assert.equal(r.recibo.afectaCaja,false);assert.equal(r.recibo.autorizaGasto,false);assert.equal(r.recibo.version,C.VERSION);
  const despues=f.foto();for(const campo of ["deuda","cuentas","tx","outbox","recibos","eventos"])assert.deepEqual(despues[campo],antes[campo]);
  assert.equal(despues.cierresTarjeta.length,1);assert.equal(despues.control.cierreTarjetaSecuencia,1);assert.equal(despues.control.cierreTarjetaHash,r.recibo.hash);assert.equal(despues.control.revisionCompatibilidad,antes.control.revisionCompatibilidad+1);
  assert.deepEqual(await S.consultar(u,original,tipo,k),r.recibo);
  assert.equal((await S.cerrar(u,original,tipo,k,b,{capturarContexto:()=>{throw Error("NO_RECAPTURAR");}})).duplicado,true);assert.deepEqual(f.foto(),despues);
  await assert.rejects(S.aplicar(datos(tipo,b)),/cerrada sin aplicar/);assert.deepEqual(f.foto(),despues);assert.equal(JSON.stringify(r.recibo).includes("auditoriaContexto"),false);
 });
});
test("aplicación previa devuelve su recibo financiero sin emitir cierre contradictorio",async()=>entornoCiclo(async f=>{
 const b=await preparar(),a=await S.aplicar(datos("PAGO",b)),antes=f.foto(),r=await S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx});
 assert.equal(r.duplicado,true);assert.deepEqual(r.recibo,a.recibo);assert.equal(r.recibo.noAplicada,undefined);assert.deepEqual(f.foto(),antes);
}));
test("cierre de restauración con contexto obsoleto no restaura ni exige inventar versión vigente",async()=>entornoCiclo(async f=>{
 const b=await preparar();await S.aplicar(datos("PAGO",b,n));const e=await S.estado(u,original,"PAGO"),rest={confirmacionCierre:true,motivoCierre:"Cerrar restauración no aplicada",solicitud:{tipo:"RESTAURACION",body:{confirmacion:true,motivo:"Restauración explícita del registro",versionContexto:"f".repeat(64),anulacionHash:e.anulacionHash}}},antes=f.foto();
 const r=await S.cerrar(u,original,"PAGO",k,rest,{capturarContexto:ctx});assert.equal(r.recibo.noAplicada,true);assert.equal((await S.estado(u,original,"PAGO")).anulada,true);assert.deepEqual(f.foto().deuda,antes.deuda);await assert.rejects(S.aplicar(datos("PAGO",rest)),/cerrada/);
}));
test("cierre rechaza decisión cambiada, cuerpo cambiado, original ajeno y claves de otras aplicaciones",async()=>entornoCiclo(async f=>{
 const b=await preparar();await S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx});const antes=f.foto();
 for(const distinto of [{...b,motivoCierre:"Otra decisión de cierre"},{...b,solicitud:{...b.solicitud,body:{...b.solicitud.body,motivo:"Otro motivo original"}}}])await assert.rejects(S.cerrar(u,original,"PAGO",k,distinto,{capturarContexto:ctx}),e=>e.statusCode===409);
 await assert.rejects(S.cerrar(cid,original,"PAGO",k,b,{capturarContexto:ctx}),e=>e.statusCode===404);await assert.rejects(S.consultar(cid,original,"PAGO",k),e=>e.statusCode===404);assert.deepEqual(f.foto(),antes);
}));
test("retry y fallos tras insertar/CAS preservan atomicidad y misma clave recuperable",async()=>{
 for(const modo of ["cierreDespues","casCierre","closeCierre"])await entornoCiclo(async f=>{
  const b=await preparar(),antes=f.foto();f.flagsCiclo[modo]=true;await assert.rejects(S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx}));assert.deepEqual(f.foto(),antes);f.flagsCiclo[modo]=false;
  f.flags.retry=true;let capturas=0;await S.cerrar(u,original,"PAGO",k,b,{capturarContexto:()=>{capturas++;return ctx();}});assert.equal(capturas,1);assert.equal(f.cierresTarjeta().length,1);assert.equal(f.state().control.cierreTarjetaSecuencia,1);
 });
});
test("cierre de sesión fallido mantiene resultado incierto recuperable por GET sin otro cierre",async()=>entornoCiclo(async f=>{
 const b=await preparar();f.flagsCiclo.closeSession=true;await assert.rejects(S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx}));f.flagsCiclo.closeSession=false;const antes=f.foto();assert.equal((await S.consultar(u,original,"PAGO",k)).noAplicada,true);assert.deepEqual(f.foto(),antes);
}));
test("truncamiento, hash, control parcial o referencia alterados bloquean consultas y aplicación sin reparar",async()=>{
 for(const modo of ["truncado","hash","control","parcial","original"])await entornoCiclo(async f=>{
  const b=await preparar();await S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx});
  if(modo==="truncado")f.flagsCiclo.rawCierre=()=>[];
  if(modo==="hash")f.cierresTarjeta()[0].hashActual="f".repeat(64);
  if(modo==="control")f.control({...f.state().control,cierreTarjetaSecuencia:2});
  if(modo==="parcial"){const c=f.state().control;delete c.cierreTarjetaHash;f.control(c);}
  if(modo==="original"){const r=f.cierresTarjeta()[0];r.reciboOriginalHash="f".repeat(64);r.hashActual=C.hash(r);f.control({...f.state().control,cierreTarjetaHash:r.hashActual});}
  const antes=f.foto();await assert.rejects(S.consultar(u,original,"PAGO",k));await assert.rejects(S.aplicar(datos("PAGO",b,n)));assert.deepEqual(f.foto(),antes);
 });
});
test("admisión captura body antes de índices; accesores/consentimiento/TTL se rechazan sin escribir",async()=>entornoCiclo(async f=>{
 const b=await preparar(),owner=new mongoose.Types.ObjectId(u),originalBody=copy(b);
 f.flags.alIndices=()=>{owner.id.fill(0);b.confirmacionCierre=false;b.solicitud.body.motivo="Cambió durante índices";};
 const r=await S.cerrar(owner,original,"PAGO",k,b,{capturarContexto:ctx});assert.deepEqual(r.recibo.solicitud,originalBody.solicitud);f.flags.alIndices=null;const antes=f.foto();
 let accesos=0;const a={};Object.defineProperty(a,"confirmacionCierre",{enumerable:true,get(){accesos++;return true;}});
 for(const body of [a,{...originalBody,confirmacionCierre:false}])await assert.rejects(S.cerrar(u,original,"PAGO",n,body,{capturarContexto:ctx}),e=>e.statusCode===400);assert.equal(accesos,0);
 for(const flag of ["ttlCierre","indicesCierre"]){f.flagsCiclo[flag]=true;const opens=f.opens();await assert.rejects(S.consultar(u,original,"PAGO",k),e=>e.statusCode===503);assert.equal(f.opens(),opens);f.flagsCiclo[flag]=false;}assert.deepEqual(f.foto(),antes);
}));
test("modelo y política exigen solo INSERT, índices exactos y cobertura de respaldo",async()=>{
 for(const op of [()=>M.updateOne({},{}),()=>M.deleteMany({}),()=>M.bulkWrite([])])await assert.rejects(op(),/APPEND_ONLY/);
 const P=require(root+"security/ledgerPersonalDbPrivileges.service"),B=require(root+"services/respaldoFinancieroPersonal.service");assert.ok(P.COLECCIONES.includes(M.collection.collectionName));assert.ok(B.COLECCIONES.includes(M.collection.collectionName));assert.throws(()=>B.verificarCoberturaProtegida({colecciones:B.COLECCIONES.filter(n=>n!==M.collection.collectionName)}));
});
test("handler real de cierre usa JWT/clave, no-store y recibo; error interno sin detalles",async()=>entornoCiclo(async f=>{
 const b=await preparar(),router=require(root+"routes"),h=router.stack.find(x=>x.route?.path==="/tarjetas/pagos/ciclo/:originalSolicitudId/cerrar-solicitud").route.stack.at(-1).handle,capturar=Aud.capturar,crearRes=()=>({code:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}}),req={personalAuth:{userId:u},params:{originalSolicitudId:original},query:{},body:b,get:()=>k};
 const contexto=ctx();try{Aud.capturar=()=>contexto;const r=crearRes();await h(req,r);assert.equal(r.code,201);assert.match(r.headers["Cache-Control"],/no-store/);assert.equal(r.body.recibo.usuarioId,u);assert.equal(r.body.recibo.noAplicada,true);
 const cerrar=S.cerrar;try{S.cerrar=async()=>{throw Error("mongodb://PRIVADO");};const error=crearRes();await h(req,error);assert.equal(error.code,500);assert.doesNotMatch(JSON.stringify(error.body),/mongodb|PRIVADO/);}finally{S.cerrar=cerrar;}
 const q=crearRes();await h({...req,query:{usuarioId:cid}},q);assert.equal(q.code,400);
 }finally{Aud.capturar=capturar;}
}));

test("respaldo V38 captura y restaura BSON de cierre/control en destino aislado simulado; V37 sigue legible",async t=>entornoCiclo(async f=>{
 const b=await preparar();await S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx});const antes=f.foto(),Bkp=require(root+"services/respaldoFinancieroPersonal.service"),{origen,destino,conDestino}=require("./helpers/respaldoPersonalFake"),o=origen(antes),clave=crypto.randomBytes(32),r=await Bkp.crearRespaldo({cliente:o.cliente,base:"base_sintetica",clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),p=Bkp.descifrar(r.archivo,clave),fila=p.colecciones.find(x=>x.nombre===M.collection.collectionName),raw=Buffer.from(fila.documentos[0],"base64");
 assert.equal(p.version,38);assert.equal(p.colecciones.length,68);assert.deepEqual(raw,o.datos.get(M.collection.collectionName)[0]);assert.equal(C.hash(mongoose.mongo.BSON.deserialize(raw)),antes.cierresTarjeta[0].hashActual);
 const d=destino();let restaurado;await conDestino(d,async()=>{restaurado=await Bkp.restaurarEnEnsayo({uri:"mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef",archivo:r.archivo,clave});});
 for(const nombre of [M.collection.collectionName,"fin_cursor_compensaciones_personales_v1"])assert.deepEqual(d.rows.get(nombre),o.datos.get(nombre));
 assert.equal(restaurado.habilitaProduccion,false);assert.equal(restaurado.certificaCustodiaIndependiente,false);assert.deepEqual(f.foto(),antes);
 const legacy={...p,version:37,colecciones:p.colecciones.slice(0,67).map(c=>({...c,documentos:[],hash:crypto.createHash("sha256").update(Buffer.alloc(0)).digest("hex")}))};assert.equal(Bkp.descifrar(Bkp.cifrar(legacy,clave),clave).colecciones.length,67);assert.throws(()=>Bkp.cifrar({...legacy,version:38},clave),/Manifiesto/);
 t.diagnostic(JSON.stringify({ensayoSimulado:true,...r.resumen,restauracion:restaurado}));
}));

test("capacidad agotada conserva mil cierres, permite replay y no poda para admitir otro",async()=>entornoCiclo(async f=>{
 const b=await preparar();await S.cerrar(u,original,"PAGO",k,b,{capturarContexto:ctx});const base=copy(f.cierresTarjeta()[0]);
 for(let i=1;i<C.MAX;i++){const r=copy(base);r._id=new mongoose.Types.ObjectId();r.solicitudId="ciclo_tarjeta_capacidad_"+String(i).padStart(8,"0");r.secuencia=i+1;r.hashAnterior=f.cierresTarjeta().at(-1).hashActual;r.hashActual=C.hash(r);f.cierresTarjeta().push(r);}
 f.control({...f.state().control,cierreTarjetaSecuencia:C.MAX,cierreTarjetaHash:f.cierresTarjeta().at(-1).hashActual});const antes=f.foto();
 await assert.rejects(S.cerrar(u,original,"PAGO",n,b,{capturarContexto:ctx}),e=>e.statusCode===422);assert.deepEqual(f.foto(),antes);assert.equal((await S.cerrar(u,original,"PAGO",k,b)).duplicado,true);assert.deepEqual(f.foto(),antes);
}));
