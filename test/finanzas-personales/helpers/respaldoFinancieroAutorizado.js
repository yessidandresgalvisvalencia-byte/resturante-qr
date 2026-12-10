"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {MongoClient,BSON}=require("mongoose").mongo;
const {COLECCIONES,crearRespaldo,cifrar,descifrar,restaurarEnEnsayo,verificarEnsayoRestaurado}=require("../../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service");
async function probarRespaldoFinancieroAutorizado({db,uri,password,muestra}){
 const reader=new MongoClient(uri,{auth:{username:"reader",password},authSource:db.databaseName,directConnection:true,serverSelectionTimeoutMS:5000});
 const clave=crypto.randomBytes(32),destino="gruk_v81_restore_test_"+crypto.randomBytes(8).toString("hex"),usuario="restore_"+crypto.randomBytes(5).toString("hex"),secreto=crypto.randomBytes(24).toString("hex");
 try{
  await reader.connect();const origen=reader.db(db.databaseName);
  const {validarLectura}=require("../../../modules/finanzas-personales/tools/respaldoPersonal");
  assert.equal(validarLectura(await origen.command({connectionStatus:1,showPrivileges:true}),db.databaseName,COLECCIONES).soloLectura,true);
  assert.throws(()=>validarLectura({ok:1,authInfo:{authenticatedUsers:[{user:"ensayo",db:db.databaseName}],authenticatedUserRoles:[{role:"inseguro",db:db.databaseName}],authenticatedUserPrivileges:[{resource:{db:db.databaseName,collection:""},actions:["find","listCollections","listIndexes","insert"]}]}},db.databaseName,COLECCIONES),e=>e.code==="RESPALDO_OPERATIVO_RECHAZADO");
  console.log("FP_RESPALDO_SOLO_LECTURA_V1: privilegios efectivos del lector verificados antes de capturar; escritura rechazada");
  await assert.rejects(origen.collection(COLECCIONES[0]).updateOne({_id:"sin-coincidencia"},{$set:{valor:1}}),e=>e.code===13);
  const conteos=async()=>Promise.all(COLECCIONES.map(async n=>[n,await origen.collection(n).countDocuments({})]));
  const antes=await conteos(),respaldo=await crearRespaldo({cliente:reader,base:db.databaseName,clave,retenerHasta:new Date(Date.now()+7*86400000).toISOString()});
  assert.deepEqual(await conteos(),antes);assert.equal(respaldo.resumen.certificaCustodiaIndependiente,false);
  const payload=descifrar(respaldo.archivo,clave);
  if(muestra)require("./muestraRespaldoRepresentativa").verificarMuestra(payload,muestra);
  assert.equal(payload.version,38);const nombreRecibosTarjeta=require("../../../modules/finanzas-personales/models/reciboOperacionTarjetaPersonal.model").collection.collectionName,tarjetasPayload=payload.colecciones.find(c=>c.nombre===nombreRecibosTarjeta);assert.ok(tarjetasPayload&&tarjetasPayload.documentos.length>0,"el fixture previo debe crear recibos originales de tarjeta");for(const raw of tarjetasPayload.documentos)require("../../../modules/finanzas-personales/services/operacionTarjetaRecuperablePersonal.service").verificar(BSON.deserialize(Buffer.from(raw,"base64")));
  assert.equal(payload.colecciones.length,COLECCIONES.length);assert.equal(respaldo.resumen.documentos,antes.reduce((n,[,c])=>n+c,0));
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"gruk-backup-ensayo-"));
  const archivoServicio=require("../../../modules/finanzas-personales/services/archivoRespaldoPersonal.service");
  const reciboArchivo=await archivoServicio.archivarRespaldo({directorio:dir,archivo:respaldo.archivo,clave}),archivo=path.join(dir,reciboArchivo.sha256+".gruk-backup");
  assert.equal(reciboArchivo.sincronizadoLocal,true);assert.equal(reciboArchivo.certificaCustodiaIndependiente,false);
  assert.equal((await archivoServicio.archivarRespaldo({directorio:dir,archivo:respaldo.archivo,clave})).repetido,true);
  assert.equal((await archivoServicio.verificarArchivo({directorio:dir,sha256:reciboArchivo.sha256,clave})).verificado,true);
  console.log("FP_ARCHIVO_RESPALDO_V1: creación exclusiva, lectura autenticada, sincronización local y reintento sin sobrescribir; no acredita retención externa");
  assert.equal((await fs.stat(archivo)).mode&0o777,0o600);
  await assert.rejects(fs.writeFile(archivo,Buffer.from("no sobrescribir"),{flag:"wx"}),e=>e.code==="EEXIST");
  assert.deepEqual(await fs.readFile(archivo),respaldo.archivo);
  // Credencial de restauración distinta, limitada a la base nueva del ensayo.
  const objetivo=db.client.db(destino);
  await objetivo.command({createUser:usuario,pwd:secreto,roles:[{role:"readWrite",db:destino}]});
  const post=new BSON.ObjectId();
  await db.collection("fin_cuentas_personales").insertOne({_id:post,usuarioId:new BSON.ObjectId(),nombre:"Posterior a captura",saldoMinor:0});
  const resultado=await restaurarEnEnsayo({uri:"mongodb://127.0.0.1:27018/"+destino,auth:{username:usuario,password:secreto},archivo:await fs.readFile(archivo),clave});
  assert.equal(resultado.verificado,true);assert.equal(resultado.documentos,respaldo.resumen.documentos);assert.equal(resultado.colecciones,COLECCIONES.length);
  assert.equal(await objetivo.collection("fin_cuentas_personales").countDocuments({_id:post}),0);
  const tarjetasRestauradas=await objetivo.collection(nombreRecibosTarjeta).find({},{raw:true,maxTimeMS:5000}).sort({_id:1}).toArray();assert.deepEqual(tarjetasRestauradas.map(b=>b.toString("base64")),tarjetasPayload.documentos);for(const raw of tarjetasRestauradas)require("../../../modules/finanzas-personales/services/operacionTarjetaRecuperablePersonal.service").verificar(BSON.deserialize(raw));console.log("FP_RESPALDO_TARJETA_V36: recibos originales e índices incluidos, BSON exacto y verificación semántica en destino aislado");
  if(muestra){const politica=require("../../../modules/finanzas-personales/services/politicaRecuperacionPersonal.service"),restauradas=[];for(const c of payload.colecciones){const rows=await objetivo.collection(politica.nombreDestino(payload.version,c.nombre)).find({},{raw:true}).sort({_id:1}).toArray();restauradas.push({nombre:c.nombre,documentos:rows.map(b=>b.toString("base64"))});}const revision=require("./muestraRespaldoRepresentativa").verificarMuestra({...payload,colecciones:restauradas},muestra);console.log("FP_RESPALDO_MUESTRA_REPRESENTATIVA "+JSON.stringify(revision));}
  assert.equal(resultado.certificaRpoProduccion,false);assert.equal(resultado.certificaCustodiaIndependiente,false);
  assert.ok(resultado.restauracionMs>=0);assert.ok(resultado.edadRespaldoMs>=0);
  const guard=await objetivo.collection("__gruk_restore_guard").findOne({_id:"ensayo"});assert.equal(guard.estado,"VERIFICADO_EN_CUARENTENA");assert.equal(resultado.habilitaProduccion,false);for(const c of resultado.cuarentena){assert.equal(await objetivo.collection(c.origen).countDocuments({}),0);const esperado=payload.colecciones.find(x=>x.nombre===c.origen).documentos;const actual=await objetivo.collection(c.destino).find({},{raw:true}).sort({_id:1}).toArray();assert.deepEqual(actual.map(b=>b.toString("base64")),esperado);}assert.equal(await objetivo.collection("fin_reset_tokens_personales").countDocuments({}),0);console.log("FP_RECUPERACION_CUARENTENA_V37: identidad/derechos/outbox aislados, tokens efímeros excluidos, sin habilitación de producción");
  // Segunda conexión separada de restauración, con rol de lectura del ensayo.
  const lectorVerificacion=usuario+"_verificar",secretoVerificacion=crypto.randomBytes(24).toString("hex");
  await objetivo.command({createUser:lectorVerificacion,pwd:secretoVerificacion,roles:[{role:"read",db:destino}]});
  const guardAntes=BSON.serialize(guard),reverificacion=await verificarEnsayoRestaurado({uri:"mongodb://127.0.0.1:27018/"+destino,auth:{username:lectorVerificacion,password:secretoVerificacion},archivo:respaldo.archivo,clave});
  assert.equal(reverificacion.revisionOutbox.version,"FP_REVISION_OUTBOX_RESTAURADA_V1");assert.equal(reverificacion.revisionOutbox.eventos,payload.colecciones.find(c=>c.nombre==="fin_outbox_personal").documentos.length);assert.equal(reverificacion.revisionOutbox.marcas,payload.colecciones.find(c=>c.nombre==="fin_eventos_procesados_personal").documentos.length);assert.equal(Object.values(reverificacion.revisionOutbox.clasificacion).reduce((a,b)=>a+b,0),reverificacion.revisionOutbox.marcas);assert.equal(reverificacion.revisionOutbox.autorizaRepublicar,false);assert.equal(reverificacion.revisionOutbox.habilitaProduccion,false);
  console.log("FP_REVISION_OUTBOX_RESTAURADA_V1: vínculos agregados de archivo/ensayo, sin republicar ni levantar cuarentena");
  assert.equal(reverificacion.privilegiosLecturaVerificados,true);await assert.rejects(verificarEnsayoRestaurado({uri:"mongodb://127.0.0.1:27018/"+destino,auth:{username:usuario,password:secreto},archivo:respaldo.archivo,clave}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO");
  assert.equal(reverificacion.estado,"COINCIDE_CON_ARCHIVO_EN_CUARENTENA");assert.equal(reverificacion.documentos,respaldo.resumen.documentos);assert.equal(reverificacion.habilitaProduccion,false);assert.equal(reverificacion.certificaEstadoOperativo,false);
  assert.deepEqual(BSON.serialize(await objetivo.collection("__gruk_restore_guard").findOne({_id:"ensayo"})),guardAntes);assert.deepEqual(await conteos(),antes.map(([n,c])=>[n,c+(n==="fin_cuentas_personales"?1:0)]));
  console.log("FP_REVERIFICACION_LECTOR_V2: readWrite rechazado y lectura efectiva comprobada, sin mutar guardia");
  console.log("FP_REVERIFICACION_RESTAURACION_V1: lector separado contrasta archivo/BSON/índices/guardia; conserva cuarentena, sin habilitación operativa");
  const antesReintento=await objetivo.collection("fin_transacciones_personales").countDocuments({});
  await assert.rejects(require("../../../modules/finanzas-personales/security/baseOperativaPersonal.service").exigirBaseOperativa(objetivo),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");
  console.log("FP_ARRANQUE_CUARENTENA_V1: catálogo de restauración bloquea habilitación sin leer ni mutar sus documentos");
  await assert.rejects(restaurarEnEnsayo({uri:"mongodb://127.0.0.1:27018/"+destino,auth:{username:usuario,password:secreto},archivo:respaldo.archivo,clave}),/completamente vacía/);
  assert.equal(await objetivo.collection("fin_transacciones_personales").countDocuments({}),antesReintento);
  // Paquete de ensayo autenticado pero con _id duplicado: falla al insertar,
  // conserva la cuarentena y no permite reintentar sobre el destino parcial.
  const parcial="gruk_v81_restore_test_"+crypto.randomBytes(8).toString("hex"),usuarioParcial=usuario+"_fallo",claveParcial=crypto.randomBytes(24).toString("hex");
  const dbParcial=db.client.db(parcial);
  await dbParcial.command({createUser:usuarioParcial,pwd:claveParcial,roles:[{role:"readWrite",db:parcial}]});
  const mal=descifrar(respaldo.archivo,clave),primera=mal.colecciones[0];assert.ok(primera.documentos.length);
  primera.documentos.push(primera.documentos[0]);
  const hashMal=crypto.createHash("sha256");for(const raw of primera.documentos)hashMal.update(Buffer.from(raw,"base64"));primera.hash=hashMal.digest("hex");
  const defectuoso=cifrar(mal,clave),destinoParcial={uri:"mongodb://127.0.0.1:27018/"+parcial,auth:{username:usuarioParcial,password:claveParcial},archivo:defectuoso,clave};
  await assert.rejects(restaurarEnEnsayo(destinoParcial),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&!e.message.includes("E11000"));
  assert.equal((await dbParcial.collection("__gruk_restore_guard").findOne({_id:"ensayo"})).estado,"INCOMPLETO");
  await assert.rejects(require("../../../modules/finanzas-personales/security/baseOperativaPersonal.service").exigirBaseOperativa(dbParcial),e=>e.code==="BASE_RESTAURADA_EN_CUARENTENA");
  const cantidadParcial=await dbParcial.collection(COLECCIONES[0]).countDocuments({});
  await assert.rejects(verificarEnsayoRestaurado(destinoParcial),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO");
  await assert.rejects(restaurarEnEnsayo(destinoParcial),/completamente vacía/);
  assert.equal(await dbParcial.collection(COLECCIONES[0]).countDocuments({}),cantidadParcial);
  // Sin borrar origen, destino ni paquete: el contenedor y tmp son efímeros de CI.
  console.log("RESPALDO_ENSAYO_METRICAS "+JSON.stringify({colecciones:resultado.colecciones,documentos:resultado.documentos,
   capturaMs:respaldo.resumen.capturaMs,restauracionMs:resultado.restauracionMs,edadRespaldoMs:resultado.edadRespaldoMs,
   bytes:respaldo.resumen.bytes,custodiaIndependiente:false,rpoProduccion:false}));
 }finally{clave.fill(0);await reader.close();}
}
module.exports={probarRespaldoFinancieroAutorizado};
