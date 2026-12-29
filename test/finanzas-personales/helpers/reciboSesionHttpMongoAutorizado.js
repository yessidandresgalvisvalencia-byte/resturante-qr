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
  const app=express();app.use(express.json());app.use(require("../../../modules/finanzas-personales/routes"));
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
 }finally{
  if(server)await new Promise(r=>server.close(r));
  await mongoose.disconnect();
  if(previo===undefined)delete process.env.PERSONAL_JWT_SECRET;else process.env.PERSONAL_JWT_SECRET=previo;
 }
}
module.exports={ensayar};
