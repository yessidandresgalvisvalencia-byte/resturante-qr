"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose");
const S=require("../../modules/finanzas-personales/services/cicloTarjetaPersonal.service"),Base=require("../../modules/finanzas-personales/services/operacionTarjetaRecuperablePersonal.service");
const {entornoCiclo}=require("./helpers/cicloTarjetaFake"),{u,id,cid,fecha}=require("./helpers/tarjetaPersistenciaFake");
const original="tarjeta_vigencia_12345678",anular="ciclo_tarjeta_anular_vigencia",restaurar="ciclo_tarjeta_restaurar_vigencia";
const sol=()=>({confirmacion:true,deudaId:id,montoMinor:100,concepto:"Pago para consulta",cuenta:"EFECTIVO",fecha:fecha.toISOString()});
async function crear(){return Base.crear(u,original,"PAGO",sol());}
async function cambiar(tipo,solicitudId){const e=await S.estado(u,original,"PAGO");return S.aplicar({usuarioId:u,originalSolicitudId:original,tipoOperacion:"PAGO",tipo,solicitudId,solicitud:{confirmacion:true,motivo:"Ensayo explícito de vigencia",versionContexto:e.versionContexto,...(tipo==="RESTAURACION"?{anulacionHash:e.anulacionHash}:{})}});}
async function lecturaInocua(f){const before=f.foto(),calls=f.calls.length,r=await S.consultarVigenciaPago(u,id,original);assert.deepEqual(f.foto(),before);assert.ok(!f.calls.slice(calls).some(c=>["control","cuenta","deuda","tx","recibos","outbox","DEUDA_CICLO","CAS_EVENTO","EVENTO_CICLO"].includes(c)));return r;}
test("sesión del llamador conserva propiedad, no abre otra y propaga fallos para abortar",async()=>entornoCiclo(async f=>{
 await crear();const expected=await lecturaInocua(f),before=f.foto(),session=await mongoose.startSession(),opens=f.opens(),ends=f.ends();
 try{await session.withTransaction(async()=>{const r=await S.consultarVigenciaPago(u,id,original,{session});assert.deepEqual(r,expected);assert.equal(session.inTransaction(),true);assert.equal(f.opens(),opens);assert.equal(f.ends(),ends);},{readConcern:{level:"snapshot"},readPreference:"primary"});
 await assert.rejects(session.withTransaction(async()=>{await S.consultarVigenciaPago(u,cid,original,{session});throw Error("NO DEBE LLEGAR");},{readConcern:{level:"snapshot"},readPreference:"primary"}),e=>e.statusCode===404);
 assert.deepEqual(f.foto(),before);assert.equal(f.opens(),opens);assert.equal(f.ends(),ends);
 }finally{await session.endSession();}
}));
test("sesión ausente de transacción o cerrada mientras espera índices se rechaza sin abrir otra",async()=>entornoCiclo(async f=>{
 for(const session of [null,{},false,{inTransaction:()=>false},{inTransaction:()=>1}])await assert.rejects(S.consultarVigenciaPago(u,id,original,{session}),e=>e.statusCode===400);
 assert.equal(f.opens(),0);let activa=true;f.flags.alIndices=()=>{activa=false;};await assert.rejects(S.consultarVigenciaPago(u,id,original,{session:{inTransaction:()=>activa}}),e=>e.statusCode===400);assert.equal(f.opens(),0);
}));
test("pago original, anulado y restaurado se consultan sin repetir caja ni modificar originales",async()=>entornoCiclo(async f=>{
 const r=await crear(),activa=await lecturaInocua(f);assert.equal(activa.estadoEnInstantanea,"ACTIVA");assert.equal(activa.montoOriginalMinor,100);assert.equal(activa.montoVigenteMinor,100);assert.equal(activa.reciboOriginalHash,r.recibo.hash);assert.equal(activa.transaccionId,r.recibo.transaccionId);assert.equal(activa.ultimaCompensacionHash,null);
 for(const k of ["afectaCaja","autorizaCompra","certificaCiclo","certificaVerificacionBancaria"])assert.equal(activa[k],false);assert.equal(activa.soloLectura,true);assert.equal(activa.moneda,"COP");assert.doesNotMatch(JSON.stringify(activa),/auditoriaContexto|remoteAddress/);
 const a=await cambiar("ANULACION",anular),anulada=await lecturaInocua(f);assert.equal(anulada.estadoEnInstantanea,"ANULADA");assert.equal(anulada.montoVigenteMinor,0);assert.equal(anulada.ultimaCompensacionHash,a.recibo.hash);assert.notEqual(anulada.versionContexto,activa.versionContexto);
 const r2=await cambiar("RESTAURACION",restaurar),viva=await lecturaInocua(f);assert.equal(viva.estadoEnInstantanea,"ACTIVA");assert.equal(viva.montoVigenteMinor,100);assert.equal(viva.ultimaCompensacionHash,r2.recibo.hash);assert.notEqual(viva.versionContexto,anulada.versionContexto);assert.equal(viva.secuenciaCompensaciones,2);assert.equal(viva.reciboOriginalHash,activa.reciboOriginalHash);assert.deepEqual(await lecturaInocua(f),viva);
}));
test("solo recibo PAGO de la tarjeta y dueño exactos; compras y ausencias dan404",async()=>entornoCiclo(async f=>{
 await crear();await Base.crear(u,original+"compra","COMPRA",sol());for(const args of [[cid,id,original],[u,cid,original],[u,id,original+"ausente"],[u,id,original+"compra"]]){const before=f.foto();await assert.rejects(S.consultarVigenciaPago(...args),e=>e.statusCode===404);assert.deepEqual(f.foto(),before);}
}));
test("entradas estrictas y copia del propietario antes de esperar índices",async()=>entornoCiclo(async f=>{
 for(const args of [[u,{},original],[u,id,[]],[u,id.toUpperCase(),original],[u,id,"tarjeta_x"],[{},id,original]])await assert.rejects(S.consultarVigenciaPago(...args));assert.equal(f.opens(),0);
 await crear();const owner=new mongoose.Types.ObjectId(u);f.flags.alIndices=()=>owner.id.fill(0);assert.equal((await S.consultarVigenciaPago(owner,id,original)).usuarioId,u);
}));
test("índices, retención y cierre de sesión fallidos nunca devuelven una vigencia confirmada",async()=>entornoCiclo(async f=>{
 await crear();for(const flag of ["indicesO","indicesE","indicesCierre","ttlO","ttlCierre"]){f.flagsCiclo[flag]=true;const n=f.opens();await assert.rejects(S.consultarVigenciaPago(u,id,original),e=>e.statusCode===503);assert.equal(f.opens(),n);f.flagsCiclo[flag]=false;}
 f.flagsCiclo.closeSession=true;await assert.rejects(S.consultarVigenciaPago(u,id,original));f.flagsCiclo.closeSession=false;assert.equal((await lecturaInocua(f)).montoVigenteMinor,100);
}));
test("recibo/fuente/evento/cadena/cursor alterados fallan sin reparar ni presentar importes",async()=>{
 for(const modo of ["recibo","tx","originalOutbox","cadena","cursor","cierreCadena"]){await entornoCiclo(async f=>{await crear();await cambiar("ANULACION",anular);if(modo==="recibo")f.recibos()[0].hashActual="0".repeat(64);if(modo==="tx")f.tx()[0].montoMinor++;if(modo==="originalOutbox")f.outbox()[0].payload.montoMinor++;if(modo==="cadena")f.eventos()[0].hashActual="0".repeat(64);if(modo==="cursor")f.control({...f.state().control,secuencia:10});if(modo==="cierreCadena")f.flagsCiclo.closeE=true;const before=f.foto();await assert.rejects(S.consultarVigenciaPago(u,id,original));assert.deepEqual(f.foto(),before);});}
});
test("cada ejecución histórica requiere su recibo, aunque un retorno posterior esté intacto",async()=>{
 for(const modo of ["ausente","delta","huella"]){await entornoCiclo(async f=>{await crear();await cambiar("ANULACION",anular);await cambiar("RESTAURACION",restaurar);const o=f.outbox().find(x=>x.eventName==="MOVIMIENTO_ANULADO");if(modo==="ausente")f.outbox().splice(f.outbox().indexOf(o),1);if(modo==="delta")o.payload.cicloTarjeta.despues.cuenta.saldoMinor++;if(modo==="huella")o.payload.cicloTarjeta.solicitud.motivo="Dato alterado";const before=f.foto();await assert.rejects(S.consultarVigenciaPago(u,id,original));assert.deepEqual(f.foto(),before);});}
});
test("reintento de lectura y operaciones posteriores no reutilizan la vigencia antigua",async()=>entornoCiclo(async f=>{
 await crear();const a=await lecturaInocua(f);await Base.crear(u,original+"posterior","PAGO",sol());const b=await lecturaInocua(f);assert.equal(b.montoVigenteMinor,100);assert.notEqual(b.versionContexto,a.versionContexto);assert.ok(b.revisionFuente>a.revisionFuente);f.flags.retry=true;assert.deepEqual(await lecturaInocua(f),b);assert.equal(f.opens(),f.ends());
}));
test("HTTP usa JWT, no admite filtros, impide caché y redacta errores incluso con statusCode",async()=>{
 const router=require("../../modules/finanzas-personales/routes"),h=router.stack.find(x=>x.route?.path==="/tarjetas/:deudaId/pagos/:solicitudId/vigencia").route.stack.at(-1).handle,old=S.consultarVigenciaPago;
 const req={personalAuth:{userId:u},params:{deudaId:id,solicitudId:original},query:{}},res=()=>({statusCode:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}});
 try{let calls=0;S.consultarVigenciaPago=async(...args)=>{calls++;assert.deepEqual(args,[u,id,original]);return{soloLectura:true,certificaCiclo:false};};let r=res();await h(req,r);assert.equal(r.body.vigencia.soloLectura,true);assert.match(r.headers["Cache-Control"],/no-store/);
  for(const query of [{usuarioId:cid},{deudaId:cid},{confirmacion:"true"},{montoMinor:"100"}]){r=res();await h({...req,query},r);assert.equal(r.statusCode,400);assert.match(r.headers["Cache-Control"],/no-store/);}assert.equal(calls,1);
  for(const statusCode of [undefined,409,503,200]){S.consultarVigenciaPago=async()=>{throw Object.assign(Error("URI PRIVADA"),{statusCode});};r=res();await h(req,r);assert.equal(r.statusCode,[409,503].includes(statusCode)?statusCode:500);assert.doesNotMatch(JSON.stringify(r.body),/URI PRIVADA/);assert.equal(r.body.vigencia,undefined);}
 }finally{S.consultarVigenciaPago=old;}
});
