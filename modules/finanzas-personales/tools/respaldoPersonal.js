"use strict";
const fs=require("node:fs"),path=require("node:path");
const A=require("../services/archivoRespaldoPersonal.service");
const error=()=>Object.assign(Error("Respaldo personal no completado; revisar configuración y conservar originales"),{code:"RESPALDO_OPERATIVO_RECHAZADO"});
const lector=require("../security/lectorRespaldoPersonal.service");
function validarLectura(...args){try{return lector.validarLectura(...args);}catch{throw error();}}
function presupuestoDiagnostico(env){const valor=env.PERSONAL_BACKUP_DIAGNOSTICO_PRESUPUESTO_MS;if(valor!==undefined&&(typeof valor!=="string"||!/^[1-9][0-9]{0,4}$/.test(valor)||Number(valor)>60000))throw error();return valor===undefined?60000:Number(valor);}
function configuracion(args,env){
 if(args.length===1&&args[0]==="preflight-indice-legado"){const uri=env.PERSONAL_BACKUP_ENSAYO_URI,base=require("../services/respaldoFinancieroPersonal.service").validarDestino(uri,env.NODE_ENV);return{modo:"preflight-indice-legado",uri,base,presupuestoMs:presupuestoDiagnostico(env)};}
 const inventario=args.length===1&&args[0]==="inventariar";
 const recuperacion=args.length===3&&args[0]==="ensayar-recuperacion"&&/^[a-f0-9]{64}$/.test(args[1])&&args[2]==="--confirmar-destino-nuevo";
 const informe=args.length===2&&args[0]==="informar-conservacion-ensayo"&&/^[a-f0-9]{64}$/.test(args[1]);
 const cotejo=args.length===2&&args[0]==="cotejar-indice-ensayo"&&/^[a-f0-9]{64}$/.test(args[1]);
 const ensayo=args.length===2&&args[0]==="reverificar-ensayo"&&/^[a-f0-9]{64}$/.test(args[1]);
 const verificar=args.length===2&&args[0]==="verificar"&&/^[a-f0-9]{64}$/.test(args[1]);
 const capturar=args.length===2&&args[0]==="capturar"&&args[1]==="--confirmar-captura";
 if(!verificar&&!capturar&&!ensayo&&!cotejo&&!informe&&!recuperacion&&!inventario||typeof env.PERSONAL_BACKUP_DIR!=="string"||!path.isAbsolute(env.PERSONAL_BACKUP_DIR))throw error();
 const presupuestoLectura=()=>{const valor=env.PERSONAL_BACKUP_LECTURA_PRESUPUESTO_MS;if(valor!==undefined&&(typeof valor!=="string"||!/^[1-9][0-9]{0,4}$/.test(valor)||Number(valor)>60000))throw error();return valor===undefined?60000:Number(valor);};
 if(inventario)return{modo:"inventariar",directorio:env.PERSONAL_BACKUP_DIR,presupuestoMs:presupuestoLectura()};
 if(ensayo||cotejo||informe||recuperacion){const uri=env.PERSONAL_BACKUP_ENSAYO_URI;require("../services/respaldoFinancieroPersonal.service").validarDestino(uri,env.NODE_ENV);const valor=env.PERSONAL_BACKUP_ENSAYO_PRESUPUESTO_MS;if(recuperacion&&valor!==undefined&&(typeof valor!=="string"||!/^[1-9][0-9]{0,4}$/.test(valor)||Number(valor)>60000))throw error();return{...(recuperacion?{presupuestoMs:valor===undefined?60000:Number(valor)}:{presupuestoMs:presupuestoDiagnostico(env)}),modo:recuperacion?"ensayar-recuperacion":informe?"informar-conservacion-ensayo":cotejo?"cotejar-indice-ensayo":"reverificar-ensayo",sha256:args[1],directorio:env.PERSONAL_BACKUP_DIR,uri};}
 if(verificar)return{modo:"verificar",sha256:args[1],directorio:env.PERSONAL_BACKUP_DIR,presupuestoMs:presupuestoLectura()};
 const base=env.PERSONAL_BACKUP_DB,uri=env.PERSONAL_BACKUP_MONGO_URI,retenerHasta=env.PERSONAL_BACKUP_RETENER_HASTA;
 if(typeof base!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(base)||["admin","local","config"].includes(base)||typeof uri!=="string"||!uri||uri===env.PERSONAL_MONGO_URI||uri===env.PERSONAL_MONGO_PROVISION_URI||typeof retenerHasta!=="string"||!Number.isFinite(Date.parse(retenerHasta))||new Date(retenerHasta).toISOString()!==retenerHasta||Date.parse(retenerHasta)<=Date.now())throw error();
 const u=new URL(uri);
 if(u.hash||[...u.searchParams.keys()].some(k=>["tlsinsecure","tlsallowinvalidcertificates","tlsallowinvalidhostnames"].includes(k.toLowerCase()))||[...u.searchParams].some(([k,v])=>["tls","ssl"].includes(k.toLowerCase())&&v!=="true")||!((u.protocol==="mongodb+srv:"&&!u.port)||(u.protocol==="mongodb:"&&u.hostname==="127.0.0.1"&&u.port==="27018")))throw error();
 if(u.pathname!=="/"+base)throw error();
 const valor=env.PERSONAL_BACKUP_CAPTURA_PRESUPUESTO_MS;
 if(valor!==undefined&&(typeof valor!=="string"||!/^[1-9][0-9]{0,4}$/.test(valor)||Number(valor)>60000))throw error();
 return{modo:"capturar",directorio:env.PERSONAL_BACKUP_DIR,base,uri,retenerHasta,presupuestoMs:valor===undefined?60000:Number(valor)};
}
function leerClave(){
 const privado=s=>s.isFile()&&s.uid===process.getuid()&&s.size===32&&s.nlink===1&&(s.mode&0o7777)===0o600;
 const st=fs.fstatSync(3);if(typeof process.getuid!=="function"||!privado(st)||![st.dev,st.ino].every(n=>Number.isSafeInteger(n)&&n>=0)||![st.mtimeMs,st.ctimeMs].every(Number.isFinite))throw error();
 const antes=Object.fromEntries(["dev","ino","size","mtimeMs","ctimeMs"].map(k=>[k,st[k]])),clave=Buffer.alloc(32),extra=Buffer.alloc(1);
 try{
  let n=0;while(n<32){const leidos=fs.readSync(3,clave,n,32-n,n);if(!Number.isSafeInteger(leidos)||leidos<1||leidos>32-n)throw error();n+=leidos;}
  // Mismo descriptor, EOF exacto y metadatos estables; no reparar ni reabrir la llave.
  const eof=fs.readSync(3,extra,0,1,32),fin=fs.fstatSync(3);
  if(eof!==0||!privado(fin)||Object.keys(antes).some(k=>antes[k]!==fin[k]))throw error();
  return clave;
 }catch{clave.fill(0);throw error();}finally{extra.fill(0);}
}
function leerCredencial(fd=4){
 const st=fs.fstatSync(fd);if(typeof process.getuid!=="function"||!st.isFile()||st.uid!==process.getuid()||!Number.isSafeInteger(st.size)||st.size<1||st.size>4096||st.nlink!==1||(st.mode&0o7777)!==0o600)throw error();
 const raw=Buffer.alloc(st.size);try{let pos=0;while(pos<raw.length){const n=fs.readSync(fd,raw,pos,raw.length-pos,pos);if(!Number.isSafeInteger(n)||n<1||n>raw.length-pos)throw error();pos+=n;}
  const extra=Buffer.alloc(1),fin=fs.fstatSync(fd);if(fs.readSync(fd,extra,0,1,pos)!==0||["dev","ino","size","mtimeMs","ctimeMs"].some(k=>st[k]!==fin[k])||!fin.isFile()||fin.uid!==st.uid||fin.nlink!==1||(fin.mode&0o7777)!==0o600)throw error();
  const x=JSON.parse(raw.toString("utf8"));if(!x||Object.keys(x).sort().join(",")!=="password,username"||typeof x.username!=="string"||!x.username.trim()||x.username.length>100||/[\x00-\x1f\x7f]/.test(x.username)||typeof x.password!=="string"||x.password.length<16||x.password.length>512||/[\x00-\x1f\x7f]/.test(x.password))throw error();return x;
 }finally{raw.fill(0);}
}
async function main(args=process.argv.slice(2),env=process.env,{signal}={}){
 const preflight=Array.isArray(args)&&args[0]==="preflight-indice-legado";
 let clave,cliente,controlOperacion,restauradorAbierto=Array.isArray(args)&&args[0]==="ensayar-recuperacion",descriptorCerrado=preflight,credencialAbierta=preflight||Array.isArray(args)&&["reverificar-ensayo","cotejar-indice-ensayo","informar-conservacion-ensayo","ensayar-recuperacion"].includes(args[0]);const comprobar=()=>controlOperacion?.comprobar();try{
  const c=configuracion(args,env);
  if(["ensayar-recuperacion","capturar","verificar","inventariar","preflight-indice-legado","reverificar-ensayo","cotejar-indice-ensayo","informar-conservacion-ensayo"].includes(c.modo)){controlOperacion=require("../services/controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs:c.presupuestoMs});comprobar();}
  if(c.modo==="preflight-indice-legado"){const auth=leerCredencial();try{fs.closeSync(4);credencialAbierta=false;comprobar();const {MongoClient}=require("mongoose").mongo;cliente=new MongoClient(c.uri,{auth,authSource:c.base,directConnection:true,serverSelectionTimeoutMS:5000});await cliente.connect();comprobar();const r=await require("../services/preflightIndiceLegadoActivoPersonal.service").inspeccionar({cliente,base:c.base,signal,presupuestoMs:c.presupuestoMs,limiteMonotonicoMs:controlOperacion.limiteMonotonicoMs});comprobar();return r;}finally{auth.username="";auth.password="";}}
  clave=leerClave();fs.closeSync(3);descriptorCerrado=true;comprobar();
  if(c.modo==="ensayar-recuperacion"){const lector=leerCredencial();let restaurador;try{fs.closeSync(4);credencialAbierta=false;comprobar();restaurador=leerCredencial(5);fs.closeSync(5);restauradorAbierto=false;comprobar();return await A.ensayarRecuperacionArchivada({directorio:c.directorio,sha256:c.sha256,clave,uri:c.uri,lector,restaurador,confirmarDestinoNuevo:true,signal,presupuestoMs:c.presupuestoMs,limiteMonotonicoMs:controlOperacion.limiteMonotonicoMs});}finally{lector.username="";lector.password="";if(restaurador){restaurador.username="";restaurador.password="";}}}
  if(c.modo==="reverificar-ensayo"||c.modo==="cotejar-indice-ensayo"||c.modo==="informar-conservacion-ensayo"){credencialAbierta=true;const auth=leerCredencial();try{fs.closeSync(4);credencialAbierta=false;comprobar();const metodo=c.modo==="informar-conservacion-ensayo"?A.informarConservacionEnsayoArchivado:c.modo==="cotejar-indice-ensayo"?A.cotejarIndiceEnsayoArchivado:A.verificarEnsayoArchivado;return await metodo({directorio:c.directorio,sha256:c.sha256,clave,uri:c.uri,auth,signal,presupuestoMs:c.presupuestoMs,limiteMonotonicoMs:controlOperacion.limiteMonotonicoMs});}finally{auth.username="";auth.password="";}}
  if(c.modo==="inventariar")return await A.inventariarArchivos({directorio:c.directorio,clave,signal,presupuestoMs:c.presupuestoMs,limiteMonotonicoMs:controlOperacion.limiteMonotonicoMs});
  if(c.modo==="verificar")return await A.verificarArchivo({directorio:c.directorio,sha256:c.sha256,clave,signal,presupuestoMs:c.presupuestoMs,limiteMonotonicoMs:controlOperacion.limiteMonotonicoMs});
  const {MongoClient}=require("mongoose").mongo,{COLECCIONES}=require("../services/respaldoFinancieroPersonal.service");
  comprobar();cliente=new MongoClient(c.uri,{appName:"gruk-personal-backup",serverSelectionTimeoutMS:5000});await cliente.connect();comprobar();
  const db=cliente.db(c.base),estado=await db.command({connectionStatus:1,showPrivileges:true});comprobar();validarLectura(estado,c.base,COLECCIONES);comprobar();
  const r=await A.capturarYArchivar({directorio:c.directorio,cliente,base:c.base,clave,retenerHasta:c.retenerHasta,signal,presupuestoMs:c.presupuestoMs,limiteMonotonicoMs:controlOperacion.limiteMonotonicoMs});comprobar();return r;
 }catch{throw error();}finally{let falloCierre=false;if(restauradorAbierto)try{fs.closeSync(5);}catch{}if(credencialAbierta)try{fs.closeSync(4);}catch{}if(clave)clave.fill(0);if(!descriptorCerrado)try{fs.closeSync(3);}catch{}if(cliente)try{await cliente.close();}catch{falloCierre=true;}try{comprobar();}catch{falloCierre=true;}finally{controlOperacion?.liberar();}if(falloCierre)throw error();}
}
async function ejecutarCLI(args=process.argv.slice(2),env=process.env){
 const control=Array.isArray(args)&&["ensayar-recuperacion","capturar","verificar","inventariar","preflight-indice-legado","reverificar-ensayo","cotejar-indice-ensayo","informar-conservacion-ensayo"].includes(args[0])?new AbortController():undefined,cancelar=()=>control?.abort();
 if(control){process.on("SIGINT",cancelar);process.on("SIGTERM",cancelar);}
 try{const r=await main(args,env,{signal:control?.signal});process.stdout.write(JSON.stringify(r)+"\n");if(r.estado==="REQUIERE_REVISION"||["preflight-indice-legado","cotejar-indice-ensayo","informar-conservacion-ensayo","ensayar-recuperacion"].includes(args[0])&&r.requiereRevision===true)process.exitCode=2;}
 catch{process.stderr.write("RESPALDO_OPERATIVO_RECHAZADO: conservar originales y revisar configuración\n");process.exitCode=1;}
 finally{if(control){process.removeListener("SIGINT",cancelar);process.removeListener("SIGTERM",cancelar);}}
}
if(require.main===module)ejecutarCLI();
module.exports={main,configuracion,validarLectura,ejecutarCLI};
