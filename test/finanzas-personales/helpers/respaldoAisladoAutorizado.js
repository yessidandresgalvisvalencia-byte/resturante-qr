"use strict";
// Solo para el contenedor efímero autenticado de CI. No borra ni recorta el origen voluminoso.
const assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose"),{MongoClient}=mongoose.mongo;
const root="../../../modules/finanzas-personales/",baseOrigen="gruk_v81_test_privilegios";
function validarOrigen(uri,base,env=process.env.NODE_ENV){
 if(env==="production")throw Error("Ensayo aislado bloqueado en producción");
 const u=new URL(uri);
 if(u.protocol!=="mongodb:"||u.hostname!=="127.0.0.1"||u.port!=="27018"||u.pathname!=="/"+baseOrigen||base!==baseOrigen||u.username||u.password||u.search||u.hash)throw Error("Origen de ensayo no permitido");
}
async function probarRespaldoAisladoAutorizado({db,uri,password}){
 validarOrigen(uri,db.databaseName);
 const B=require(root+"services/respaldoFinancieroPersonal.service"),{modelosPersonales,provisionarMongoPersonal}=require(root+"security/provisionMongoPersonal.service"),{COLECCIONES}=require(root+"security/ledgerPersonalDbPrivileges.service");
 // Los fixtures de capacidad anteriores se conservan: su respaldo completo debe fallar cerrado.
 const lector=new MongoClient(uri,{auth:{username:"reader",password},authSource:baseOrigen,directConnection:true,serverSelectionTimeoutMS:5000}),clave=crypto.randomBytes(32);
 try{await lector.connect();const conteos=()=>Promise.all(B.COLECCIONES.map(async n=>[n,await db.collection(n).countDocuments({})]));const antes=await conteos();
  await assert.rejects(B.crearRespaldo({cliente:lector,base:baseOrigen,clave,retenerHasta:new Date(Date.now()+86400000).toISOString()}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO"&&e.message==="Respaldo supera capacidad verificable");
  assert.deepEqual(await conteos(),antes);
  console.log("FP_RESPALDO_ORIGEN_VOLUMINOSO: rechazo por capacidad sin borrar, recortar ni cambiar límite");
 }finally{clave.fill(0);await lector.close();}
 const base="gruk_v81_test_backup_"+crypto.randomBytes(8).toString("hex"),objetivo=db.client.db(base),secreto=crypto.randomBytes(24).toString("hex"),uriEnsayo="mongodb://127.0.0.1:27018/"+base;
 await provisionarMongoPersonal(objetivo);
 const proyecciones=modelosPersonales().map(m=>m.collection.collectionName).filter(c=>!COLECCIONES.includes(c));
 await objetivo.command({createRole:"ledger_writer",privileges:[{resource:{db:base,collection:""},actions:["listCollections"]},...COLECCIONES.map(collection=>({resource:{db:base,collection},actions:["find","insert","listIndexes"]})),...proyecciones.map(collection=>({resource:{db:base,collection},actions:["find","insert","update","remove","listIndexes"]}))],roles:[]});
 for(const [user,roles]of [["writer",[{role:"ledger_writer",db:base}]],["reader",[{role:"read",db:base}]]])await objetivo.command({createUser:user,pwd:secreto,roles});
 await mongoose.disconnect();
 try{
  await mongoose.connect(uriEnsayo,{auth:{username:"writer",password:secreto},authSource:base,autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:7000});
  const u=new mongoose.Types.ObjectId(),D=require(root+"models/DeudaPersonal"),C=require(root+"models/cuentaFinanciera.model"),ahora=Date.now();
  const deuda=await D.create({usuarioId:u,nombre:"Tarjeta de respaldo aislado",tipo:"TARJETA_CREDITO",saldoMinor:1000,cuotaMensualMinor:100,pagoMinimoMinor:100,cupoTotalMinor:5000,cupoDisponibleMinor:4000,tasaMensualPct:0,mesesRestantes:0,diaCorte:1,diaPago:15,moneda:"COP",activa:true});
  await C.create({usuarioId:u,nombre:"EFECTIVO",tipo:"EFECTIVO",moneda:"COP",saldoMinor:2000,saldoAnclaMinor:2000,saldoAnclaEn:new Date(ahora-120000),saldoVerificadoEn:new Date(ahora-120000),origenSaldo:"USUARIO",requiereReconciliacion:false});
  const R=require(root+"services/operacionTarjetaRecuperablePersonal.service"),sol={deudaId:String(deuda._id),montoMinor:100,concepto:"Pago sintético para recuperación",fecha:new Date(ahora-60000).toISOString(),confirmacion:true};
  const creado=await R.crear(u,"tarjeta_"+crypto.randomUUID(),"PAGO",sol);assert.equal(creado.duplicado,false);
  const muestra=await require("./muestraRespaldoRepresentativa").sembrarMuestra(objetivo,u);
  // El mismo contrato completo de archivo/restore/cuarentena se prueba sobre todo este catálogo.
  await require("./respaldoFinancieroAutorizado").probarRespaldoFinancieroAutorizado({db:objetivo,uri:uriEnsayo,password:secreto,muestra});
  console.log("FP_RESPALDO_BASE_AISLADA: roles propios, catálogo completo y recibo real; origen voluminoso intacto");
 }finally{
  await mongoose.disconnect();
  await mongoose.connect(uri,{auth:{username:"writer",password},authSource:baseOrigen,autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:7000});
 }
 // Bases/archivos se conservan hasta terminar el contenedor de CI; nunca se usa una base operativa.
}
module.exports={validarOrigen,probarRespaldoAisladoAutorizado};
