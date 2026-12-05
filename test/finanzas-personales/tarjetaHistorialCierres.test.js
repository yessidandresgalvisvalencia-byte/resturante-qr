"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),fs=require("node:fs"),S=require("../../modules/finanzas-personales/services/cicloTarjetaPersonal.service"),Base=require("../../modules/finanzas-personales/services/operacionTarjetaRecuperablePersonal.service"),Aud=require("../../modules/finanzas-personales/security/contextoAuditoriaCompensacionPersonal.service"),Diario=require("../../public/finanzas-personales-diario-ciclo-tarjeta"),{entornoCiclo}=require("./helpers/cicloTarjetaFake"),{u,id,cid,fecha,copy}=require("./helpers/tarjetaPersistenciaFake"),{crearControlMutacionesPersonales:crear}=require("../../public/finanzas-personales-control-mutaciones"),{montarTarjetasPersonales:montar}=require("../../public/finanzas-personales-tarjetas"),{documento}=require("./helpers/calendarioDomFixture");
const original="tarjeta_cierres_historia_1234",otra="tarjeta_cierres_otra_1234",clave=n=>"ciclo_tarjeta_historia_cierre_"+String(n).padStart(8,"0"),hash=s=>crypto.createHash("sha256").update(s).digest("hex"),abrir=x=>JSON.parse(Buffer.from(x,"base64url").toString()),cursor=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const ctx=()=>Aud.capturar({socket:{remoteAddress:"127.0.0.1"},get:()=>"Ensayo"},u,{env:{PERSONAL_AUDIT_CONTEXT_KEY:crypto.randomBytes(32).toString("base64"),PERSONAL_AUDIT_CONTEXT_KEY_ID:"historia_cierres_test"}});
async function sembrar(n=0,ref=original,tipo="PAGO"){const body={confirmacion:true,deudaId:id,montoMinor:100,concepto:"Original sintético <script>",cuenta:"EFECTIVO",fecha:fecha.toISOString()},r=await Base.crear(u,ref,tipo,body),p=await S.estado(u,ref,tipo),b={confirmacionCierre:true,motivoCierre:"Decisión de cierre <img src=x>",solicitud:{tipo:"ANULACION",body:{confirmacion:true,motivo:"Motivo original para revisar",versionContexto:p.versionContexto}}};for(let i=1;i<=n;i++)await S.cerrar(u,ref,tipo,clave(i),b,{capturarContexto:ctx});return{f:{recibo:r.recibo,solicitud:{path:tipo==="PAGO"?"/tarjetas/pagos":"/tarjetas/compras",body}},b,p};}
function ui(api,op={}){const doc=documento(),m=new Map(),c=crear({almacenamiento:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},usuarioDeToken:t=>t,digerir:async s=>hash(s)});let token=u;const mod=montar({documento:doc,api,control:()=>c,tokenActual:()=>token,nuevaId:()=>{throw Error("NO NUEVA CLAVE");},confirmar:()=>{throw Error("NO CONFIRMACION");},alCambiar:()=>{throw Error("NO CAMBIO");},...op});return{doc,m,c,mod,token:x=>token=x};}
test("historial vacío y compra/pago: cinco más continuación sin alterar fuente ni exponer auditoría",async()=>{
 for(const tipo of ["COMPRA","PAGO"])await entornoCiclo(async f=>{
  const x=await sembrar(0,original,tipo),vacio=await S.listarCierres(u,original,tipo);assert.deepEqual(vacio.filas,[]);assert.equal(vacio.siguiente,null);assert.deepEqual(vacio.limite,{secuencia:0,hash:"0".repeat(64)});
  for(let i=1;i<=7;i++)await S.cerrar(u,original,tipo,clave(i),x.b,{capturarContexto:ctx});const antes=f.foto(),p=await S.listarCierres(u,original,tipo),q=await S.listarCierres(u,original,tipo,p.siguiente);
  assert.deepEqual(p.filas.map(x=>x.secuencia),[1,2,3,4,5]);assert.deepEqual(q.filas.map(x=>x.secuencia),[6,7]);assert.equal(q.siguiente,null);assert.equal(p.soloLectura,true);assert.equal(p.afectaCaja,false);assert.equal(p.autorizaGasto,false);assert.equal(p.certificaEstadoActual,false);assert.equal(p.instantaneaEntrePaginas,false);assert.equal(JSON.stringify(p).includes("auditoriaContexto"),false);assert.deepEqual(f.foto(),antes);
 });
});
test("cursor fija prefijo: cierre nuevo queda fuera de continuación y aparece al volver al inicio",async()=>entornoCiclo(async f=>{
 const x=await sembrar(7),p=await S.listarCierres(u,original,"PAGO");await S.cerrar(u,original,"PAGO",clave(8),x.b,{capturarContexto:ctx});const antes=f.foto(),q=await S.listarCierres(u,original,"PAGO",p.siguiente);assert.deepEqual(q.filas.map(x=>x.secuencia),[6,7]);assert.equal(q.limite.secuencia,7);assert.equal((await S.listarCierres(u,original,"PAGO")).limite.secuencia,8);assert.deepEqual(f.foto(),antes);
}));
test("cursor rechaza otro dueño/original/tipo/dominio, campos extras y prefijo falso",async()=>entornoCiclo(async f=>{
 await sembrar(7);const p=await S.listarCierres(u,original,"PAGO"),a=abrir(p.siguiente),antes=f.foto();
 for(const v of [{...a,usuarioId:cid},{...a,originalSolicitudId:otra},{...a,tipoOperacion:"COMPRA"},{...a,version:"FP_CURSOR_CICLO_TARJETA_V1"},{...a,extra:true},{...a,despues:0}])await assert.rejects(S.listarCierres(u,original,"PAGO",cursor(v)),e=>e.statusCode===400);
 for(const texto of [p.siguiente+"=","{}"," ",[],null])await assert.rejects(S.listarCierres(u,original,"PAGO",texto),e=>e.statusCode===400);
 for(const v of [{...a,limiteHash:"f".repeat(64)},{...a,reciboOriginalHash:"f".repeat(64)},{...a,despuesHash:"f".repeat(64)}])await assert.rejects(S.listarCierres(u,original,"PAGO",cursor(v)),e=>e.statusCode===409);
 await assert.rejects(S.listarCierres(cid,original,"PAGO"),e=>e.statusCode===404);assert.deepEqual(f.foto(),antes);
}));
test("cadena dañada fuera de la primera página o truncada no devuelve prefijo aparentemente válido",async()=>{
 for(const modo of ["fueraPagina","truncada","cursor","cierreSesion"])await entornoCiclo(async f=>{
  await sembrar(7);const p=await S.listarCierres(u,original,"PAGO");if(modo==="fueraPagina")f.cierresTarjeta()[6].hashActual="f".repeat(64);if(modo==="truncada")f.cierresTarjeta().pop();if(modo==="cursor")f.control({...f.state().control,cierreTarjetaHash:"f".repeat(64)});if(modo==="cierreSesion")f.flagsCiclo.closeSession=true;const antes=f.foto();
  await assert.rejects(S.listarCierres(u,original,"PAGO",p.siguiente));await assert.rejects(S.listarCierres(u,original,"PAGO"));assert.deepEqual(f.foto(),antes);
 });
});
test("lista filtra por original dentro de cadena propia y no mezcla solicitudes de otra tarjeta",async()=>entornoCiclo(async f=>{
 const a=await sembrar(2),b=await sembrar(0,otra);await S.cerrar(u,otra,"PAGO",clave(3),b.b,{capturarContexto:ctx});await S.cerrar(u,original,"PAGO",clave(4),a.b,{capturarContexto:ctx});const antes=f.foto(),p=await S.listarCierres(u,original,"PAGO"),q=await S.listarCierres(u,otra,"PAGO");assert.deepEqual(p.filas.map(x=>x.secuencia),[1,2,4]);assert.deepEqual(q.filas.map(x=>x.secuencia),[3]);assert.deepEqual(f.foto(),antes);
}));
test("UI desde recibo del servidor sin diario local navega solo GET y muestra texto seguro",async()=>entornoCiclo(async f=>{
 await sembrar(7);const antes=f.foto(),calls=[],app=ui(async(path,o)=>{assert.equal(o,undefined);calls.push(path);if(path==="/tarjetas/recibos")return{ok:true,historial:await Base.listar(u)};const cur=path.includes("?")?decodeURIComponent(path.split("?cursor=")[1]):"";return{ok:true,historial:await S.listarCierres(u,original,"PAGO",cur)};});
 await app.mod.consultarHistorial();const a=app.doc.getElementById("tarjetaHistorialServidor").children[0];await a.children.find(x=>x.textContent==="Consultar cierres sin aplicar").click();assert.equal(app.doc.getElementById("tarjetaCierresServidor").children.length,5);assert.match(app.doc.getElementById("tarjetaCierresServidor").textContent,/<img src=x>/);assert.equal(app.doc.getElementById("tarjetaCierresSiguiente").disabled,false);
 await app.doc.getElementById("tarjetaCierresSiguiente").click();assert.equal(app.doc.getElementById("tarjetaCierresServidor").children.length,2);assert.equal(app.doc.getElementById("tarjetaCierresSiguiente").disabled,true);assert.equal(app.m.size,0);assert.equal(calls.length,3);assert.deepEqual(f.foto(),antes);
}));
test("mirar cierres no confirma una intención local de la misma clave ni cambia su original",async()=>entornoCiclo(async()=>{
 const x=await sembrar(1),app=ui(async()=>({ok:true,historial:await S.listarCierres(u,original,"PAGO")})),diario=Diario.crear({almacenamiento:{getItem:k=>app.m.get(k)??null,setItem:(k,v)=>app.m.set(k,v)},usuarioDeToken:t=>t,digerir:async s=>hash(s),validarReferencia:(...a)=>app.c.referenciaTarjetaValida(...a)});
 await diario.preparar(u,x.f,x.p,x.b.solicitud.body.motivo,clave(1),true);const antes=[...app.m];await app.mod.consultarCierres(x.f);assert.equal(app.doc.getElementById("tarjetaCierresServidor").children.length,1);assert.equal(diario.estado(u).bloqueada,true);assert.deepEqual([...app.m],antes);
}));
test("UI rechaza dueño/flags/orden/solicitud/cursor no verificables sin pintar lista parcial",async()=>entornoCiclo(async()=>{
 const x=await sembrar(7),p=await S.listarCierres(u,original,"PAGO");
 for(const cambiar of [q=>q.usuarioId=cid,q=>q.afectaCaja=true,q=>q.filas[1].secuencia=q.filas[0].secuencia,q=>q.filas[0].solicitud.body.confirmacion=false,q=>q.filas[0].reciboOriginalHash="f".repeat(64),q=>q.siguiente="cursor con espacios",q=>q.filas.push(q.filas[0])]){
  const q=copy(p);cambiar(q);const app=ui(async()=>({ok:true,historial:q}));await app.mod.consultarCierres(x.f);assert.equal(app.doc.getElementById("tarjetaCierresServidor").children.length,0);assert.equal(app.doc.getElementById("tarjetaCierresSiguiente").disabled,true);assert.match(app.doc.getElementById("tarjetaCierresMsg").textContent,/No se confirmó/);
 }
}));
test("avance duplicado, respuesta reemplazada y sesión nueva no repintan cierres anteriores",async()=>entornoCiclo(async()=>{
 const x=await sembrar(7),p=await S.listarCierres(u,original,"PAGO"),p2=await S.listarCierres(u,original,"PAGO",p.siguiente);let entregar,avisar,n=0;const inicio=new Promise(r=>avisar=r),app=ui(async()=>{if(++n===2){avisar();return new Promise(r=>entregar=r);}return{ok:true,historial:p};});
 await app.mod.consultarCierres(x.f);const q=app.mod.consultarCierres(x.f,false);await inicio;await app.mod.consultarCierres(x.f,false);assert.equal(n,2);await app.mod.consultarCierres(x.f);entregar({ok:true,historial:p2});await q;assert.equal(app.doc.getElementById("tarjetaCierresServidor").children.length,5);
 let resolver;const otraApp=ui(()=>new Promise(r=>resolver=r)),tardia=otraApp.mod.consultarCierres(x.f);await new Promise(r=>setImmediate(r));otraApp.token(cid);otraApp.mod.limpiar();resolver({ok:true,historial:p});await tardia;assert.equal(otraApp.doc.getElementById("tarjetaCierresServidor").children.length,0);assert.equal(otraApp.doc.getElementById("tarjetaCierresMsg").textContent,"");
}));
test("rutas GET conservan JWT/no-store, solo cursor y error interno genérico",async()=>{
 const router=require("../../modules/finanzas-personales/routes"),prev=S.listarCierres,res=()=>({code:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}});
 try{for(const [ruta,tipo]of [["pagos","PAGO"],["compras","COMPRA"]]){const h=router.stack.find(x=>x.route?.path==="/tarjetas/"+ruta+"/ciclo/:originalSolicitudId/cierres").route.stack.at(-1).handle,req={personalAuth:{userId:u},params:{originalSolicitudId:original},query:{}};S.listarCierres=async(...a)=>{assert.deepEqual(a,[u,original,tipo,""]);return{soloLectura:true};};const r=res();await h(req,r);assert.equal(r.code,200);assert.match(r.headers["Cache-Control"],/no-store/);for(const query of [{usuarioId:cid},{cursor:[]},{cursor:{}},{cursor:""}]){const b=res();await h({...req,query},b);assert.equal(b.code,400);}S.listarCierres=async()=>{throw Error("mongodb://PRIVADO");};const b=res();await h(req,b);assert.equal(b.code,500);assert.doesNotMatch(JSON.stringify(b.body),/mongodb|PRIVADO/);}}
 finally{S.listarCierres=prev;}
});
test("HTML distingue cierres y recursos coordinados, con controles únicos y avance deshabilitado",()=>{
 const html=fs.readFileSync(require.resolve("../../public/finanzas-personales.html"),"utf8");for(const id of ["tarjetaCierresServidor","tarjetaCierresMsg","tarjetaCierresSiguiente"])assert.equal(html.split('id="'+id+'"').length-1,1);assert.match(html,/<button id="tarjetaCierresSiguiente"[^>]*disabled/);assert.match(html,/aunque falte el diario/);assert.match(html,/finanzas-personales-tarjetas.js\?v=20261205-recuperar-constancia-cierre-v81/);
});

