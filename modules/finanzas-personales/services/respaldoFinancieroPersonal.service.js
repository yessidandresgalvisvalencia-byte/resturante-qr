"use strict";
const crypto=require("node:crypto"),{performance}=require("node:perf_hooks");
const Politica=require("./politicaRecuperacionPersonal.service");
const Indices=require("./politicaIndicesRespaldoPersonal.service");
const {MongoClient,BSON}=require("mongoose").mongo;
const COLECCIONES=Object.freeze([
 "fin_transacciones_personales","fin_eventos_compensatorios_personales_v1","decisionproofpersonals",
 "fin_eventos_v81","fin_vinculos_historicos_v81","fin_cursor_compensaciones_personales_v1",
 "fin_cuentas_personales","fin_reservas_cuotas_recurrentes","fin_prestamos_personales",
 "fin_compromisos_cuotas","fin_compromisos_cuotas_hijas","fin_outbox_personal","fin_retiros_deudas_personales_v1","fin_creditos","fin_ciclo_creditos_legacy_personales_v1","fin_correcciones_prestamos_personales_v1","fin_recibos_aprobacion_personales_v1","fin_borradores_conversacionales","fin_recibos_creacion_prestamos_personales_v1","fin_recibos_creacion_cuentas_personales_v1","fin_conciliaciones_cuentas_personales_v1","fin_ciclo_cuentas_personales_v1","fin_inversiones","fin_inversiones_patrimoniales","fin_activos","fin_activos_patrimoniales","fin_recibos_creacion_activos_personales_v1","fin_recibos_creacion_inversiones_personales_v1","fin_ciclo_activos_personales_v1","fin_ciclo_inversiones_personales_v1","fin_deudas_personales","fin_usuarios_patrimonio","fin_personas","fin_calendario_financiero","fin_capturas_copilot_personales_v1","fin_turnos_conversacionales_personales","fin_contexto_conversacional_personal","fin_eventos_calendario_ingreso_personales_v1","fin_imputaciones_pagos_personales_v1","fin_ciclo_borradores_personales_v1","fin_metas","fin_recibos_creacion_metas_personales_v1","fin_ciclo_metas_personales_v1","fin_cursor_metas_personales_v1","fin_recibos_revision_trabajo_personales_v1","fin_resoluciones_retiros_deudas_personales_v1","fin_transferencias_directas_personales_v1","fin_cierres_transferencias_personales_v1","fin_recibos_tarjetas_personales_v1","fin_movimientos","fin_cabezas_v81","decisionchainheadpersonals","fin_migraciones_personales","fin_acciones_progreso_personal","cerebro_decisiones_personales","fin_entitlement_sync","fin_eventos_procesados_personal","fin_feedback_decisiones","fin_identidades_personales","fin_macro_snapshots","fin_market_snapshots","fin_notificaciones_personales","fin_perfiles_inversion","fin_preferencias_mentor","cerebro_recomendaciones_inversion","cerebro_reportes_neuronas_personales","fin_suscripciones","fin_cierres_ciclos_tarjetas_personales_v1","fin_sesiones_conversacionales_personales"
]);
const VERSION_ACTUAL=39;
const MAX_DOCS=5000,MAX_BYTES=16*1024*1024,AAD=Buffer.from("GRUK_PERSONAL_BACKUP_V1");
const iso=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const erroresPropios=new WeakSet();
const problema=m=>{const e=Object.assign(new Error(m),{code:"RESPALDO_PERSONAL_RECHAZADO"});erroresPropios.add(e);return e;};
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
function claveValida(clave){if(!Buffer.isBuffer(clave)||clave.length!==32)throw problema("Clave independiente de 32 bytes requerida");}
function validarContenido(p){
 const alcance=p?.version===1?COLECCIONES.slice(0,12):p?.version===2?COLECCIONES.slice(0,13):p?.version===3?COLECCIONES.slice(0,15):p?.version===4?COLECCIONES.slice(0,16):p?.version===5?COLECCIONES.slice(0,18):p?.version===6?COLECCIONES.slice(0,19):p?.version===7?COLECCIONES.slice(0,20):p?.version===8?COLECCIONES.slice(0,21):p?.version===9?COLECCIONES.slice(0,22):p?.version===10?COLECCIONES.slice(0,24):p?.version===11?COLECCIONES.slice(0,27):p?.version===12?COLECCIONES.slice(0,28):p?.version===13?COLECCIONES.slice(0,29):p?.version===14?COLECCIONES.slice(0,30):p?.version===15?COLECCIONES.slice(0,33):p?.version===16?COLECCIONES.slice(0,34):p?.version===17?COLECCIONES.slice(0,37):p?.version===18?COLECCIONES.slice(0,38):p?.version===19?COLECCIONES.slice(0,39):p?.version===20?COLECCIONES.slice(0,40):p?.version===21?COLECCIONES.slice(0,42):[22,23,24,25,26,27,28,29,30,31].includes(p?.version)?COLECCIONES.slice(0,44):p?.version===32?COLECCIONES.slice(0,45):p?.version===33?COLECCIONES.slice(0,46):p?.version===34?COLECCIONES.slice(0,47):p?.version===35?COLECCIONES.slice(0,48):p?.version===36?COLECCIONES.slice(0,53):p?.version===37?COLECCIONES.slice(0,67):p?.version===38?COLECCIONES.slice(0,68):p?.version===39?COLECCIONES:[];
 if(!alcance.length||!Array.isArray(p.colecciones)||p.colecciones.length!==alcance.length||
  new Set(p.colecciones.map(c=>c.nombre)).size!==alcance.length||
  !iso(p.inicio)||!iso(p.fin)||Date.parse(p.fin)<Date.parse(p.inicio)||
  !iso(p.retenerHasta)||Date.parse(p.retenerHasta)<=Date.parse(p.fin))throw problema("Manifiesto de respaldo inválido");
 for(const c of p.colecciones){
  if(!alcance.includes(c.nombre)||!Array.isArray(c.documentos)||c.documentos.length>MAX_DOCS||
   !Array.isArray(c.indices)||c.indices.length>100||typeof c.hash!=="string")throw problema("Colección fuera del alcance verificable");
  for(const i of c.indices)Indices.validarIndice(i);
  if(new Set(c.indices.map(i=>i.name)).size!==c.indices.length||!c.indices.some(i=>i.name==="_id_"&&JSON.stringify(i.key)==='{"_id":1}'))throw problema("Índices del respaldo inválidos");
  for(const i of c.indices)if(typeof i.name!=="string"||!i.key||!Object.keys(i.key).length||
   Object.values(i.key).some(v=>![1,-1,"hashed"].includes(v))||i.expireAfterSeconds!==undefined)
   throw problema("Índice con formato no admitido o TTL prohibido en este alcance");
  if(p.version===39&&c.nombre==="fin_sesiones_conversacionales_personales"&&!["sesionId","solicitudId"].every(k=>require("../security/auditoriaIndicesMongoV81.service").indiceExacto(c.indices,["usuarioId",k])))throw problema("Índices de sesiones incompletos");
  const h=crypto.createHash("sha256");
  for(const raw of c.documentos){
   if(typeof raw!=="string"||!raw||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))throw problema("Documento de respaldo inválido");
   const b=Buffer.from(raw,"base64");
   if(b.toString("base64")!==raw||b.length<5||b.readInt32LE(0)!==b.length||b.at(-1)!==0)throw problema("Documento BSON inválido");
   h.update(b);
  }
  if(h.digest("hex")!==c.hash)throw problema("Hash del respaldo no coincide");
 }
 return p;
}
function cifrar(p,clave){
 claveValida(clave);validarContenido(p);
 const raw=Buffer.from(JSON.stringify(p));if(raw.length>MAX_BYTES)throw problema("Respaldo supera capacidad verificable");
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv("aes-256-gcm",clave,iv);c.setAAD(AAD);
 return Buffer.from(JSON.stringify({version:1,algoritmo:"AES-256-GCM",iv:iv.toString("base64"),
  cifrado:Buffer.concat([c.update(raw),c.final()]).toString("base64"),etiqueta:c.getAuthTag().toString("base64")}));
}
function descifrar(archivo,clave){
 claveValida(clave);
 if(!Buffer.isBuffer(archivo)||archivo.length>MAX_BYTES*2)throw problema("Archivo de respaldo inválido");
 try{
  const p=JSON.parse(archivo.toString());
  if(p.version!==1||p.algoritmo!=="AES-256-GCM")throw Error();
  const iv=Buffer.from(p.iv,"base64"),tag=Buffer.from(p.etiqueta,"base64");
  if(iv.length!==12||tag.length!==16)throw Error();
  const d=crypto.createDecipheriv("aes-256-gcm",clave,iv);d.setAAD(AAD);d.setAuthTag(tag);
  const raw=Buffer.concat([d.update(Buffer.from(p.cifrado,"base64")),d.final()]);
  if(raw.length>MAX_BYTES)throw Error();
  return validarContenido(JSON.parse(raw.toString()));
 }catch{throw problema("No se pudo autenticar o validar el respaldo");}
}
function indicesNormales(indices){
 return indices.map(i=>({key:i.key,name:i.name,...Object.fromEntries(
  ["unique","sparse","partialFilterExpression","expireAfterSeconds","collation","hidden"].filter(k=>i[k]!==undefined).map(k=>[k,i[k]]))
 })).sort((a,b)=>a.name.localeCompare(b.name));
}
// Cotas de metadatos por colección. Nunca truncar un inventario para hacerlo coincidir.
async function indicesAcotados(coleccion,comprobar=()=>{}){
 try{
  comprobar();
  const cursor=coleccion.listIndexes({batchSize:1,maxTimeMS:5000}),rows=[],nombres=new Set();let bytes=0;
  try{for await(const row of cursor){comprobar();
   if(rows.length>=100||!row||typeof row!=="object"||Array.isArray(row)||typeof row.name!=="string"||!row.name||nombres.has(row.name))throw Error();
   Indices.validarIndice(row,{servidor:true});
   const raw=BSON.serialize(row);
   if(raw.length>65536||(bytes+=raw.length)>1048576)throw Error();
   nombres.add(row.name);rows.push(BSON.deserialize(raw));comprobar();
  }}finally{await cursor.close();}
  comprobar();if(!nombres.has("_id_"))throw Error();
  return indicesNormales(rows);
 }catch{throw problema("Inventario de índices no verificable; conservar fuentes y destino sin reparar");}
}
const {leerIndicesEnPares}=require("./lecturaIndicesRespaldoPersonal.service");
async function catalogo(db,comprobar=()=>{}){
 comprobar();
 let rows;try{rows=await db.listCollections({name:{$in:COLECCIONES}},{nameOnly:false,maxTimeMS:5000}).toArray();}
 catch{throw problema("Catálogo de captura no disponible; conservar fuentes y archivos");}
 comprobar();
 if(rows.length!==COLECCIONES.length||rows.some(c=>c.type!=="collection"||Object.keys(c.options||{}).length))
  throw problema("Se requieren todas las colecciones ordinarias del alcance sin opciones especiales");
 return BSON.EJSON.stringify(rows.map(c=>({nombre:c.name,uuid:c.info?.uuid})).sort((a,b)=>a.nombre.localeCompare(b.nombre)),{relaxed:false});
}
// Todo historial protegido debe entrar en las capturas nuevas. Los paquetes antiguos
// conservan su manifiesto exacto; no se inventan colecciones al leerlos.
function verificarCoberturaProtegida({colecciones=COLECCIONES,protegidas=require("../security/ledgerPersonalDbPrivileges.service").COLECCIONES,referencias=["movimiento.model","cabezaV81.model","decisionChainHeadPersonal.model","migracionPersonal.model"].map(n=>require("../models/"+n).collection.collectionName)}={}){
 const lista=x=>Array.isArray(x)&&x.length>0&&x.every(n=>typeof n==="string"&&n.length>0)&&new Set(x).size===x.length;
 if(!lista(colecciones)||!lista(protegidas)||!lista(referencias)||[...protegidas,...referencias].some(n=>!colecciones.includes(n)))throw problema("Manifiesto no cubre todo el historial protegido");
 return{version:1,colecciones:colecciones.length,historialProtegido:protegidas.length,referenciasRecuperacion:referencias.length,coberturaProtegidaCompleta:true,certificaRespaldoCompletoAplicacion:false};
}
async function crearRespaldo({cliente,base,clave,retenerHasta,signal,presupuestoMs,limiteMonotonicoMs}){
 claveValida(clave);clave=Buffer.from(clave);
 const conControl=signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined;let control;const comprobar=()=>control?.comprobar();
 try{
 if(conControl)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
 verificarCoberturaProtegida();Politica.verificarClasificacion({colecciones:COLECCIONES});
 if(!cliente||typeof base!=="string"||!base||!iso(retenerHasta)||Date.parse(retenerHasta)<=Date.now())
  throw problema("Conexión, base y retención explícitas requeridas");
 const inicio=new Date(),t=performance.now();let db;
 try{db=cliente.db(base);}catch{throw problema("No se pudo abrir la base de captura; conservar fuentes y archivos");}
 const antes=await catalogo(db,comprobar),indices=await leerIndicesEnPares(db,COLECCIONES,c=>indicesAcotados(c,comprobar),comprobar);
 comprobar();let session;
 try{session=cliente.startSession();}catch{throw problema("No se pudo abrir la sesión de captura; conservar fuentes y archivos");}
 let colecciones;
 try{
  await session.withTransaction(async()=>{
   comprobar();
   const resultado=[];let bytes=0;
   for(const [i,nombre] of COLECCIONES.entries()){comprobar();
    let cursor;try{cursor=db.collection(nombre).find({},{session,raw:true,limit:MAX_DOCS+1,maxTimeMS:5000}).sort({_id:1});}
    catch{throw problema("No se pudo abrir lectura de captura; conservar fuentes y archivos");}
    const hash=crypto.createHash("sha256"),documentos=[];
    try{for await(const raw of cursor){comprobar();
     if(!Buffer.isBuffer(raw)||documentos.length>=MAX_DOCS)throw problema("Lectura de respaldo incompleta o no BSON");
     bytes+=raw.length;if(bytes>MAX_BYTES)throw problema("Respaldo supera capacidad verificable");
     hash.update(raw);documentos.push(raw.toString("base64"));comprobar();
    }}catch(e){if(erroresPropios.has(e))throw e;throw problema("Lectura de captura no confirmada; conservar fuentes y archivos");}
    finally{try{await cursor.close();}catch{throw problema("No se pudo cerrar lectura de captura; conservar fuentes y archivos");}}comprobar();
    resultado.push({nombre,indices:indices[i],documentos,hash:hash.digest("hex")});
   }
   colecciones=resultado;
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
 }catch(e){if(erroresPropios.has(e))throw e;throw problema("Transacción de captura no confirmada; conservar fuentes y archivos");}
 finally{try{await session.endSession();}catch{throw problema("No se pudo cerrar la sesión de captura; conservar fuentes y archivos");}}comprobar();
 if(antes!==await catalogo(db,comprobar))throw problema("El catálogo cambió durante la captura");
 const indicesFinales=await leerIndicesEnPares(db,COLECCIONES,c=>indicesAcotados(c,comprobar),comprobar);
 for(let i=0;i<COLECCIONES.length;i++)if(JSON.stringify(indices[i])!==JSON.stringify(indicesFinales[i]))
  throw problema("Los índices cambiaron durante la captura");
 const fin=new Date(),payload={version:VERSION_ACTUAL,inicio:inicio.toISOString(),fin:fin.toISOString(),retenerHasta,colecciones};
 comprobar();const archivo=cifrar(payload,clave);comprobar();
 return {archivo,resumen:{sha256:sha(archivo),colecciones:colecciones.length,documentos:colecciones.reduce((n,c)=>n+c.documentos.length,0),
  bytes:archivo.length,capturaMs:Math.ceil(performance.now()-t),retenerHasta,certificaCustodiaIndependiente:false}};
 }catch(e){if(conControl)throw problema("Captura no confirmada; conservar fuentes y archivos");throw e;}
 finally{clave.fill(0);try{control?.comprobar();}catch{throw problema("Captura no confirmada; conservar fuentes y archivos");}finally{control?.liberar();}}
}
function validarDestino(uri,env=process.env.NODE_ENV){
 let u;try{u=new URL(uri);}catch{throw problema("Destino de ensayo inválido");}
 if(env==="production"||u.protocol!=="mongodb:"||u.hostname!=="127.0.0.1"||u.port!=="27018"||
  !/^\/gruk_v81_restore_test_[a-f0-9]{16}$/.test(u.pathname)||u.username||u.password||u.search||u.hash)
  throw problema("Restauración limitada a base nueva de ensayo en loopback:27018");
 return u.pathname.slice(1);
}
async function comprobarGuardRestauracion(guard,esperado){
 const cursor=guard.find({},{raw:true,limit:2,batchSize:1,maxTimeMS:5000});let actual,cantidad=0;
 try{cursor.sort({_id:1});for await(const raw of cursor){
  if(++cantidad>1||!Buffer.isBuffer(raw)||raw.length<5||raw.length>65536)throw problema("Guard de ensayo no verificable; conservar destino en cuarentena");
  actual=BSON.deserialize(raw);
 }}finally{await cursor.close();}
 if(cantidad!==1||Object.keys(actual).sort().join(",")!==Object.keys(esperado).sort().join(",")||Object.keys(esperado).some(k=>BSON.EJSON.stringify(actual[k],{relaxed:false})!==BSON.EJSON.stringify(esperado[k],{relaxed:false})))
  throw problema("Guard de ensayo no verificable; conservar destino en cuarentena");
}
// Catálogo completo del destino: sin filtro que oculte colecciones inesperadas.
// Son cotejos puntuales; no sustituyen detener escritores ni un snapshot global.
async function catalogoCierreRestauracion(db,nombres,comprobar=()=>{}){
 comprobar();
 const esperados=new Set(nombres),vistos=new Set(),uuids=new Set(),identidades=[];
 const cursor=db.listCollections({},{nameOnly:false,authorizedCollections:false,batchSize:1,maxTimeMS:5000});
 try{for await(const row of cursor){comprobar();
  if(!nombres.length)throw problema("La base de ensayo debe estar completamente vacía");
  if(vistos.size>=nombres.length||!row||!esperados.has(row.name)||vistos.has(row.name)||row.type!=="collection"||!row.options||typeof row.options!=="object"||Array.isArray(row.options)||Object.keys(row.options).length||!(row.info?.uuid instanceof BSON.Binary)||row.info.uuid.sub_type!==4||row.info.uuid.length()!==16)
   throw problema("Catálogo de restauración no verificable; conservar destino en cuarentena");
  const uuid=BSON.EJSON.stringify(row.info.uuid,{relaxed:false});
  if(uuids.has(uuid))throw problema("Identidad de colección repetida; conservar destino en cuarentena");
  vistos.add(row.name);uuids.add(uuid);identidades.push([row.name,uuid]);comprobar();
 }}finally{await cursor.close();}
 comprobar();if(vistos.size!==esperados.size)throw problema("Catálogo de restauración incompleto; conservar destino en cuarentena");
 return JSON.stringify(identidades.sort((a,b)=>a[0].localeCompare(b[0])));
}
async function restaurarEnEnsayo({uri,auth,archivo,clave,signal,presupuestoMs,limiteMonotonicoMs}){
 const base=validarDestino(uri);claveValida(clave);
 if(!Buffer.isBuffer(archivo)||archivo.length>MAX_BYTES*2)throw problema("Archivo de respaldo inválido");
 const original=Buffer.from(archivo),p=descifrar(original,clave),archivoHash=sha(original),t=performance.now();
 const cliente=new MongoClient(uri,{auth,authSource:base,directConnection:true,serverSelectionTimeoutMS:5000});
 let control;const comprobar=()=>{try{control?.comprobar();}catch{throw problema("Ensayo interrumpido; conservar destino en cuarentena");}};
 try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});
  comprobar();await cliente.connect();comprobar();const db=cliente.db(base);
  await catalogoCierreRestauracion(db,[]);comprobar();
  // createCollection actúa como reclamación exclusiva. Un error deja el destino
  // en cuarentena, sin borrar nada ni sobrescribir una base preexistente.
  comprobar();await db.createCollection("__gruk_restore_guard");comprobar();
  const guard=db.collection("__gruk_restore_guard");
  const inicial={_id:"ensayo",estado:"INCOMPLETO",archivoHash},insercion=await guard.insertOne({...inicial});comprobar();
  if(insercion?.acknowledged!==true||insercion.insertedId!=="ensayo")throw problema("Creación del guard no confirmada; conservar destino en cuarentena");
  const cuarentena=[];let bytesVerificados=0;
  for(const c of p.colecciones){
   comprobar();
   const destino=Politica.nombreDestino(p.version,c.nombre);if(destino!==c.nombre)cuarentena.push({origen:c.nombre,destino});
   await db.createCollection(destino);comprobar();
   for(const i of c.indices)if(i.name!=="_id_"){
    const {key,...opciones}=i;comprobar();await db.collection(destino).createIndex(key,opciones);comprobar();
   }
   if(c.documentos.length){comprobar();await db.collection(destino).insertMany(c.documentos.map(raw=>BSON.deserialize(Buffer.from(raw,"base64"),{promoteValues:false})),{ordered:true});comprobar();}
   // No acumular documentos restaurados en memoria antes de comprobar su cota.
   const cursor=db.collection(destino).find({},{raw:true,limit:MAX_DOCS+1,batchSize:1,maxTimeMS:5000}),h=crypto.createHash("sha256");let cantidad=0;
   try{cursor.sort({_id:1});for await(const raw of cursor){
    comprobar();
    if(!Buffer.isBuffer(raw)||cantidad>=c.documentos.length||cantidad>=MAX_DOCS||(bytesVerificados+=raw.length)>MAX_BYTES)
     throw problema("Lectura restaurada fuera del alcance verificable; conservar destino en cuarentena");
    cantidad++;h.update(raw);
   }}finally{await cursor.close();}
   if(cantidad!==c.documentos.length||h.digest("hex")!==c.hash||
    JSON.stringify(await indicesAcotados(db.collection(destino)))!==JSON.stringify(c.indices))
    throw problema("Restauración no coincide con documentos o índices originales");
   comprobar();
  }
  comprobar();const restauracionMs=Math.ceil(performance.now()-t),nombres=["__gruk_restore_guard",...p.colecciones.map(c=>Politica.nombreDestino(p.version,c.nombre))],catalogo=await catalogoCierreRestauracion(db,nombres);
  await comprobarGuardRestauracion(guard,inicial);comprobar();
  const cierre={estado:cuarentena.length?"VERIFICADO_EN_CUARENTENA":"VERIFICADO",restauracionMs,...(cuarentena.length?{cuarentena,habilitaProduccion:false}:{})};
  comprobar();const resultado=await guard.updateOne({...inicial},{$set:cierre},{upsert:false});comprobar();
  if(resultado?.acknowledged!==true||resultado.matchedCount!==1||resultado.modifiedCount!==1||resultado.upsertedCount!==0||resultado.upsertedId!=null)
   throw problema("Finalización del guard no confirmada; conservar y reverificar destino sin sobrescribir");
  await comprobarGuardRestauracion(guard,{...inicial,...cierre});comprobar();
  if(catalogo!==await catalogoCierreRestauracion(db,nombres))throw problema("Identidad de catálogo cambió; conservar y reverificar destino en cuarentena");
  comprobar();return {verificado:true,colecciones:p.colecciones.length,documentos:p.colecciones.reduce((n,c)=>n+c.documentos.length,0),
   restauracionMs,edadRespaldoMs:Math.max(0,Date.now()-Date.parse(p.fin)),...(cuarentena.length?{cuarentena,habilitaProduccion:false,requiereRevisionOperativa:true}:{}),certificaRpoProduccion:false,certificaCustodiaIndependiente:false};
 }catch(e){
  if(e.code==="RESPALDO_PERSONAL_RECHAZADO")throw e;
  throw problema("No se pudo completar la restauración; conservar destino en cuarentena");
 }finally{try{try{await cliente.close();}catch{throw problema("No se pudo cerrar el cliente de ensayo; conservar y reverificar el destino sin sobrescribir");}comprobar();}finally{control?.liberar();}}
}
// Revisión posterior, solo lectura. Contrasta una base de ensayo detenida con el
// archivo autenticado; no promueve cuarentena ni certifica cadenas financieras.
async function verificarEnsayoRestaurado({uri,auth,archivo,clave,signal,presupuestoMs,limiteMonotonicoMs}){
 if(signal===undefined&&presupuestoMs===undefined&&limiteMonotonicoMs===undefined)return verificarEnsayoInterno({uri,auth,archivo,clave});
 let control;
 try{
  control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});control.comprobar();
  return await verificarEnsayoInterno({uri,auth,archivo,clave,comprobar:()=>control.comprobar()});
 }catch{throw problema("Ensayo restaurado no verificable; conservar archivo y destino en cuarentena");}
 finally{try{control?.comprobar();}catch{throw problema("Ensayo restaurado no verificable; conservar archivo y destino en cuarentena");}finally{control?.liberar();}}
}
async function verificarEnsayoInterno({uri,auth,archivo,clave,comprobar=()=>{}}){
 comprobar();
 const base=validarDestino(uri),original=Buffer.isBuffer(archivo)?Buffer.from(archivo):archivo,p=descifrar(original,clave),archivoHash=sha(original),t=performance.now();
 const destinos=p.colecciones.map(c=>Politica.nombreDestino(p.version,c.nombre)),cuarentena=p.colecciones.filter(c=>Politica.nombreDestino(p.version,c.nombre)!==c.nombre).map(c=>({origen:c.nombre,destino:Politica.nombreDestino(p.version,c.nombre)})),nombres=["__gruk_restore_guard",...destinos];
 let cliente,session;
 const texto=x=>BSON.EJSON.stringify(x,{relaxed:false});
 async function catalogoDestino(db){return catalogoCierreRestauracion(db,nombres,comprobar);}
 async function guardia(db,sesion){
  comprobar();
  const cursor=db.collection("__gruk_restore_guard").find({},{...(sesion?{session:sesion}:{}),raw:true,limit:2,batchSize:1,maxTimeMS:5000});let rawGuard,cantidad=0;
  try{cursor.sort({_id:1});for await(const raw of cursor){comprobar();
   if(++cantidad>1||!Buffer.isBuffer(raw)||raw.length<5||raw.length>65536)throw Error();
   rawGuard=Buffer.from(raw);
  }}finally{await cursor.close();}
  comprobar();if(cantidad!==1)throw Error();
  const g=BSON.deserialize(rawGuard),campos=cuarentena.length?"_id,archivoHash,cuarentena,estado,habilitaProduccion,restauracionMs":"_id,archivoHash,estado,restauracionMs";
  if(Object.keys(g).sort().join(",")!==campos||g._id!=="ensayo"||g.archivoHash!==archivoHash||g.estado!==(cuarentena.length?"VERIFICADO_EN_CUARENTENA":"VERIFICADO")||!Number.isSafeInteger(g.restauracionMs)||g.restauracionMs<0||cuarentena.length&&(g.habilitaProduccion!==false||texto(g.cuarentena)!==texto(cuarentena)))throw Error();
  return rawGuard.toString("base64");
 }
 try{
  try{
   comprobar();cliente=new MongoClient(uri,{auth,authSource:base,directConnection:true,serverSelectionTimeoutMS:5000});await cliente.connect();comprobar();const db=cliente.db(base);require("../security/lectorRespaldoPersonal.service").validarLectura(await db.command({connectionStatus:1,showPrivileges:true}),base,nombres);comprobar();const antes=await catalogoDestino(db),indices=await leerIndicesEnPares(db,destinos,c=>indicesAcotados(c,comprobar),comprobar);
   for(let i=0;i<destinos.length;i++){
    if(texto(indices[i])!==texto(p.colecciones[i].indices))throw Error();
   }
   comprobar();session=cliente.startSession();let guardiaOriginal,documentos;
   await session.withTransaction(async()=>{
    comprobar();
    guardiaOriginal=await guardia(db,session);let bytes=0,total=0;
    for(let i=0;i<destinos.length;i++){comprobar();
     const c=p.colecciones[i],cursor=db.collection(destinos[i]).find({},{session,raw:true,limit:MAX_DOCS+1,batchSize:1,maxTimeMS:5000}),h=crypto.createHash("sha256");let cantidad=0;
     try{cursor.sort({_id:1});for await(const raw of cursor){comprobar();if(!Buffer.isBuffer(raw)||++cantidad>MAX_DOCS||(bytes+=raw.length)>MAX_BYTES)throw Error();h.update(raw);}}finally{await cursor.close();}comprobar();
     if(cantidad!==c.documentos.length||h.digest("hex")!==c.hash)throw Error();total+=cantidad;
    }
    documentos=total;
   },{readConcern:{level:"snapshot"},readPreference:"primary"});
   if(guardiaOriginal!==await guardia(db)||antes!==await catalogoDestino(db))throw Error();
   const indicesFinales=await leerIndicesEnPares(db,destinos,c=>indicesAcotados(c,comprobar),comprobar);
   for(let i=0;i<destinos.length;i++)if(texto(indices[i])!==texto(indicesFinales[i]))throw Error();
   comprobar();return{version:"FP_VERIFICACION_ENSAYO_RESTAURADO_V1",estado:"COINCIDE_CON_ARCHIVO_EN_CUARENTENA",privilegiosLecturaVerificados:true,revisionOutbox:require("./revisionOutboxRestauradaPersonal.service").diagnosticar(p),archivoHash,versionRespaldo:p.version,colecciones:destinos.length,documentos,verificacionMs:Math.ceil(performance.now()-t),edadRespaldoMs:Math.max(0,Date.now()-Date.parse(p.fin)),habilitaProduccion:false,certificaIntegridadFinanciera:false,certificaEstadoOperativo:false,certificaRpoProduccion:false,certificaCustodiaIndependiente:false};
  }finally{try{if(session)await session.endSession();}finally{if(cliente)await cliente.close();}}
 }catch{throw problema("Ensayo restaurado no verificable; conservar archivo y destino en cuarentena");}
}
module.exports={VERSION_ACTUAL,COLECCIONES,verificarCoberturaProtegida,crearRespaldo,restaurarEnEnsayo,verificarEnsayoRestaurado,validarDestino,cifrar,descifrar};
