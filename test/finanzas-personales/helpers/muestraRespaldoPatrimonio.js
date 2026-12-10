"use strict";
const assert=require("node:assert/strict"),mongoose=require("mongoose"),crypto=require("node:crypto"),{BSON}=mongoose.mongo,root="../../../modules/finanzas-personales/";
const I=require(root+"models/identidadPersonal.model"),T=require(root+"models/TransaccionPersonal"),C=require(root+"models/cuentaFinanciera.model"),O=require(root+"models/outboxPersonal.model");
const config=[{nombre:"activo",modelo:"ActivoPatrimonial",legado:"activo.model",recibo:"reciboCreacionActivoPersonal.model",evento:"cicloActivoPersonal.model",alta:"creacionActivoRecuperablePersonal.service",ciclo:"cicloActivoPersonal.service",id:"activoId",version:"versionActivo",revision:"cicloActivoRevision",hash:"cicloActivoHash",valor:"valorMinor"},{nombre:"inversion",modelo:"InversionPatrimonial",legado:"inversion.model",recibo:"reciboCreacionInversionPersonal.model",evento:"cicloInversionPersonal.model",alta:"creacionInversionRecuperablePersonal.service",ciclo:"cicloInversionPersonal.service",id:"inversionId",version:"versionInversion",revision:"cicloInversionRevision",hash:"cicloInversionHash",valor:"valorActualMinor"}];
const modelo=n=>require(root+"models/"+n),servicio=n=>require(root+"services/"+n);
async function sembrarPatrimonio(db){
 const u=new mongoose.Types.ObjectId(),objetos=[],catalogo=servicio("respaldoFinancieroPersonal.service").COLECCIONES;
 await I.create({_id:u,email:crypto.randomUUID()+"@example.test",nombre:"Patrimonio sintético",passwordHash:"NO_ES_CREDENCIAL_REAL"});
 const capturar=async()=>{const salida=[];for(const n of catalogo)salida.push({nombre:n,documentos:(await db.collection(n).find({},{raw:true}).sort({_id:1}).toArray()).map(b=>b.toString("base64"))});return salida;};
 for(const c of config){
  const alta=servicio(c.alta),ciclo=servicio(c.ciclo),M=modelo(c.modelo),L=modelo(c.legado),fechaValor=new Date(Date.now()-120000).toISOString(),solicitud={confirmacion:true,nombre:"Declaración de respaldo "+c.nombre,moneda:"COP",fechaValor,...(c.nombre==="activo"?{tipo:"VEHICULO",valorActual:7000,liquido:false}:{clase:"FONDO",capitalAportado:5000,valorActual:5500,liquidezDias:null,riesgoDeclarado:"NO_CLASIFICADO"})},k=c.nombre+"_"+crypto.randomUUID(),altaResultado=await alta.crear(u,k,solicitud),id=altaResultado.recibo[c.id],fuente=await M.findById(id).lean(),original=await db.collection(L.collection.collectionName).findOne({_id:fuente.legacyId},{raw:true});
  const consultar=async()=>(await ciclo.listar(u)).find(x=>String(x._id)===id),vista=await consultar(),retiro={confirmacion:true,[c.version]:vista[c.version],motivo:"Retiro lógico de ensayo"},rk="ciclo_"+c.nombre+"_"+crypto.randomUUID();
  await ciclo.aplicar(u,id,"RETIRO",rk,retiro);const retirada=await consultar();assert.equal(retirada.activa,false);
  const restaurar={confirmacion:true,[c.version]:retirada[c.version],retiroHash:retirada.retiroHash},restKey="ciclo_"+c.nombre+"_"+crypto.randomUUID(),antesFallos=await capturar();
  await assert.rejects(ciclo.aplicar(new mongoose.Types.ObjectId(),id,"RESTAURACION",restKey,restaurar),e=>e.statusCode===404);
  await assert.rejects(ciclo.aplicar(u,id,"RESTAURACION",restKey,{...restaurar,retiroHash:"a".repeat(64)}),e=>e.statusCode===409);
  await assert.rejects(alta.crear(u,k,{...solicitud,valorActual:solicitud.valorActual+1}),e=>e.statusCode===409);assert.deepEqual(await capturar(),antesFallos);
  await ciclo.aplicar(u,id,"RESTAURACION",restKey,restaurar);assert.equal((await consultar()).activa,true);const antes=await capturar();assert.equal((await ciclo.aplicar(u,id,"RESTAURACION",restKey,restaurar)).duplicado,true);assert.equal((await alta.crear(u,k,solicitud)).duplicado,true);assert.deepEqual(await capturar(),antes);
  const despues=await M.findById(id).lean();delete despues[c.revision];delete despues[c.hash];assert.deepEqual(despues,fuente);assert.deepEqual(await db.collection(L.collection.collectionName).findOne({_id:fuente.legacyId},{raw:true}),original);
  objetos.push({nombre:c.nombre,id,legacyId:String(fuente.legacyId),solicitudId:k,originalLegado:original.toString("base64")});
 }
 for(const M of [T,C,O])assert.equal(await M.countDocuments({usuarioId:u}),0);
 const estado=await servicio("patrimonioPersonal.service").snapshot(u);assert.equal(estado.liquidezMinor,0);assert.equal(estado.activosNoLiquidosMinor,7000);assert.equal(estado.valorInversionesMinor,5500);assert.equal(estado.capitalInvertidoMinor,5000);assert.equal(estado.resultadoInversionesMinor,500);
 return{usuarioId:String(u),objetos};
}
function verificarPatrimonio(filas,m){
 for(const item of m.objetos){const c=config.find(x=>x.nombre===item.nombre),M=modelo(c.modelo),L=modelo(c.legado),R=modelo(c.recibo),E=modelo(c.evento),fuente=filas(M.collection.collectionName).find(x=>String(x._id)===item.id),legado=filas(L.collection.collectionName).find(x=>String(x._id)===item.legacyId),recibos=filas(R.collection.collectionName).filter(x=>String(x.usuarioId)===m.usuarioId),eventos=filas(E.collection.collectionName).filter(x=>String(x.usuarioId)===m.usuarioId).sort((a,b)=>a.secuencia-b.secuencia);
  assert.equal(String(fuente.usuarioId),m.usuarioId);assert.equal(String(legado.userId),m.usuarioId);assert.equal(BSON.serialize(legado).toString("base64"),item.originalLegado);assert.equal(recibos.length,1);assert.equal(recibos[0].solicitudId,item.solicitudId);servicio(c.alta).verificar(recibos[0]);assert.equal(fuente.creacionReciboHash,recibos[0].hashActual);assert.equal(eventos.length,2);assert.deepEqual(eventos.map(x=>x.tipo),["RETIRO","RESTAURACION"]);assert.equal(servicio(c.ciclo).verificar(eventos,fuente).tipo,"RESTAURACION");assert.equal(fuente[c.valor],c.nombre==="activo"?7000:5500);
 }
 const c=config[1],canon=filas(modelo(c.modelo).collection.collectionName).filter(x=>String(x.usuarioId)===m.usuarioId),legacy=filas(modelo(c.legado).collection.collectionName).filter(x=>String(x.userId)===m.usuarioId),estado=servicio("lecturaInversionesPersonal.service").calcular(m.usuarioId,legacy,canon);assert.equal(estado.valorInversionesMinor,5500);assert.equal(estado.capitalInvertidoMinor,5000);assert.equal(estado.resultadoInversionesMinor,500);assert.equal(estado.inversiones.length,1);assert.equal(estado.inversiones[0].disponibleEnCaja,false);assert.equal(estado.inversiones[0].valorMercadoVerificado,false);
 for(const M of [T,C,O])assert.equal(filas(M.collection.collectionName).filter(x=>String(x.usuarioId)===m.usuarioId).length,0);
 return{bienesDeclarados:1,inversionesDeclaradas:1,eventosPatrimonio:4,valorBienesMinor:7000,valorInversionesMinor:5500,capitalInvertidoMinor:5000,resultadoDeclaradoMinor:500,cajaPatrimonioMinor:0};
}
module.exports={sembrarPatrimonio,verificarPatrimonio};