test("handler real devuelve página propia y404 ajeno sin tocar persistencia",async()=>entornoCiclo(async f=>{
 await sembrar(1);const router=require("../../modules/finanzas-personales/routes"),h=router.stack.find(x=>x.route?.path==="/tarjetas/pagos/ciclo/:originalSolicitudId/cierres").route.stack.at(-1).handle,res=()=>({code:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}}),antes=f.foto(),r=res();
 await h({personalAuth:{userId:u},params:{originalSolicitudId:original},query:{}},r);assert.equal(r.code,200);assert.equal(r.body.historial.filas[0].solicitudId,clave(1));assert.equal(r.body.historial.usuarioId,u);assert.equal(JSON.stringify(r.body).includes("auditoriaContexto"),false);
 const ajeno=res();await h({personalAuth:{userId:cid},params:{originalSolicitudId:original},query:{}},ajeno);assert.equal(ajeno.code,404);assert.equal(ajeno.body.historial,undefined);assert.deepEqual(f.foto(),antes);
}));
test("índices o TTL de cierres no verificados bloquean historial antes de sesión",async()=>entornoCiclo(async f=>{
 await sembrar(1);const antes=f.foto();for(const flag of ["indicesCierre","ttlCierre"]){f.flagsCiclo[flag]=true;const abiertas=f.opens();await assert.rejects(S.listarCierres(u,original,"PAGO"),e=>e.statusCode===503);assert.equal(f.opens(),abiertas);f.flagsCiclo[flag]=false;}assert.deepEqual(f.foto(),antes);
}));
