"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),express=require("express"),jwt=require("jsonwebtoken");
async function probarHttpRestitucion({usuarios,solicitud,anterior,foto,antes}){
 const previo=process.env.PERSONAL_JWT_SECRET;let server;
 try{
  process.env.PERSONAL_JWT_SECRET=crypto.randomBytes(32).toString("hex");
  const token=(id,version=1)=>jwt.sign({scope:"finanzas:personal",tokenVersion:version},process.env.PERSONAL_JWT_SECRET,{subject:String(id),audience:"gruk-finanzas-personales",issuer:"gruk",expiresIn:300}),tokens=usuarios.map(x=>token(x)),app=express();app.use(express.json());app.use("/api",require("../../../modules/finanzas-personales/routes"));server=await new Promise(r=>{const s=app.listen(0,"127.0.0.1",()=>r(s));});
  const http=async(path,body,owner=0)=>{const bearer=owner===-1?null:owner===-2?token(usuarios[0],0):tokens[owner],r=await fetch("http://127.0.0.1:"+server.address().port+"/api/v81/restituciones"+path,{method:body?"POST":"GET",headers:{...(bearer?{authorization:"Bearer "+bearer}:{}),"content-type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});assert.match(r.headers.get("cache-control")||"",/private, no-store/);return{status:r.status,body:await r.json()};};
  for(const owner of [-1,-2]){assert.equal((await http("",solicitud,owner)).status,401);assert.equal((await http("/recibos/"+anterior.id,null,owner)).status,401);}
  assert.equal((await http("",{...solicitud,confirmacion:false})).status,400);
  assert.equal((await http("",{...solicitud,usuarioId:String(usuarios[1])})).status,400);
  assert.equal((await http("",solicitud,1)).status,409);
  assert.equal((await http("/recibos/"+anterior.id,null,1)).status,404);
  assert.equal((await http("/recibos/"+anterior.id+"?usuarioId="+usuarios[0])).status,400);
  for(const owner of [-1,-2])assert.equal((await http("/elegibles",null,owner)).status,401);
  assert.equal((await http("/elegibles?usuarioId="+usuarios[0])).status,400);
  const seleccion=await http("/elegibles"),ajena=await http("/elegibles",null,1);
  assert.equal(seleccion.status,200);assert.equal(seleccion.body.integridad,"VERIFICADA");assert.equal(seleccion.body.autorizaRestaurar,false);assert.equal(seleccion.body.modificaCaja,false);assert.equal(seleccion.body.cabeza.version,7);assert.equal(seleccion.body.elegibles.length,1);const elegible=seleccion.body.elegibles[0];assert.equal(elegible.anulacionId,solicitud.anulacionId);assert.equal(elegible.anulacionHash,solicitud.anulacionHash);assert.equal(elegible.montoCentavos,"5");assert.equal(elegible.tipoRestituido,"GASTO");assert.equal(elegible.usuarioId,undefined);assert.deepEqual(ajena.body.elegibles,[]);
  assert.deepEqual(await foto(),antes);
  const carrera=await Promise.all([http("",solicitud),http("",solicitud)]);assert.ok(carrera.some(x=>x.status===200));assert.ok(carrera.every(x=>[200,409].includes(x.status)));const confirmado=carrera.find(x=>x.status===200).body;assert.equal(confirmado.modificaCaja,false);assert.equal(confirmado.certificaEstadoActual,false);assert.equal(confirmado.evento.version,8);
  // Descartar la respuesta confirmada simula pérdida después del commit. GET no reenvía POST.
  const despues=await foto(),recibo=await http("/recibos/"+solicitud.id);assert.equal(recibo.status,200);assert.deepEqual(recibo.body,confirmado);assert.equal(recibo.body.evento.userId,undefined);assert.equal(recibo.body.evento.usuarioId,undefined);
  const historico=await http("/recibos/"+anterior.id);assert.equal(historico.status,200);assert.equal(historico.body.evento.version,5);assert.equal(historico.body.evento.hashActual,anterior.hashActual);assert.equal(historico.body.certificaEstadoActual,false);
  const posterior=await http("/elegibles");assert.equal(posterior.status,200);assert.equal(posterior.body.cabeza.version,8);assert.deepEqual(posterior.body.elegibles,[]);
  assert.equal((await http("",{...solicitud,id:crypto.randomUUID(),anulacionId:elegible.anulacionId,anulacionHash:elegible.anulacionHash})).status,409);
  assert.equal((await http("",{...solicitud,motivo:"Contenido distinto con misma clave"})).status,409);assert.equal((await http("/recibos/ausente")).status,404);assert.deepEqual(await foto(),despues);
  console.log("FP_RESTITUCION_HTTP_V81: JWT real, sesión antigua401, propietario ajeno404/409, dos POST un evento, selector propio5 centavos/cabeza7 desaparece en8, selección obsoleta409, GET recupera recibo8 e histórico5 sin escribir");
 }finally{if(server){await new Promise(r=>server.close(r));}if(previo===undefined)delete process.env.PERSONAL_JWT_SECRET;else process.env.PERSONAL_JWT_SECRET=previo;}
}
module.exports={probarHttpRestitucion};
