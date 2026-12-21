"use strict";
const fs=require("node:fs/promises"),{constants:C}=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const B=require("./respaldoFinancieroPersonal.service");
const MAX=32*1024*1024,hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const falla=()=>Object.assign(Error("Archivo de respaldo no verificado; conservar originales y revisar el destino"),{code:"ARCHIVO_RESPALDO_NO_VERIFICADO"});
function privado(s,tipo){return s[tipo]()&&s.uid===process.getuid()&&(s.mode&0o7777)===(tipo==="isFile"?0o600:0o700)&&(tipo!=="isFile"||s.nlink===1);}
function copiarClave(clave){if(!Buffer.isBuffer(clave)||clave.length!==32)throw falla();return Buffer.from(clave);}
async function validarCarpetaAbierta(directorio,dir){
 const abierta=await dir.stat(),actual=await fs.lstat(directorio);
 if(await fs.realpath(directorio)!==directorio||!privado(abierta,"isDirectory")||!privado(actual,"isDirectory")||actual.ino!==abierta.ino||actual.dev!==abierta.dev)throw falla();
}
function autenticar(archivo,clave){
 const e=JSON.parse(archivo.toString());
 if(!e||Object.keys(e).sort().join(",")!=="algoritmo,cifrado,etiqueta,iv,version"||!Buffer.from(JSON.stringify(e)).equals(archivo)||["iv","cifrado","etiqueta"].some(k=>typeof e[k]!=="string"||!e[k]||Buffer.from(e[k],"base64").toString("base64")!==e[k]))throw falla();
 return B.descifrar(archivo,clave);
}
async function carpeta(directorio){
 if(typeof process.getuid!=="function"||!Number.isInteger(C.O_NOFOLLOW)||!Number.isInteger(C.O_DIRECTORY)||!Number.isInteger(C.O_NONBLOCK)||typeof directorio!=="string"||!path.isAbsolute(directorio)||path.resolve(directorio)!==directorio||await fs.realpath(directorio)!==directorio)throw falla();
 const st=await fs.lstat(directorio);if(!privado(st,"isDirectory"))throw falla();
 const fd=await fs.open(directorio,C.O_RDONLY|C.O_DIRECTORY|C.O_NOFOLLOW);
 try{const actual=await fd.stat();if(!privado(actual,"isDirectory")||actual.ino!==st.ino||actual.dev!==st.dev)throw falla();return fd;}catch(e){await fd.close();throw e;}
}
const estable=(a,b)=>privado(b,"isFile")&&["dev","ino","size","mtimeMs","ctimeMs"].every(k=>a[k]===b[k]);
async function leer(directorio,id,clave,sincronizar=false,comprobar=()=>{}){
 comprobar();
 // NONBLOCK evita esperar al abrir una tubería antes de poder rechazar su tipo.
 const fd=await fs.open(path.join(directorio,id+".gruk-backup"),C.O_RDONLY|C.O_NOFOLLOW|C.O_NONBLOCK);
 try{
  const st=await fd.stat();comprobar();if(!privado(st,"isFile")||!Number.isSafeInteger(st.size)||st.size<1||st.size>MAX)throw falla();
  // Tamaño fijo validado; nunca readFile sobre un objeto que pueda crecer.
  const archivo=Buffer.alloc(st.size);let pos=0;
  while(pos<archivo.length){comprobar();const {bytesRead}=await fd.read(archivo,pos,Math.min(1024*1024,archivo.length-pos),pos);comprobar();if(!Number.isSafeInteger(bytesRead)||bytesRead<1||bytesRead>Math.min(1024*1024,archivo.length-pos))throw falla();pos+=bytesRead;}
  const extra=Buffer.alloc(1);if((await fd.read(extra,0,1,pos)).bytesRead!==0||!estable(st,await fd.stat())||hash(archivo)!==id)throw falla();
  comprobar();const p=autenticar(archivo,clave);comprobar();
  // Sincronizar el mismo descriptor leído, no reabrir un nombre sustituible.
  if(sincronizar){comprobar();await fd.sync();comprobar();if(!estable(st,await fd.stat()))throw falla();}
  // El descriptor leído y el nombre deben seguir identificando el mismo archivo.
  if(!estable(st,await fd.stat())||!estable(st,await fs.lstat(path.join(directorio,id+".gruk-backup"))))throw falla();
  comprobar();return{archivo,p};
 }finally{await fd.close();comprobar();}
}

