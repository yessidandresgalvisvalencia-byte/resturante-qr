"use strict";
const error=()=>Object.assign(Error("Diagnóstico Outbox no verificable; conservar originales"),{code:"DIAGNOSTICO_OUTBOX_NO_VERIFICABLE"});
const cuarentena=()=>Object.assign(Error("Diagnóstico Outbox bloqueado por cuarentena de recuperación; conservar originales"),{code:"DIAGNOSTICO_OUTBOX_EN_CUARENTENA"});
function configuracion(args,env){try{
 const base=env.PERSONAL_OUTBOX_READ_DB,uri=env.PERSONAL_OUTBOX_READ_URI;
 if(args.length!==1||args[0]!=="--solo-lectura"||typeof base!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(base)||["admin","local","config"].includes(base)||typeof uri!=="string"||!uri||uri===env.PERSONAL_MONGO_URI||uri===env.PERSONAL_MONGO_PROVISION_URI)throw error();
 const u=new URL(uri);
 if(u.hash||u.pathname!=="/"+base||[...u.searchParams.keys()].some(k=>["tlsinsecure","tlsallowinvalidcertificates","tlsallowinvalidhostnames"].includes(k.toLowerCase()))||[...u.searchParams].some(([k,v])=>["tls","ssl"].includes(k.toLowerCase())&&v!=="true")||!((u.protocol==="mongodb+srv:"&&!u.port)||(u.protocol==="mongodb:"&&u.hostname==="127.0.0.1"&&u.port==="27018")))throw error();
 return{base,uri};
}catch{throw error();}}
async function main(args=process.argv.slice(2),env=process.env){
 let cliente;
 try{const c=configuracion(args,env),{MongoClient}=require("mongoose").mongo;cliente=new MongoClient(c.uri,{appName:"gruk-personal-outbox-read",serverSelectionTimeoutMS:5000});await cliente.connect();return await require("../services/diagnosticoOutboxPersonal.service").diagnosticar({cliente,base:c.base});}
 catch(e){if(e?.code==="DIAGNOSTICO_OUTBOX_EN_CUARENTENA")throw cuarentena();throw error();}finally{if(cliente)try{await cliente.close();}catch{throw error();}}
}
if(require.main===module)main().then(r=>process.stdout.write(JSON.stringify(r)+"\n")).catch(e=>{const codigo=e?.code==="DIAGNOSTICO_OUTBOX_EN_CUARENTENA"?"DIAGNOSTICO_OUTBOX_EN_CUARENTENA":"DIAGNOSTICO_OUTBOX_NO_VERIFICABLE";process.stderr.write(codigo+": conservar originales y revisar acceso/recuperación\n");process.exitCode=1;});
module.exports={main,configuracion};
