"use strict";
const {BSON}=require("mongoose").mongo,P=require("./politicaIndicesRespaldoPersonal.service"),L=require("../security/lectorRespaldoPersonal.service");
const COLECCION="fin_activos_patrimoniales",NOMBRE="usuarioId_1_legacyId_1",clave={usuarioId:1,legacyId:1},texto=v=>BSON.EJSON.stringify(v,{relaxed:false}),fallo=()=>Object.assign(Error("Preflight de índice no verificable; conservar fuentes y no ejecutar migración"),{code:"PREFLIGHT_INDICE_PERSONAL_RECHAZADO"});
function clasificar(indices){
 const candidatos=indices.filter(i=>i.name===NOMBRE||texto(i.key)===texto(clave));
 if(!candidatos.length)return"AUSENTE";
 if(candidatos.length!==1)return"MULTIPLES";
 const i=candidatos[0];try{P.validarIndice(i,{servidor:true});}catch{return"NO_ADMITIDO";}
 if(i.name!==NOMBRE)return"NOMBRE_DISTINTO";
 return texto(i.key)===texto(clave)&&i.unique===true&&texto(i.partialFilterExpression)===texto({legacyId:{$type:"objectId"}})&&!i.sparse&&!i.hidden&&!Object.hasOwn(i,"collation")?"COINCIDE":"DIVERGENTE";
}
async function catalogo(col,comprobar=()=>{}){
 comprobar();
 const cursor=col.listIndexes({batchSize:1,maxTimeMS:5000}),rows=[],nombres=new Set();let bytes=0;
 try{for await(const i of cursor){comprobar();
  if(rows.length>=100||!i||typeof i!=="object"||Array.isArray(i)||typeof i.name!=="string"||!i.name||nombres.has(i.name)||!i.key||typeof i.key!=="object"||Array.isArray(i.key))throw fallo();
  const raw=BSON.serialize(i);if(raw.length>65536||(bytes+=raw.length)>1048576)throw fallo();
  nombres.add(i.name);rows.push(BSON.deserialize(raw));comprobar();
 }}finally{await cursor.close();}
 comprobar();if(!nombres.has("_id_"))throw fallo();
 return rows.sort((a,b)=>a.name.localeCompare(b.name));
}
async function inspeccionar({cliente,base,signal,presupuestoMs,limiteMonotonicoMs}){
 let session,control;const comprobar=()=>control?.comprobar();
 try{
  if(signal!==undefined||presupuestoMs!==undefined||limiteMonotonicoMs!==undefined)control=require("./controlEnsayoRecuperacionPersonal.service").crear({signal,presupuestoMs,limiteMonotonicoMs});comprobar();
  if(!cliente||typeof cliente.db!=="function"||typeof cliente.startSession!=="function"||typeof base!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(base)||["admin","local","config"].includes(base))throw fallo();
  const db=cliente.db(base);if(db.databaseName!==base)throw fallo();
  const privilegios=async()=>{comprobar();const r=await db.command({connectionStatus:1,showPrivileges:true});comprobar();return L.validarLectura(r,base,[COLECCION]);};await privilegios();
  const col=db.collection(COLECCION),antes=await catalogo(col,comprobar),estadoIndice=clasificar(antes);comprobar();session=cliente.startSession();let contados;
  await session.withTransaction(async()=>{
   comprobar();
   const pares=new Map();let documentos=0,gruposDuplicados=0,documentosExcedentes=0,bytes=0;
   const cursor=col.find({legacyId:{$type:"objectId"}},{session,projection:{_id:0,usuarioId:1,legacyId:1},raw:true,limit:5001,batchSize:1,maxTimeMS:5000});
   try{cursor.sort({_id:1});for await(const raw of cursor){comprobar();
    if(!Buffer.isBuffer(raw)||raw.length<5||raw.length>65536||++documentos>5000||(bytes+=raw.length)>1048576)throw fallo();
    const x=BSON.deserialize(raw);if(Object.keys(x).sort().join(",")!=="legacyId,usuarioId"||!(x.usuarioId instanceof BSON.ObjectId)||!(x.legacyId instanceof BSON.ObjectId))throw fallo();
    const par=x.usuarioId.toHexString()+":"+x.legacyId.toHexString(),previo=pares.get(par)||0;pares.set(par,previo+1);if(previo){documentosExcedentes++;if(previo===1)gruposDuplicados++;}comprobar();
   }}finally{await cursor.close();}comprobar();
   contados={documentos,gruposDuplicados,documentosExcedentes};
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
  comprobar();if(texto(antes)!==texto(await catalogo(col,comprobar)))throw fallo();await privilegios();comprobar();
  return{version:"FP_PREFLIGHT_INDICE_LEGADO_ACTIVO_V1",coleccion:COLECCION,indiceEsperado:NOMBRE,estadoIndice,...contados,requiereRevision:estadoIndice!=="COINCIDE"||contados.gruposDuplicados>0,plan:["Conservar respaldo independiente y evidencia autorizada de inventario efectivo","Revisar divergencias y duplicados en copia aislada sin reescribir históricos","Preparar plan de migración y validación separado; no ejecutar DDL automáticamente"],habilitaDDL:false,habilitaProduccion:false,certificaMigracion:false,certificaCustodiaIndependiente:false};
 }catch{throw fallo();}finally{try{if(session)await session.endSession();comprobar();}catch{throw fallo();}finally{control?.liberar();}}
}
module.exports={COLECCION,NOMBRE,clasificar,inspeccionar};
