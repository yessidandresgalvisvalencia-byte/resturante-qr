"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),Diario=require("../../public/finanzas-personales-diario-ciclo-tarjeta"),Base=require("../../modules/finanzas-personales/services/operacionTarjetaRecuperablePersonal.service"),Ciclo=require("../../modules/finanzas-personales/services/cicloTarjetaPersonal.service"),Aud=require("../../modules/finanzas-personales/security/contextoAuditoriaCompensacionPersonal.service"),{entornoCiclo}=require("./helpers/cicloTarjetaFake"),{u,id,cid,fecha}=require("./helpers/tarjetaPersistenciaFake"),{crearControlMutacionesPersonales:crearControl}=require("../../public/finanzas-personales-control-mutaciones"),{montarTarjetasPersonales:montar}=require("../../public/finanzas-personales-tarjetas"),{documento}=require("./helpers/calendarioDomFixture");
const original="tarjeta_constancia_original_1234",key="ciclo_tarjeta_constancia_1234",kr="gruk.fp.tarjetas.ciclos.diario.v1:"+u,hash=s=>crypto.createHash("sha256").update(s).digest("hex");
function local(m=new Map(),set){const almacenamiento={getItem:k=>m.get(k)??null,setItem:set??((k,v)=>m.set(k,v))},control=crearControl({almacenamiento,usuarioDeToken:t=>t,digerir:async s=>hash(s)}),diario=Diario.crear({almacenamiento,usuarioDeToken:t=>t,digerir:async s=>hash(s),validarReferencia:(...a)=>control.referenciaTarjetaValida(...a)});return{m,diario,control};}
async function fuente(l=local(),preparar=false){
 const body={confirmacion:true,deudaId:id,montoMinor:100,concepto:"Constancia sintética",cuenta:"EFECTIVO",fecha:fecha.toISOString()},r=await Base.crear(u,original,"PAGO",body),f={recibo:r.recibo,solicitud:{path:"/tarjetas/pagos",body}},plan=await Ciclo.estado(u,original,"PAGO"),motivo="Revisión original conservada";
 let entrada;if(preparar)entrada=await l.diario.preparar(u,f,plan,motivo,key,true);
 const b={confirmacionCierre:true,motivoCierre:"Cierre explícito sin aplicación",solicitud:{tipo:"ANULACION",body:{confirmacion:true,motivo,versionContexto:plan.versionContexto}}};
 const ctx=Aud.capturar({socket:{remoteAddress:"127.0.0.1"},get:()=>"Ensayo"},u,{env:{PERSONAL_AUDIT_CONTEXT_KEY:crypto.randomBytes(32).toString("base64"),PERSONAL_AUDIT_CONTEXT_KEY_ID:"constancia_test"}});
 const recibo=(await Ciclo.cerrar(u,original,"PAGO",key,b,{capturarContexto:()=>ctx})).recibo;
 return{...l,f,recibo,entrada,b,plan,ctx};
}
function vista(l,modo={}){
 const doc=documento(),calls=[];let token=u,confirmaciones=0;
 const mod=montar({documento:doc,control:()=>l.control,diarioCiclo:()=>l.diario,tokenActual:()=>token,nuevaId:()=>{throw Error("No nueva clave");},confirmar:()=>{confirmaciones++;return modo.confirmar!==false;},api:async(p,o)=>{calls.push({p,o});assert.equal(o,undefined);if(modo.espera)await modo.espera();if(modo.error)throw Error("Sin conexión");if(p.endsWith("/cierres"))return{ok:true,historial:await Ciclo.listarCierres(u,original,"PAGO")};return modo.respuesta??{ok:true,recibo:await Ciclo.consultar(u,original,"PAGO",key)};}});
 return{mod,doc,calls,confirmaciones:()=>confirmaciones,token:t=>token=t};
}
test("historial → GET fresco → confirmación → copia marcada sin efectos financieros",async()=>entornoCiclo(async f=>{
 const l=await fuente(),antes=f.foto(),v=vista(l),desde=Date.now();await v.mod.consultarCierres(l.f);
 const boton=v.doc.getElementById("tarjetaCierresServidor").children[0].children.find(x=>x.textContent==="Conservar constancia en esta pestaña");assert.ok(boton);assert.equal(l.m.has(kr),false);await boton.click();
 assert.equal(v.calls.length,2);assert.match(v.calls[1].p,/confirmacion\/ciclo_tarjeta_constancia_1234$/);assert.equal(v.confirmaciones(),1);
 const e=(await l.diario.leer(u)).entradas[0];assert.equal(e.origenRecuperacion,"CIERRE_SERVIDOR");assert.ok(Date.parse(e.creadaEn)>=desde);assert.deepEqual(JSON.parse(e.reciboOriginal),l.recibo);assert.deepEqual(JSON.parse(e.referenciaOriginal),l.f);assert.equal(e.cierreOriginal,undefined);assert.equal(l.diario.estado(u).bloqueada,false);assert.match(v.doc.getElementById("tarjetaDiarioCiclos").textContent,/No reconstruye la fecha/);assert.deepEqual(f.foto(),antes);
 const guardado=l.m.get(kr);await v.mod.recuperarConstanciaCierre(l.f,l.recibo);assert.equal(l.m.get(kr),guardado);assert.equal(v.calls.length,3);assert.deepEqual(f.foto(),antes);
}));
test("entrada local coincidente mantiene literales, fecha y decisión previa",async()=>entornoCiclo(async()=>{
 const l=await fuente(local(),true);await l.diario.prepararCierre(u,key,l.b.motivoCierre,true);const antes=(await l.diario.leer(u)).entradas[0];await l.diario.recuperarCierreServidor(u,l.f,l.recibo,true);const e=(await l.diario.leer(u)).entradas[0];for(const k of ["solicitudOriginal","referenciaOriginal","creadaEn","cierreOriginal","cierreHuella"])assert.equal(e[k],antes[k]);assert.equal(e.origenRecuperacion,undefined);assert.equal(l.diario.estado(u).bloqueada,false);
}));
test("misma clave con intención distinta no sobrescribe fuentes",async()=>entornoCiclo(async()=>{
 const l=await fuente();await l.diario.preparar(u,l.f,l.plan,"Otro motivo de revisión",key,true);const antes=[...l.m];await assert.rejects(l.diario.recuperarCierreServidor(u,l.f,l.recibo,true));assert.deepEqual([...l.m],antes);assert.equal(l.diario.estado(u).bloqueada,true);
}));
test("cancelación,404,503 o acuse cambiado conservan destino vacío",async()=>{
 for(const modo of [{confirmar:false},{error:true},{respuesta:{ok:false}},{cambiar:true}])await entornoCiclo(async f=>{const l=await fuente(),antes=f.foto();if(modo.cambiar)modo.respuesta={ok:true,recibo:{...l.recibo,hash:"f".repeat(64)}};const v=vista(l,modo);await v.mod.recuperarConstanciaCierre(l.f,l.recibo);assert.equal(l.m.has(kr),false);assert.equal(v.calls.length,1);assert.deepEqual(f.foto(),antes);});
});
test("vínculo de dueño, original, tipo, flags y cuerpo debe ser exacto",async()=>entornoCiclo(async()=>{
 const l=await fuente();for(const malo of [{...l.recibo,usuarioId:cid},{...l.recibo,originalSolicitudId:"tarjeta_otra_original_1234"},{...l.recibo,tipoOperacion:"COMPRA"},{...l.recibo,afectaCaja:true},{...l.recibo,reciboOriginalHash:"f".repeat(64)},{...l.recibo,solicitud:{...l.recibo.solicitud,body:{...l.recibo.solicitud.body,confirmacion:false}}}]){await assert.rejects(l.diario.recuperarCierreServidor(u,l.f,malo,true));assert.equal(l.m.has(kr),false);}
 await assert.rejects(l.diario.recuperarCierreServidor(u,l.f,l.recibo,false));assert.equal(l.m.has(kr),false);
}));
test("escritura rechazada o ignorada permite reintentar sin duplicar",async()=>{
 for(const tipo of ["lanza","ignora","guardaYlanza"])await entornoCiclo(async()=>{
 const m=new Map();let fallo=true;const l=await fuente(local(m,(k,v)=>{if(k===kr&&fallo){if(tipo==="guardaYlanza")m.set(k,v);if(tipo!=="ignora")throw Error("CUOTA");return;}m.set(k,v);}));
 await assert.rejects(l.diario.recuperarCierreServidor(u,l.f,l.recibo,true));const raw=m.get(kr);fallo=false;const recargado=local(m);await recargado.diario.recuperarCierreServidor(u,l.f,l.recibo,true);assert.equal((await recargado.diario.leer(u)).entradas.length,1);if(raw)assert.equal(m.get(kr),raw);
 });
});
test("otras intenciones permanecen pendientes al recuperar una constancia terminal",async()=>entornoCiclo(async()=>{
 const l=await fuente();await l.diario.preparar(u,l.f,l.plan,"Otra intención aún pendiente","ciclo_tarjeta_otra_pendiente_1234",true);const pendiente=(await l.diario.leer(u)).entradas[0];await l.diario.recuperarCierreServidor(u,l.f,l.recibo,true);assert.equal(l.diario.estado(u).pendientes,1);assert.equal(l.diario.estado(u).bloqueada,true);assert.deepEqual((await l.diario.leer(u)).entradas[0],pendiente);
}));
test("copia cifrada conserva origen y exige GET al instalar sin reiniciar verificaciones",async()=>entornoCiclo(async f=>{
 const l=await fuente();await l.diario.recuperarCierreServidor(u,l.f,l.recibo,true);const Portable=require("../../public/finanzas-personales-diario-portable"),cp=d=>Portable.crear({crypto:crypto.webcrypto,diario:d}),frase="Frase separada para constancia",raw=await cp(l.diario).exportar(u,frase),dst=local(),abierta=await cp(dst.diario).abrir(u,raw,frase);await cp(dst.diario).recuperar(u,abierta,true);assert.equal(dst.diario.estado(u).recibosPorVerificar,1);await assert.rejects(dst.diario.extraer(u));const antes=f.foto();await vista({...l,...dst}).mod.recuperarConstanciaCierre(l.f,l.recibo);assert.equal(dst.diario.estado(u).bloqueada,false);assert.deepEqual((await dst.diario.leer(u)).entradas,(await l.diario.leer(u)).entradas);const guardada=dst.m.get(kr);await cp(dst.diario).recuperar(u,abierta,true);assert.equal(dst.m.get(kr),guardada);assert.equal(dst.diario.estado(u).recibosPorVerificar,0);assert.deepEqual(f.foto(),antes);
}));
test("marca o fecha alterada y marca sin recibo fallan sin reparar historial",async()=>entornoCiclo(async()=>{
 const l=await fuente();await l.diario.recuperarCierreServidor(u,l.f,l.recibo,true);const raw=l.m.get(kr);for(const cambio of [e=>delete e.origenRecuperacion,e=>e.origenRecuperacion="OTRO",e=>e.creadaEn="2020-01-01T00:00:00.000Z",e=>{e.reciboOriginal=null;e.reciboHuella=null;}]){const p=JSON.parse(raw);cambio(p.entradas[0]);const m=new Map([[kr,JSON.stringify(p)]]),d=local(m).diario,antes=[...m];await assert.rejects(d.leer(u));assert.deepEqual([...m],antes);}
}));
test("doble clic y respuesta tardía tras cambio de sesión no escriben ni confirman",async()=>entornoCiclo(async()=>{
 const l=await fuente();let liberar,avisar;const gate=new Promise(r=>liberar=r),inicio=new Promise(r=>avisar=r),v=vista(l,{espera:async()=>{avisar();await gate;}}),q=v.mod.recuperarConstanciaCierre(l.f,l.recibo);await inicio;await v.mod.recuperarConstanciaCierre(l.f,l.recibo);assert.equal(v.calls.length,1);v.token(cid);v.mod.limpiar();liberar();await q;assert.equal(v.confirmaciones(),0);assert.equal(l.m.has(kr),false);assert.equal(l.m.has("gruk.fp.tarjetas.ciclos.diario.v1:"+cid),false);
}));
test("capacidad completa rechaza otra constancia sin retirar ni resolver entradas",async()=>entornoCiclo(async()=>{
 const l=await fuente();for(let i=0;i<100;i++){const k="ciclo_tarjeta_capacidad_"+String(i).padStart(8,"0"),r=(await Ciclo.cerrar(u,original,"PAGO",k,l.b,{capturarContexto:()=>l.ctx})).recibo;await l.diario.recuperarCierreServidor(u,l.f,r,true);}const antes=[...l.m];await assert.rejects(l.diario.recuperarCierreServidor(u,l.f,l.recibo,true),/completo/);assert.deepEqual([...l.m],antes);assert.equal((await l.diario.leer(u)).entradas.length,100);
}));