const recibo=(id,archivo,p,repetido)=>({version:1,sha256:id,bytes:archivo.length,versionRespaldo:p.version,colecciones:p.colecciones.length,documentos:p.colecciones.reduce((n,c)=>n+c.documentos.length,0),retenerHasta:p.retenerHasta,repetido,verificado:true,sincronizadoLocal:true,certificaCustodiaIndependiente:false,certificaRetencionInmutable:false,certificaRpoProduccion:false});
async function archivarRespaldo({directorio,archivo,clave,signal,presupuestoMs,limiteMonotonicoMs}={}){
 let dir,fd,llave,control;const comprobar=()=>control?.comprobar();try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  // Copia defensiva: un llamador no puede cambiar el búfer mientras se escribe.
  if(!Buffer.isBuffer(archivo)||!archivo.length||archivo.length>MAX)throw falla();
  llave=copiarClave(clave);archivo=Buffer.from(archivo);const p=autenticar(archivo,llave),id=hash(archivo);comprobar();dir=await carpeta(directorio);comprobar();
  let repetido=false;
  try{fd=await fs.open(path.join(directorio,id+".gruk-backup"),C.O_WRONLY|C.O_CREAT|C.O_EXCL|C.O_NOFOLLOW,0o600);}
  catch(e){if(e.code!=="EEXIST")throw e;repetido=true;}
  // Una escritura ya iniciada se espera y sincroniza antes de atender el aborto.
  if(!repetido){comprobar();await fd.writeFile(archivo);await fd.sync();await fd.close();fd=null;comprobar();}
  const verificado=await leer(directorio,id,llave,true,comprobar);
  if(!verificado.archivo.equals(archivo))throw falla();
  await validarCarpetaAbierta(directorio,dir);comprobar();
  await dir.sync();comprobar();await validarCarpetaAbierta(directorio,dir);comprobar();return recibo(id,archivo,p,repetido);
 }catch{throw falla();}finally{let falloCierre=false;if(llave)llave.fill(0);if(fd)try{await fd.close();}catch{falloCierre=true;}if(dir)try{await dir.close();}catch{falloCierre=true;}try{comprobar();}catch{falloCierre=true;}finally{control?.liberar();}if(falloCierre)throw falla();}
}
async function verificarArchivo({directorio,sha256,clave,signal,presupuestoMs,limiteMonotonicoMs}={}){
 let dir,llave,control;const comprobar=()=>control?.comprobar();try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  if(typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256))throw falla();llave=copiarClave(clave);dir=await carpeta(directorio);comprobar();const r=await leer(directorio,sha256,llave,false,comprobar);comprobar();await validarCarpetaAbierta(directorio,dir);comprobar();return{version:1,sha256,bytes:r.archivo.length,versionRespaldo:r.p.version,colecciones:r.p.colecciones.length,retenerHasta:r.p.retenerHasta,verificado:true,certificaRetencionInmutable:false,certificaCustodiaIndependiente:false};
 }catch{throw falla();}finally{try{if(llave)llave.fill(0);if(dir)await dir.close();comprobar();}catch{throw falla();}finally{control?.liberar();}}
}
async function verificarEnsayoArchivado({directorio,sha256,clave,uri,auth,signal,presupuestoMs,limiteMonotonicoMs}={}){
 let dir,llave,control;const comprobar=()=>control?.comprobar();try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  if(typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256))throw falla();
  // Validar destino antes de leer el archivo, nunca aceptar producción.
  B.validarDestino(uri);llave=copiarClave(clave);dir=await carpeta(directorio);comprobar();const r=await leer(directorio,sha256,llave);comprobar();
  await validarCarpetaAbierta(directorio,dir);comprobar();
  const resultado=await B.verificarEnsayoRestaurado({uri,auth,archivo:r.archivo,clave:llave,...(control?{signal,presupuestoMs:control.presupuestoMs,limiteMonotonicoMs:control.limiteMonotonicoMs}:{})});comprobar();
  await validarCarpetaAbierta(directorio,dir);comprobar();return resultado;
 }catch{throw falla();}finally{try{if(llave)llave.fill(0);if(dir)await dir.close();comprobar();}catch{throw falla();}finally{control?.liberar();}}
}
async function cotejarInterno({directorio,sha256,clave,uri,auth,signal,presupuestoMs,limiteMonotonicoMs}={},informe=false){
 let dir,llave,cliente,credencial,control;const comprobar=()=>control?.comprobar();try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  const limites=control?{signal,presupuestoMs:control.presupuestoMs,limiteMonotonicoMs:control.limiteMonotonicoMs}:{};
  if(typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256)||!auth||typeof auth.username!=="string"||typeof auth.password!=="string")throw falla();
  const base=B.validarDestino(uri),{MongoClient,BSON}=require("mongoose").mongo,S=require("./preflightIndiceLegadoActivoPersonal.service");
  credencial={username:auth.username,password:auth.password};llave=copiarClave(clave);dir=await carpeta(directorio);comprobar();const r=await leer(directorio,sha256,llave),fuente=r.p.colecciones.find(c=>c.nombre===S.COLECCION);comprobar();
  if(!fuente)throw falla();
  const pares=new Map();let documentos=0,gruposDuplicados=0,documentosExcedentes=0;
  for(const raw of fuente.documentos){comprobar();const x=BSON.deserialize(Buffer.from(raw,"base64"));if(!(x.legacyId instanceof BSON.ObjectId))continue;if(!(x.usuarioId instanceof BSON.ObjectId))throw falla();documentos++;const par=x.usuarioId.toHexString()+":"+x.legacyId.toHexString(),n=pares.get(par)||0;pares.set(par,n+1);if(n){documentosExcedentes++;if(n===1)gruposDuplicados++;}}
  const estadoIndiceEsperado=S.clasificar(fuente.indices),esperado={documentos,gruposDuplicados,documentosExcedentes},total=r.p.colecciones.reduce((n,c)=>n+c.documentos.length,0);
  const verificar=async()=>{comprobar();const v=await B.verificarEnsayoRestaurado({uri,auth:credencial,archivo:r.archivo,clave:llave,...limites});comprobar();if(v?.version!=="FP_VERIFICACION_ENSAYO_RESTAURADO_V1"||v.estado!=="COINCIDE_CON_ARCHIVO_EN_CUARENTENA"||v.archivoHash!==sha256||v.versionRespaldo!==r.p.version||v.colecciones!==r.p.colecciones.length||v.documentos!==total||v.privilegiosLecturaVerificados!==true||v.habilitaProduccion!==false||["certificaIntegridadFinanciera","certificaEstadoOperativo","certificaCustodiaIndependiente","certificaRpoProduccion"].some(k=>v[k]!==false))throw falla();return v;};
  await validarCarpetaAbierta(directorio,dir);comprobar();const antes=await verificar();
  cliente=new MongoClient(uri,{auth:credencial,authSource:base,directConnection:true,serverSelectionTimeoutMS:5000});comprobar();await cliente.connect();comprobar();const diagnostico=await S.inspeccionar({cliente,base,...limites});comprobar();
  if(diagnostico?.version!=="FP_PREFLIGHT_INDICE_LEGADO_ACTIVO_V1"||diagnostico.coleccion!==S.COLECCION||diagnostico.indiceEsperado!==S.NOMBRE||!["AUSENTE","MULTIPLES","NOMBRE_DISTINTO","DIVERGENTE","NO_ADMITIDO","COINCIDE"].includes(diagnostico.estadoIndice)||diagnostico.estadoIndice!==estadoIndiceEsperado||typeof diagnostico.requiereRevision!=="boolean"||diagnostico.habilitaDDL!==false||diagnostico.habilitaProduccion!==false||diagnostico.certificaMigracion!==false||diagnostico.certificaCustodiaIndependiente!==false||Object.keys(esperado).some(k=>diagnostico[k]!==esperado[k])||diagnostico.requiereRevision!==(diagnostico.estadoIndice!=="COINCIDE"||gruposDuplicados>0))throw falla();
  const despues=await verificar();const fin=await leer(directorio,sha256,llave);comprobar();if(!fin.archivo.equals(r.archivo))throw falla();await validarCarpetaAbierta(directorio,dir);comprobar();
  const cotejo={version:"FP_COTEJO_INDICE_ENSAYO_ARCHIVADO_V1",estado:"COPIA_COTEJADA_SIN_PROMOCION",sha256,versionRespaldo:r.p.version,colecciones:r.p.colecciones.length,documentosArchivo:total,copiaCoincideConArchivo:true,conteosIndiceCoincidenConArchivo:true,estadoIndice:diagnostico.estadoIndice,...esperado,requiereRevision:diagnostico.requiereRevision,habilitaDDL:false,habilitaProduccion:false,certificaMigracion:false,certificaIntegridadFinanciera:false,certificaEstadoOperativo:false,certificaCustodiaIndependiente:false,certificaRpoProduccion:false};
  return informe?require("./informeConservacionEnsayoPersonal.service").construir({paquete:r.p,archivoBytes:r.archivo.length,cotejo,antes,despues}):cotejo;
 }catch{throw falla();}finally{let cierreFallido=false;if(cliente)try{await cliente.close();}catch{cierreFallido=true;}if(credencial){credencial.username="";credencial.password="";}if(llave)llave.fill(0);if(dir)try{await dir.close();}catch{cierreFallido=true;}try{comprobar();}catch{cierreFallido=true;}finally{control?.liberar();}if(cierreFallido)throw falla();}
}
async function cotejarIndiceEnsayoArchivado(opciones){return cotejarInterno(opciones);}
async function informarConservacionEnsayoArchivado(opciones){return cotejarInterno(opciones,true);}
async function ensayarRecuperacionArchivada({directorio,sha256,clave,uri,lector,restaurador,confirmarDestinoNuevo,signal,presupuestoMs=60000,limiteMonotonicoMs}={}){
 const error=()=>Object.assign(Error("Ensayo de recuperación no confirmado; conservar archivo y destino sin sobrescribir"),{code:"ENSAYO_RECUPERACION_ARCHIVO_RECHAZADO"});
 const copiarAuth=x=>{if(!x||Object.keys(x).sort().join(",")!=="password,username"||typeof x.username!=="string"||!x.username.trim()||x.username.length>100||/[\x00-\x1f\x7f]/.test(x.username)||typeof x.password!=="string"||x.password.length<16||x.password.length>512||/[\x00-\x1f\x7f]/.test(x.password))throw error();return{username:x.username,password:x.password};};
 const {performance}=require("node:perf_hooks"),inicio=performance.now(),entero=n=>Number.isSafeInteger(n)&&n>=0;
 let dir,llave,authLectura,authRestauracion,cliente,control;
 try{
  if(confirmarDestinoNuevo!==true||typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256))throw error();
  control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});control.comprobar();
  const base=B.validarDestino(uri);authLectura=copiarAuth(lector);authRestauracion=copiarAuth(restaurador);
  if(authLectura.username===authRestauracion.username||authLectura.password===authRestauracion.password)throw error();
  llave=copiarClave(clave);dir=await carpeta(directorio);control.comprobar();const r=await leer(directorio,sha256,llave,false,()=>control.comprobar());control.comprobar();
  if(!r.p.colecciones.some(c=>c.nombre===require("./preflightIndiceLegadoActivoPersonal.service").COLECCION))throw error();
  await validarCarpetaAbierta(directorio,dir);control.comprobar();
  const {MongoClient}=require("mongoose").mongo,Politica=require("./politicaRecuperacionPersonal.service");
  // Comprobar el lector y su cierre ANTES de permitir cualquier escritura.
  cliente=new MongoClient(uri,{auth:authLectura,authSource:base,directConnection:true,serverSelectionTimeoutMS:5000});control.comprobar();await cliente.connect();control.comprobar();
  const estado=await cliente.db(base).command({connectionStatus:1,showPrivileges:true});control.comprobar();
  require("../security/lectorRespaldoPersonal.service").validarLectura(estado,base,["__gruk_restore_guard",...r.p.colecciones.map(c=>Politica.nombreDestino(r.p.version,c.nombre))]);
  await cliente.close();cliente=undefined;control.comprobar();
  const t=performance.now(),restaurado=await B.restaurarEnEnsayo({uri,auth:authRestauracion,archivo:r.archivo,clave:llave,signal,presupuestoMs,limiteMonotonicoMs:control.limiteMonotonicoMs}),restauracionYCierreObservadosMs=Math.ceil(performance.now()-t),total=r.p.colecciones.reduce((n,c)=>n+c.documentos.length,0);control.comprobar();
  if(restaurado?.verificado!==true||restaurado.colecciones!==r.p.colecciones.length||restaurado.documentos!==total||![restaurado.restauracionMs,restaurado.edadRespaldoMs,restauracionYCierreObservadosMs].every(entero)||restaurado.restauracionMs>restauracionYCierreObservadosMs||restaurado.habilitaProduccion===true||restaurado.certificaRpoProduccion!==false||restaurado.certificaCustodiaIndependiente!==false)throw error();
  const informe=await informarConservacionEnsayoArchivado({directorio,sha256,clave:llave,uri,auth:authLectura,signal,presupuestoMs,limiteMonotonicoMs:control.limiteMonotonicoMs});control.comprobar();
  const fin=await leer(directorio,sha256,llave,false,()=>control.comprobar());control.comprobar();if(!fin.archivo.equals(r.archivo))throw error();await validarCarpetaAbierta(directorio,dir);control.comprobar();
  const hastaCotejoMs=Math.ceil(performance.now()-inicio);if(!entero(hastaCotejoMs)||hastaCotejoMs<restauracionYCierreObservadosMs)throw error();
  return{version:"FP_ENSAYO_RECUPERACION_ARCHIVADA_V1",estado:"RECUPERADO_EN_ENSAYO_SIN_PROMOCION",sha256,informe,
   metricasEnsayo:{presupuestoCooperativoMs:presupuestoMs,restauracionReportadaMs:restaurado.restauracionMs,restauracionYCierreObservadosMs,hastaCotejoMs,rpoProduccionMs:null,rtoProduccionMs:null},
   requiereRevision:true,credencialesDistintas:true,autorizaBorrado:false,habilitaDDL:false,habilitaProduccion:false,certificaMigracion:false,certificaIntegridadFinanciera:false,certificaEstadoOperativo:false,certificaCustodiaIndependiente:false,certificaRpoProduccion:false,certificaRtoProduccion:false};
 }catch{throw error();}finally{let cierreFallido=false;if(cliente)try{await cliente.close();}catch{cierreFallido=true;}if(llave)llave.fill(0);for(const a of [authLectura,authRestauracion])if(a){a.username="";a.password="";}if(dir)try{await dir.close();}catch{cierreFallido=true;}try{control?.comprobar();}catch{cierreFallido=true;}finally{control?.liberar();}if(cierreFallido)throw error();}
}
async function capturarYArchivar({directorio,signal,presupuestoMs,limiteMonotonicoMs,...opciones}={}){
 let control,llave;const conControl=signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined,comprobar=()=>control?.comprobar();
 try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  llave=copiarClave(opciones.clave);
  const limites=control?{signal,presupuestoMs:control.presupuestoMs,limiteMonotonicoMs:control.limiteMonotonicoMs}:{};
  const r=await B.crearRespaldo({...opciones,clave:llave,...limites});comprobar();const archivo=await archivarRespaldo({directorio,archivo:r.archivo,clave:llave,...limites});comprobar();return{...archivo,capturaMs:r.resumen.capturaMs};
 }catch(e){if(conControl)throw falla();throw e;}finally{if(llave)llave.fill(0);try{comprobar();}catch{throw falla();}finally{control?.liberar();}}
}
async function inventariarArchivos({directorio,clave,ahora=new Date(),signal,presupuestoMs,limiteMonotonicoMs}={}){
 let dir,llave,control;const comprobar=()=>control?.comprobar();try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  if(!Buffer.isBuffer(clave)||clave.length!==32||!(ahora instanceof Date)||!Number.isFinite(ahora.getTime()))throw falla();
  llave=copiarClave(clave);const instante=ahora.getTime();dir=await carpeta(directorio);comprobar();const antes=await dir.stat(),ids=[];comprobar();let entradas=0,noReconocidos=0;
  // Enumeración acotada, sin cargar un directorio arbitrariamente grande.
  const lista=await fs.opendir(directorio);
  for await(const entrada of lista){comprobar();if(++entradas>100)throw falla();if(/^[a-f0-9]{64}\.gruk-backup$/.test(entrada.name))ids.push(entrada.name.slice(0,64));else noReconocidos++;}
  comprobar();const archivos=[];for(const sha256 of ids.sort()){comprobar();
   try{const {archivo,p}=await leer(directorio,sha256,llave,false,comprobar);comprobar();archivos.push({sha256,verificado:true,bytes:archivo.length,versionRespaldo:p.version,retenerHasta:p.retenerHasta,retencionDeclarada:Date.parse(p.retenerHasta)>instante?"VIGENTE":"VENCIDA"});}
   catch{comprobar();archivos.push({sha256,verificado:false,codigo:"ARCHIVO_RESPALDO_NO_VERIFICADO"});}
  }
  comprobar();const abierta=await dir.stat(),actual=await fs.lstat(directorio);comprobar();
  if(await fs.realpath(directorio)!==directorio||[abierta,actual].some(s=>!privado(s,"isDirectory")||["dev","ino","mtimeMs","ctimeMs"].some(k=>s[k]!==antes[k])))throw falla();
  comprobar();const todosArchivosVerificados=archivos.length>0&&noReconocidos===0&&archivos.every(a=>a.verificado);
  return{version:1,estado:todosArchivosVerificados?"INVENTARIO_VERIFICADO":"REQUIERE_REVISION",evaluadoEn:new Date(instante).toISOString(),entradas,noReconocidos,archivos,todosArchivosVerificados,autorizaBorrado:false,certificaCustodiaIndependiente:false,certificaRetencionInmutable:false,certificaRpoProduccion:false,certificaCoberturaCompletaBase:false};
 }catch{throw falla();}finally{try{if(llave)llave.fill(0);if(dir)await dir.close();comprobar();}catch{throw falla();}finally{control?.liberar();}}
}
module.exports={archivarRespaldo,verificarArchivo,verificarEnsayoArchivado,capturarYArchivar,inventariarArchivos,cotejarIndiceEnsayoArchivado,informarConservacionEnsayoArchivado,ensayarRecuperacionArchivada};
