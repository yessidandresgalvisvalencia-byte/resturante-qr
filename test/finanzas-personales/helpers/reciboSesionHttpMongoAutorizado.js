"use strict";
const assert=require("node:assert/strict");
async function ensayar({db,base,user,password,a,b,id,cierre}){
 if(base!=="gruk_v81_restore_test_3220000000000001")throw Error("Base HTTP sintética inválida");
 const mongoose=require("mongoose"),express=require("express"),jwt=require("jsonwebtoken");
 assert.equal(mongoose.connection.readyState,0,"Conexión global ya ocupada");
 for(const name of ["fin_identidades_personales","fin_suscripciones"]){assert.equal((await db.listCollections({name}).toArray()).length,0);await db.createCollection(name);}
 await db.collection("fin_identidades_personales").insertMany([a,b].map(_id=>({_id,estado:"ACTIVA",tokenVersion:1})));
 const nombres=["fin_sesiones_conversacionales_personales","fin_contexto_conversacional_personal","fin_identidades_personales","fin_suscripciones"];
 const snapshot=async()=>Promise.all(nombres.map(n=>db.collection(n).find({},{raw:true}).sort({_id:1}).toArray()));
 const antes=await snapshot(),previo=process.env.PERSONAL_JWT_SECRET;
 process.env.PERSONAL_JWT_SECRET=require("node:crypto").randomBytes(48).toString("hex");
 let server;const escrituras=[];
 try{
  await mongoose.connect("mongodb://127.0.0.1:27018/"+base,{auth:{username:user,password},authSource:base,directConnection:true,autoCreate:false,autoIndex:false,monitorCommands:true,serverSelectionTimeoutMS:5000});
  mongoose.connection.getClient().on("commandStarted",e=>{if(["insert","update","delete","findAndModify","create","createIndexes","drop"].includes(e.commandName))escrituras.push(e.commandName);});
  const app=express();app.use(express.json());
  let respuestasPerdidas=0;
  app.use((req,res,next)=>{
   if(req.headers["x-ensayo-respuesta-perdida"]==="CIERRE_SINTETICO_LOCAL"){
    const json=res.json;
    res.json=function(body){
     if(body?.ok===true&&body.recibo?.cerrada===true){respuestasPerdidas++;res.destroy();return res;}
     return json.call(this,body);
    };
   }
   next();
  });
  app.use(require("../../../modules/finanzas-personales/routes"));
  server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
  const url="http://127.0.0.1:"+server.address().port+"/conversaciones/sesiones/"+id+"/cierres/recibos/cierre_sintetico001";
  const token=owner=>jwt.sign({scope:"finanzas:personal",tokenVersion:1},process.env.PERSONAL_JWT_SECRET,{subject:owner.toHexString(),algorithm:"HS256",audience:"gruk-finanzas-personales",issuer:"gruk",expiresIn:120});
  const get=async(u,t)=>fetch(u,{headers:t?{Authorization:"Bearer "+t}:{}});
  let r=await get(url);assert.equal(r.status,401);assert.match(r.headers.get("cache-control"),/no-store/);
  r=await get(url,"invalido");assert.equal(r.status,401);assert.match(r.headers.get("cache-control"),/no-store/);
  const firmar=(payload={},opciones={},clave=process.env.PERSONAL_JWT_SECRET)=>jwt.sign({scope:"finanzas:personal",tokenVersion:1,...payload},clave,{subject:a.toHexString(),algorithm:"HS256",audience:"gruk-finanzas-personales",issuer:"gruk",expiresIn:120,...opciones});
  const invalidos=[
   firmar({},{expiresIn:-1}),
   firmar({tokenVersion:2}),
   firmar({scope:"empresa"}),
   firmar({},{audience:"otro"}),
   firmar({},{issuer:"otro"}),
   firmar({},{algorithm:"HS384"}),
   firmar({},{},"firma_sintetica_ajena_no_produccion")
  ];
  for(const t of invalidos){
   const respuesta=await get(url,t);assert.equal(respuesta.status,401);
   assert.match(respuesta.headers.get("cache-control"),/no-store/);
   const cuerpo=await respuesta.json();assert.equal(cuerpo.ok,false);
   assert.equal(cuerpo.recibo,undefined);
  }
  console.log("FP_RECIBO_JWT_NEGATIVOS_R416",JSON.stringify({casos:invalidos.length,expiracion:true,tokenVersion:true,scope:true,audience:true,issuer:true,algoritmo:true,firma:true,datos:"sinteticos"}));
  r=await get(url,token(a));assert.equal(r.status,200);assert.equal((await r.json()).recibo.cierreId,cierre.cierreId);assert.match(r.headers.get("cache-control"),/no-store/);
  r=await get(url,token(b));assert.equal(r.status,404);assert.equal((await r.json()).estado,"NO_VERIFICADO");assert.match(r.headers.get("cache-control"),/no-store/);
  r=await get(url+"?usuarioId="+a.toHexString(),token(a));assert.equal(r.status,400);
  r=await get(url.replace("cierre_sintetico001","cierre_ausente001"),token(a));assert.equal(r.status,404);
  assert.deepEqual(escrituras,[]);assert.deepEqual(await snapshot(),antes);
  console.log("FP_RECIBO_SESION_HTTP_JWT_MONGO_R415",JSON.stringify({JWTReal:true,routerReal:true,entitlementReal:true,rolAplicacion:true,propio200:true,ajeno404:true,sinToken401:true,query400:true,sinEscrituras:true,BSONIntacto:true,datos:"sinteticos",habilitaProduccion:false}));

  // Emisión: fuente nueva explícita, sin borrar/reemplazar ninguna fuente previa.
  const coleccion=db.collection("fin_sesiones_conversacionales_personales");
  const idsAntes=(await coleccion.find({},{projection:{_id:1}}).toArray()).map(x=>x._id);
  const emitirUrl="http://127.0.0.1:"+server.address().port+"/conversaciones/sesiones";
  const post=async(owner,body,autenticado=true)=>fetch(emitirUrl,{method:"POST",headers:{"Content-Type":"application/json",...(autenticado?{Authorization:"Bearer "+token(owner)}:{})},body:JSON.stringify(body)});
  let respuesta=await post(a,{solicitudId:"sesion_http_original001"},false);assert.equal(respuesta.status,401);assert.match(respuesta.headers.get("cache-control"),/no-store/);
  for(const body of [{solicitudId:"sesion_http_original001",userId:b.toHexString()},{solicitudId:"sesion_http_original001",sesionId:"cs_cliente"}]){
   respuesta=await post(a,body);assert.equal(respuesta.status,400);
  }
  respuesta=await post(a,{solicitudId:"sesion_http_original001"});assert.equal(respuesta.status,200);assert.match(respuesta.headers.get("cache-control"),/no-store/);
  const emitida=await respuesta.json();assert.equal(emitida.ok,true);assert.equal(emitida.sesion.usuarioId,a.toHexString());assert.match(emitida.sesion.sesionId,/^cs_[0-9a-f-]{36}$/);
  respuesta=await post(a,{solicitudId:"sesion_http_original001"});assert.equal(respuesta.status,200);assert.deepEqual(await respuesta.json(),emitida);
  respuesta=await post(b,{solicitudId:"sesion_http_original001"});assert.equal(respuesta.status,200);
  const ajena=await respuesta.json();assert.equal(ajena.sesion.usuarioId,b.toHexString());assert.notEqual(ajena.sesion.sesionId,emitida.sesion.sesionId);
  const carrera=await Promise.all(Array.from({length:4},async()=>{const r=await post(a,{solicitudId:"sesion_http_carrera001"});assert.equal(r.status,200);return await r.json();}));
  assert.equal(new Set(carrera.map(x=>x.sesion.sesionId)).size,1);
  assert.equal(await coleccion.countDocuments({usuarioId:a,solicitudId:"sesion_http_carrera001"}),1);
  const nuevas=await coleccion.find({_id:{$nin:idsAntes}}).toArray();assert.equal(nuevas.length,3);
  assert.deepEqual(await coleccion.find({_id:{$in:idsAntes}},{raw:true}).sort({_id:1}).toArray(),antes[0]);
  const despues=await snapshot();assert.deepEqual(despues.slice(1),antes.slice(1));
  assert.ok(escrituras.length>=3);assert.ok(escrituras.every(x=>x==="insert"));
  console.log("FP_EMISION_SESION_HTTP_JWT_MONGO_R420",JSON.stringify({JWTReal:true,routerReal:true,sinToken401:true,camposExtra400:true,replayMismaSesion:true,otroDuenoIndependiente:true,carrera4UnDocumento:true,aperturasNuevas:3,originalesBSONIntactos:true,sinUpdateDeleteDDL:true,datos:"sinteticos",habilitaProduccion:false}));

  const idsPreviosCierre=(await coleccion.find({},{projection:{_id:1}}).toArray()).map(x=>x._id);
  const bsonPrevioCierre=await coleccion.find({},{raw:true}).sort({_id:1}).toArray();
  const contextosAntes=await db.collection("fin_contexto_conversacional_personal").find({}).sort({_id:1}).toArray();
  const inicioEscriturasCierre=escrituras.length;
  const cerrar=async(owner,sesionId,solicitudId,confirmacion="CERRAR_SESION")=>fetch(emitirUrl+"/"+sesionId+"/cierres",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token(owner)},body:JSON.stringify({solicitudId,confirmacion})});
  const sid=emitida.sesion.sesionId,claveCierre="cierre_http_original001";
  respuesta=await cerrar(a,sid,claveCierre,"NO");assert.equal(respuesta.status,400);assert.match(respuesta.headers.get("cache-control"),/no-store/);
  respuesta=await cerrar(b,sid,claveCierre);assert.equal(respuesta.status,404);assert.equal((await respuesta.json()).estado,"NO_VERIFICADO");
  respuesta=await cerrar(a,sid,claveCierre);assert.equal(respuesta.status,200);assert.match(respuesta.headers.get("cache-control"),/no-store/);
  const cerrado=await respuesta.json();assert.equal(cerrado.recibo.cerrada,true);assert.equal(cerrado.recibo.sesionId,sid);
  respuesta=await cerrar(a,sid,claveCierre);assert.equal(respuesta.status,200);assert.deepEqual(await respuesta.json(),cerrado);
  respuesta=await cerrar(a,sid,"cierre_http_otro001");assert.equal(respuesta.status,409);
  const reciboUrl=emitirUrl+"/"+sid+"/cierres/recibos/"+claveCierre;
  respuesta=await get(reciboUrl,token(a));assert.equal(respuesta.status,200);assert.deepEqual(await respuesta.json(),cerrado);
  respuesta=await get(reciboUrl,token(b));assert.equal(respuesta.status,404);
  const sidCarrera=carrera[0].sesion.sesionId;
  const cierresConcurrentes=await Promise.all(Array.from({length:4},async()=>{const r=await cerrar(a,sidCarrera,"cierre_http_carrera001");if(r.status===503){assert.equal((await r.json()).estado,"NO_VERIFICADO");return null;}assert.equal(r.status,200);return await r.json();}));
  const confirmados=cierresConcurrentes.filter(Boolean);assert.ok(confirmados.length>=1);
  assert.equal(new Set(confirmados.map(x=>x.recibo.cierreId)).size,1);
  respuesta=await get(emitirUrl+"/"+sidCarrera+"/cierres/recibos/cierre_http_carrera001",token(a));assert.equal(respuesta.status,200);assert.equal((await respuesta.json()).recibo.cierreId,confirmados[0].recibo.cierreId);
  assert.equal(await coleccion.countDocuments({usuarioId:a,cierreDe:sid}),1);
  assert.equal(await coleccion.countDocuments({usuarioId:a,cierreDe:sidCarrera}),1);
  const eventos=await coleccion.find({_id:{$nin:idsPreviosCierre}}).toArray();assert.equal(eventos.length,2);assert.ok(eventos.every(x=>x.tipo==="CIERRE"));
  assert.deepEqual(await coleccion.find({_id:{$in:idsPreviosCierre}},{raw:true}).sort({_id:1}).toArray(),bsonPrevioCierre);
  const contextosDespues=await db.collection("fin_contexto_conversacional_personal").find({}).sort({_id:1}).toArray();
  const sinRevision=xs=>xs.map(({revisionSesiones,...resto})=>resto);
  assert.deepEqual(sinRevision(contextosDespues),sinRevision(contextosAntes));
  assert.equal(contextosDespues.find(x=>x.usuarioId.equals(b)).revisionSesiones,contextosAntes.find(x=>x.usuarioId.equals(b)).revisionSesiones);
  assert.ok(escrituras.slice(inicioEscriturasCierre).every(x=>["insert","update"].includes(x)));
  assert.deepEqual((await snapshot()).slice(2),antes.slice(2));
  console.log("FP_CIERRE_SESION_HTTP_JWT_MONGO_R422",JSON.stringify({JWTReal:true,routerReal:true,confirmacion400:true,ajeno404:true,replayMismoRecibo:true,otraClave409:true,GETPropio200:true,GETAjeno404:true,carrera4UnCierre:true,eventosNuevos:2,originalesBSONIntactos:true,soloRevisionContexto:true,datos:"sinteticos",habilitaProduccion:false}));

  // Corte real del transporte después de commit: no se vuelve a ejecutar POST.
  const idPerdido=ajena.sesion.sesionId,clavePerdida="cierre_http_perdida001";
  const fuentesAntesPerdida=await coleccion.find({},{raw:true}).sort({_id:1}).toArray();
  const idsAntesPerdida=(await coleccion.find({},{projection:{_id:1}}).toArray()).map(x=>x._id);
  await assert.rejects(fetch(emitirUrl+"/"+idPerdido+"/cierres",{
   method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token(b),"X-Ensayo-Respuesta-Perdida":"CIERRE_SINTETICO_LOCAL"},
   body:JSON.stringify({confirmacion:"CERRAR_SESION",solicitudId:clavePerdida})
  }));
  assert.equal(respuestasPerdidas,1);
  assert.equal(await coleccion.countDocuments({usuarioId:b,cierreDe:idPerdido}),1);
  const despuesCommit=await snapshot(),cantidadEscrituras=escrituras.length;
  respuesta=await get(emitirUrl+"/"+idPerdido+"/cierres/recibos/"+clavePerdida,token(b));
  assert.equal(respuesta.status,200);const recuperadoPerdido=await respuesta.json();
  assert.equal(recuperadoPerdido.recibo.cerrada,true);assert.equal(recuperadoPerdido.recibo.sesionId,idPerdido);
  assert.match(respuesta.headers.get("cache-control"),/no-store/);
  assert.equal(escrituras.length,cantidadEscrituras);assert.deepEqual(await snapshot(),despuesCommit);
  assert.deepEqual(await coleccion.find({_id:{$in:idsAntesPerdida}},{raw:true}).sort({_id:1}).toArray(),fuentesAntesPerdida);
  const agregadosPerdida=await coleccion.find({_id:{$nin:idsAntesPerdida}}).toArray();
  assert.equal(agregadosPerdida.length,1);assert.equal(agregadosPerdida[0].tipo,"CIERRE");
  console.log("FP_CIERRE_RESPUESTA_PERDIDA_HTTP_MONGO_R423",JSON.stringify({socketCortadoTrasCommit:true,POSTUnico:true,unEvento:true,recuperacionSoloGET:true,GETSinEscrituras:true,originalesBSONIntactos:true,datos:"sinteticos",habilitaProduccion:false}));

  // Recarga del cliente después del POST anterior: sólo conserva/consulta la referencia real, nunca repite POST.
  const {crear}=require("../../../public/finanzas-personales-cierre-sesion-recuperacion");
  const usuarioArchivo=b.toHexString(),kRaiz="gruk.fp.cierreSesion.v1:"+usuarioArchivo;
  const raizCliente=JSON.stringify({version:1,usuario:usuarioArchivo,sesionId:idPerdido,clave:clavePerdida,enviado:true});
  const local=new Map([[kRaiz,raizCliente]]),cola=new Map(),consultasArchivo=[];
  const identidadArchivo={usuario:usuarioArchivo,token:token(a),revision:1};
  const depsCliente={
   almacenamiento:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},
   sesion:()=>identidadArchivo,
   locks:{request:(k,o,fn)=>{const p=(cola.get(k)||Promise.resolve()).catch(()=>{}).then(fn);cola.set(k,p);return p;}},
   api:async(p,o,c)=>{
    assert.equal(o.method,"GET","El archivo no debe reemitir cierres");
    consultasArchivo.push(p);
    const r=await get("http://127.0.0.1:"+server.address().port+p,c.token);
    assert.match(r.headers.get("cache-control"),/no-store/);
    if(r.status!==200)throw Error("Consulta no verificada: "+r.status);
    return r.json();
   }
  };
  const cliente=crear(depsCliente),clienteOtraPestana=crear(depsCliente),fuentesAntesArchivo=await snapshot(),escriturasAntesArchivo=escrituras.length;
  await assert.rejects(cliente.archivar(idPerdido,clavePerdida,"ARCHIVAR_CIERRE_VERIFICADO"));
  assert.equal(local.size,1);assert.equal(local.get(kRaiz),raizCliente,"Token ajeno no libera referencia");
  identidadArchivo.token=token(b);identidadArchivo.revision++;
  const acusesArchivo=await Promise.all([cliente.archivar(idPerdido,clavePerdida,"ARCHIVAR_CIERRE_VERIFICADO"),clienteOtraPestana.archivar(idPerdido,clavePerdida,"ARCHIVAR_CIERRE_VERIFICADO")]);
  assert.deepEqual(acusesArchivo[0],acusesArchivo[1]);assert.equal(consultasArchivo.length,2);
  assert.equal(cliente.leer(),null);assert.equal(cliente.archivo(clavePerdida).raizOriginal,raizCliente);
  assert.deepEqual(cliente.archivo(clavePerdida).recibo,recuperadoPerdido.recibo);
  const clienteRecargado=crear(depsCliente);
  assert.deepEqual(await clienteRecargado.recuperarArchivo(clavePerdida),recuperadoPerdido.recibo);
  assert.equal(consultasArchivo.length,3);
  const paqueteArchivos=clienteRecargado.extraerArchivos(),destinoArchivos=new Map();
  const clienteDestino=crear({...depsCliente,almacenamiento:{getItem:k=>destinoArchivos.get(k)??null,setItem:(k,v)=>destinoArchivos.set(k,v)}});
  const planArchivos=clienteDestino.planRecuperacionArchivos(paqueteArchivos);
  await clienteDestino.recuperarArchivos(paqueteArchivos,planArchivos,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");
  assert.equal(consultasArchivo.length,3);assert.equal(clienteDestino.archivo(clavePerdida).raizOriginal,raizCliente);
  assert.deepEqual(await clienteDestino.recuperarArchivo(clavePerdida),recuperadoPerdido.recibo);assert.equal(consultasArchivo.length,4);
  console.log("FP_TRANSFERENCIA_ARCHIVOS_HTTP_MONGO_R429",JSON.stringify({controladorReal:true,JWTReal:true,restaurarSinHTTP:true,consultaPosteriorSoloGET:true,POSTAdicional:0,datos:"sinteticos"}));
  const copiaCierres=require("../../../public/finanzas-personales-copia-cierres"),cryptoCopia=require("node:crypto").webcrypto,fraseCopia="Frase sintética de ensayo no productiva";
  const cpOrigen=copiaCierres.crear({cierres:clienteRecargado,sesion:()=>identidadArchivo,crypto:cryptoCopia}),cifrado=await cpOrigen.exportar(fraseCopia),mapCifrado=new Map();
  const cCifrado=crear({...depsCliente,almacenamiento:{getItem:k=>mapCifrado.get(k)??null,setItem:(k,v)=>mapCifrado.set(k,v)}});
  const cpDestino=copiaCierres.crear({cierres:cCifrado,sesion:()=>identidadArchivo,crypto:cryptoCopia}),preparadoCifrado=await cpDestino.abrir(cifrado,fraseCopia);
  await cpDestino.recuperar(preparadoCifrado,"RECUPERAR_ARCHIVOS_SIN_REENVIAR");assert.equal(consultasArchivo.length,4);
  assert.equal(cCifrado.archivo(clavePerdida).raizOriginal,raizCliente);
  assert.deepEqual(await cCifrado.recuperarArchivo(clavePerdida),recuperadoPerdido.recibo);assert.equal(consultasArchivo.length,5);
  console.log("FP_COPIA_CIERRES_CIFRADA_HTTP_MONGO_R430",JSON.stringify({WebCryptoReal:true,JWTReal:true,literalIntacto:true,recuperarSinHTTP:true,consultaPosteriorSoloGET:true,datos:"sinteticos"}));
  identidadArchivo.usuario=a.toHexString();identidadArchivo.token=token(a);identidadArchivo.revision++;
  assert.deepEqual(clienteRecargado.archivos(),[]);await assert.rejects(clienteRecargado.recuperarArchivo(clavePerdida));assert.equal(consultasArchivo.length,5);
  assert.equal(escrituras.length,escriturasAntesArchivo);assert.deepEqual(await snapshot(),fuentesAntesArchivo);
  console.log("FP_ARCHIVO_CIERRE_HTTP_JWT_MONGO_R428",JSON.stringify({controladorReal:true,JWTReal:true,routerReal:true,rolAplicacion:true,copiaLiteral:true,tokenAjenoNoArchiva:true,archivadoresConcurrentes:2,unGETPropioParaArchivar:true,recargaConsultaGET:true,aislamientoLocal:true,POSTAdicional:0,escriturasMongo:0,originalesBSONIntactos:true,datos:"sinteticos",habilitaProduccion:false}));
 }finally{
  if(server)await new Promise(r=>server.close(r));
  await mongoose.disconnect();
  if(previo===undefined)delete process.env.PERSONAL_JWT_SECRET;else process.env.PERSONAL_JWT_SECRET=previo;
 }
}
module.exports={ensayar};
