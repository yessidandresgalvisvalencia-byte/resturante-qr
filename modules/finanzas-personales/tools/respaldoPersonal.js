"use strict";
const fs=require("node:fs"),path=require("node:path");
const A=require("../services/archivoRespaldoPersonal.service");
const LECTURA=new Set(["find","listCollections","listIndexes","listSearchIndexes","killCursors","collStats","dbHash","dbStats","indexStats","planCacheRead","changeStream"]);
const error=()=>Object.assign(Error("Respaldo personal no completado; revisar configuración y conservar originales"),{code:"RESPALDO_OPERATIVO_RECHAZADO"});
function validarLectura(estado,base,colecciones){
 const a=estado?.authInfo,ps=a?.authenticatedUserPrivileges;
 if(estado?.ok!==1||!Array.isArray(a?.authenticatedUsers)||!a.authenticatedUsers.length||!Array.isArray(a.authenticatedUserRoles)||!a.authenticatedUserRoles.length||!a.authenticatedUsers.every(u=>typeof u?.user==="string"&&u.user.trim()&&typeof u.db==="string"&&u.db.trim())||!a.authenticatedUserRoles.every(r=>typeof r?.role==="string"&&r.role.trim()&&typeof r.db==="string"&&r.db.trim())||!Array.isArray(ps)||!ps.length)throw error();
 for(const p of ps){const r=p?.resource;if(!r||Object.keys(r).sort().join(",")!=="collection,db"||r.db!==base||typeof r.collection!=="string"||!Array.isArray(p.actions)||!p.actions.length||p.actions.some(x=>!LECTURA.has(x)))throw error();}
 for(const nombre of colecciones)for(const accion of ["find","listIndexes"])if(!ps.some(p=>(p.resource.collection===""||p.resource.collection===nombre)&&p.actions.includes(accion)))throw error();
 if(!ps.some(p=>p.resource.collection===""&&p.actions.includes("listCollections")))throw error();
 return{soloLectura:true,certificaSegregacionIndependiente:false};
}
function configuracion(args,env){
 const verificar=args.length===2&&args[0]==="verificar"&&/^[a-f0-9]{64}$/.test(args[1]);
 const capturar=args.length===2&&args[0]==="capturar"&&args[1]==="--confirmar-captura";
 if(!verificar&&!capturar||typeof env.PERSONAL_BACKUP_DIR!=="string"||!path.isAbsolute(env.PERSONAL_BACKUP_DIR))throw error();
 if(verificar)return{modo:"verificar",sha256:args[1],directorio:env.PERSONAL_BACKUP_DIR};
 const base=env.PERSONAL_BACKUP_DB,uri=env.PERSONAL_BACKUP_MONGO_URI,retenerHasta=env.PERSONAL_BACKUP_RETENER_HASTA;
 if(typeof base!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(base)||["admin","local","config"].includes(base)||typeof uri!=="string"||!uri||uri===env.PERSONAL_MONGO_URI||uri===env.PERSONAL_MONGO_PROVISION_URI||typeof retenerHasta!=="string"||!Number.isFinite(Date.parse(retenerHasta))||new Date(retenerHasta).toISOString()!==retenerHasta||Date.parse(retenerHasta)<=Date.now())throw error();
 const u=new URL(uri);
 if(u.hash||[...u.searchParams.keys()].some(k=>["tlsinsecure","tlsallowinvalidcertificates","tlsallowinvalidhostnames"].includes(k.toLowerCase()))||[...u.searchParams].some(([k,v])=>["tls","ssl"].includes(k.toLowerCase())&&v!=="true")||!((u.protocol==="mongodb+srv:"&&!u.port)||(u.protocol==="mongodb:"&&u.hostname==="127.0.0.1"&&u.port==="27018")))throw error();
 if(u.pathname!=="/"+base)throw error();
 return{modo:"capturar",directorio:env.PERSONAL_BACKUP_DIR,base,uri,retenerHasta};
}
function leerClave(){
 const st=fs.fstatSync(3);if(typeof process.getuid!=="function"||!st.isFile()||st.uid!==process.getuid()||st.size!==32||st.nlink!==1||(st.mode&0o7777)!==0o600)throw error();
 const clave=Buffer.alloc(32);try{let n=0;while(n<32){const leidos=fs.readSync(3,clave,n,32-n,n);if(!leidos)throw error();n+=leidos;}return clave;}catch{clave.fill(0);throw error();}
}
async function main(args=process.argv.slice(2),env=process.env){
 let clave,cliente,descriptorCerrado=false;try{
  const c=configuracion(args,env);clave=leerClave();fs.closeSync(3);descriptorCerrado=true;
  if(c.modo==="verificar")return await A.verificarArchivo({directorio:c.directorio,sha256:c.sha256,clave});
  const {MongoClient}=require("mongoose").mongo,{COLECCIONES}=require("../services/respaldoFinancieroPersonal.service");
  cliente=new MongoClient(c.uri,{appName:"gruk-personal-backup",serverSelectionTimeoutMS:5000});await cliente.connect();
  const db=cliente.db(c.base),estado=await db.command({connectionStatus:1,showPrivileges:true});validarLectura(estado,c.base,COLECCIONES);
  return await A.capturarYArchivar({directorio:c.directorio,cliente,base:c.base,clave,retenerHasta:c.retenerHasta});
 }catch{throw error();}finally{if(clave)clave.fill(0);if(!descriptorCerrado)try{fs.closeSync(3);}catch{}if(cliente)try{await cliente.close();}catch{throw error();}}
}
if(require.main===module)main().then(r=>process.stdout.write(JSON.stringify(r)+"\n")).catch(()=>{process.stderr.write("RESPALDO_OPERATIVO_RECHAZADO: conservar originales y revisar configuración\n");process.exitCode=1;});
module.exports={main,configuracion,validarLectura};
