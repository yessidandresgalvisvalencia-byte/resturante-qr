"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),crypto=require("node:crypto");
const {crearControlMutacionesPersonales}=require("../../public/finanzas-personales-control-mutaciones");
const src=fs.readFileSync(require.resolve("../../public/finanzas-personales.js"),"utf8"),defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const token=u=>"x."+Buffer.from(JSON.stringify({sub:u,scope:"finanzas:personal"})).toString("base64url")+".x";
const A="a".repeat(24),B="b".repeat(24);
const home=disponible=>({home:{caja:{comprometidoMinor:100,liquidezConciliada:true,disponibleDespuesCompromisosMinor:disponible},asesor:{aptoParaDisponibleHoy:true,disponibleHoyMinor:disponible},verdadFinanciera:{disponibleHoy:{montoMinor:disponible,requiereReconciliacion:false,confianza:"ALTA"}},mes:{flujoRealizadoMinor:900,ingresosMinor:1000,gastosConsumoMinor:100},patrimonio:{netoMinor:500},decisiones:[{prioridad:"BAJA",tipo:"CAJA",titulo:"Consejo anterior",detalle:"Dato observado"}]}});
const respuesta=j=>({ok:true,status:200,headers:{get:()=>"application/json"},json:async()=>j});
function entorno(controlFetch,storage=new Map()){
 const dom=new Map(),$=id=>{if(!dom.has(id)){let contenido="";dom.set(id,{get textContent(){return contenido;},set textContent(v){contenido=String(v);},get innerHTML(){return contenido;},set innerHTML(v){contenido=String(v);},insertAdjacentHTML(_p,v){contenido+=v;},hidden:false,dataset:{},style:{},querySelectorAll:()=>[],value:""});}return dom.get(id);};
 const fixture={"/diagnostico-integridad":{diagnostico:{identidadExistente:true,movimientos:1,deudas:1,cuentas:1}},"/resumen":{resumen:{ingresos:1000,gastos:100,deudaTotal:500}},"/diario?limit=500":{dias:[]},"/patrimonio":{patrimonio:{activosBase:1000,valorInversiones:0,deudas:500,patrimonioNeto:500}},"/prestamos":{prestamos:[]},"/creditos":{creditos:[]},"/notificaciones":{notificaciones:[]},"/gastos/hormiga/resumen":{},"/progreso-economico":{},"/home":home(200)};
 const ctx={token:token(A),window:{crearControlMutacionesPersonales},document:{getElementById:$},sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},atob,crypto:crypto.webcrypto,TextEncoder,Uint8Array,AbortController,setTimeout,Intl,Date,Error,TypeError,JSON,Map,Set,esc:String,explicarBalancePersonal:()=>"Observación",cargarCompromisosCuotas:async()=>{},fetch:async(url,o)=>{const p=url.slice(4),override=await controlFetch?.(p,o);if(override!==undefined)return override;assert.ok(Object.hasOwn(fixture,p),p);return respuesta(fixture[p]);}};
 vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf("const solicitudesEnCurso=new Set();"),src.indexOf("function body(")),ctx);
 vm.runInContext(src.slice(src.indexOf("function invalidarTrasRecuperarDiario()"),src.indexOf("function invalidarIndicadoresFinancieros()")),ctx);
 vm.runInContext(src.slice(src.indexOf("let cargaPanelEnCurso=null;"),src.indexOf("}window.deshacerUltimaCuota=")+1),ctx);
 return{ctx,$,storage,fixture};
}
const patch=id=>({method:"PATCH",headers:{"Idempotency-Key":id},body:JSON.stringify({principalMinor:1200,confirmacion:true})});
test("commit con respuesta perdida no revive Disponible, recarga conserva incertidumbre y reintento usa clave original",async()=>{
 let enviado=0,recibidas=[];const vieja=defer(),homeSolicitado=defer();let primera=true;
 const f=entorno(async(p,o)=>{if(p==="/home"&&primera){primera=false;homeSolicitado.resolve();return await vieja.promise;}if(o.method==="PATCH"){recibidas.push(o.headers["Idempotency-Key"]);if(++enviado===1)throw Error("respuesta perdida tras commit");return respuesta({ok:true});}});
 const carga=f.ctx.load();await homeSolicitado.promise;await assert.rejects(f.ctx.api("/prestamos/p",patch("clave_original")),/respuesta perdida/);vieja.resolve(respuesta(home(999)));await carga;
 assert.equal(f.$("hDisponibleHoy").textContent,"No actualizado");f.fixture["/prestamos"]={prestamos:[{_id:"prestamo_propio",direccion:"POR_COBRAR",estado:"ACTIVO",contraparte:"Consulta propia",principalMinor:1000,saldoMinor:500}]};await f.ctx.load();assert.match(f.$("listaPorCobrar").innerHTML,/Consulta propia/);assert.equal(f.$("hDisponibleHoy").textContent,"No actualizado");assert.match(f.$("homeDecisions").textContent,/No hay una recomendación/);
 const recargado=entorno(async(p,o)=>{if(o.method==="PATCH"){recibidas.push(o.headers["Idempotency-Key"]);return respuesta({ok:true});}},f.storage);await recargado.ctx.load();assert.equal(recargado.$("hDisponibleHoy").textContent,"No actualizado");
 await recargado.ctx.api("/prestamos/p",patch("clave_nueva"));assert.deepEqual(recibidas,["clave_original","clave_original"]);recargado.fixture["/home"]=home(100);await recargado.ctx.load();assert.match(recargado.$("hDisponibleHoy").textContent,/100/);
});
test("carga pendiente no absorbe la actualización posterior a confirmar una operación",async()=>{
 const vieja=defer(),solicitado=defer();let primera=true;
 const f=entorno(async(p,o)=>{if(p==="/home"&&primera){primera=false;solicitado.resolve();return await vieja.promise;}if(o.method==="PATCH")return respuesta({ok:true});});
 const carga=f.ctx.load();await solicitado.promise;await f.ctx.api("/prestamos/p",patch("clave_original"));f.fixture["/home"]=home(100);await f.ctx.load();assert.match(f.$("hDisponibleHoy").textContent,/100/);vieja.resolve(respuesta(home(999)));await carga;assert.match(f.$("hDisponibleHoy").textContent,/100/);assert.doesNotMatch(f.$("hDisponibleHoy").textContent,/999/);
});
test("fallo tardío de otra cuenta no invalida disponible de la cuenta actual",async()=>{
 const pendiente=defer(),solicitado=defer();const f=entorno(async(_p,o)=>{if(o.method==="PATCH"){solicitado.resolve();return pendiente.promise;}});
 const escritura=f.ctx.api("/prestamos/p",patch("clave_original"));await solicitado.promise;f.ctx.token=token(B);await f.ctx.load();const actual=f.$("hDisponibleHoy").textContent;pendiente.reject(Error("red"));await assert.rejects(escritura,/sesión cambió/);assert.equal(f.$("hDisponibleHoy").textContent,actual);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);
});
test("evaluación de compra iniciada antes de mutar no reaparece al terminar tarde",async()=>{
 const evaluacion=defer(),solicitada=defer();const f=entorno(async(p,o)=>{if(p==="/gastos/evaluar"){solicitada.resolve();return evaluacion.promise;}if(o.method==="PATCH")return respuesta({ok:true});});
 const a=src.indexOf('$("evaluarCompra").onclick='),b=src.indexOf('$("refresh").onclick=',a);f.ctx.body=x=>({method:"POST",body:JSON.stringify(x)});vm.runInContext(src.slice(a,b),f.ctx);f.$("compraMonto").value="100";
 const consulta=f.$("evaluarCompra").onclick();await solicitada.promise;await f.ctx.api("/prestamos/p",patch("clave_original"));evaluacion.resolve(respuesta({ok:true,evaluacion:{estado:"CABE",mensaje:"Consejo anterior"}}));await consulta;assert.equal(f.$("compraRespuesta").hidden,true);assert.equal(f.$("compraRespuesta").textContent,"");assert.match(f.$("compraEstado").textContent,/No actualizado/);
});

test("HTTP 200 sin confirmación de aplicación permanece incierto y una consulta negativa no lo resuelve",async()=>{
 let confirma=false;const f=entorno(async(p,o)=>{if(p==="/transacciones")return respuesta({mensaje:"respuesta no verificable"});if(p==="/transacciones/confirmar-intento")return respuesta({ok:true,confirmado:confirma});});
 const payload={tipo:"GASTO",montoMinor:1200,externalId:"movimiento_01"};await assert.rejects(f.ctx.api("/transacciones",{method:"POST",body:JSON.stringify(payload)}),/no confirmó/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 await f.ctx.api("/transacciones/confirmar-intento",{method:"POST",body:JSON.stringify(payload)});assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);confirma=true;
 await assert.rejects(f.ctx.api("/transacciones/confirmar-intento",{method:"POST",body:JSON.stringify({...payload,montoMinor:1300})}),e=>e.code==="OPERACION_PERSONAL_NO_CONFIRMADA");assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 await f.ctx.api("/transacciones/confirmar-intento",{method:"POST",body:JSON.stringify(payload)});assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);
});

test("ok=true sin recibo verificable de aprobación no elimina su incertidumbre",async()=>{const f=entorno(async()=>respuesta({ok:true,resultado:{}}));await assert.rejects(f.ctx.api("/captura/"+"a".repeat(24)+"/aprobar",{method:"POST",headers:{"Idempotency-Key":"aprobacion_prueba_01"},body:JSON.stringify({confirmacion:true,versionBorrador:"c".repeat(64)})}),/recibo verificable/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);});

test("ok=true sin recibo de creación vinculante conserva incertidumbre; recibo exacto permite confirmar",async()=>{
 const f=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true,recibo:{confirmado:true}}):undefined),datos={confirmacion:true,direccion:"POR_COBRAR",origenCuentaPorCobrar:"TRABAJO",contraparte:"Ana",principalMinor:100,fechaInicio:"2026-01-01T05:00:00.000Z"},id="prestamo_prueba_0001",op={method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify(datos)};
 await assert.rejects(f.ctx.api("/prestamos",op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const e=entorno(async(_p,o)=>{if(o.method==="POST")return respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,ruta:"/prestamos",metodo:"POST",solicitudId:id,solicitudHuella:require("../../modules/finanzas-personales/services/creacionPrestamoRecuperablePersonal.service").huellaSolicitud(datos),prestamoId:A,hash:"b".repeat(64)}});});
 await e.ctx.api("/prestamos",op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});

test("crédito HTTP 200 sin recibo o con alcance cambiado no resuelve incertidumbre",async()=>{
 const datos={confirmacion:true,saldo:1000},id="credito_prueba_0001",op={method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify(datos)};
 for(const recibo of [undefined,{confirmado:true,certificaEstadoActual:false,ruta:"/prestamos",metodo:"POST",solicitudId:id,solicitudHuella:require("../../modules/finanzas-personales/services/creacionPrestamoRecuperablePersonal.service").huellaSolicitud(datos,"/creditos"),prestamoId:A,hash:"b".repeat(64)}]){const f=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true,recibo}):undefined);await assert.rejects(f.ctx.api("/creditos",op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);}
 const e=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,ruta:"/creditos",metodo:"POST",solicitudId:id,solicitudHuella:require("../../modules/finanzas-personales/services/creacionPrestamoRecuperablePersonal.service").huellaSolicitud(datos,"/creditos"),prestamoId:A,hash:"b".repeat(64)}}):undefined);await e.ctx.api("/creditos",op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});

test("cuenta ok=true sin recibo vinculante no elimina pendiente; recibo exacto sí confirma",async()=>{
 const datos={confirmacion:true,saldoMinor:1000},id="cuenta_prueba_0001",op={method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify(datos)};
 const f=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true}):undefined);await assert.rejects(f.ctx.api("/cuentas",op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const e=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,ruta:"/cuentas",metodo:"POST",solicitudId:id,solicitudHuella:require("../../modules/finanzas-personales/services/creacionCuentaRecuperablePersonal.service").huellaSolicitud(datos),cuentaId:A,hash:"b".repeat(64)}}):undefined);await e.ctx.api("/cuentas",op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});

test("conciliación sin recibo conserva incertidumbre y con recibo vinculado confirma",async()=>{
 const id="b".repeat(24),key="conciliacion_prueba_0001",datos={confirmacion:true,versionCuenta:"c".repeat(64),saldoMinor:100,fecha:"2026-01-01T05:00:00.000Z"},op={method:"POST",headers:{"Idempotency-Key":key},body:JSON.stringify(datos)},path="/cuentas/"+id+"/conciliar";
 const f=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true}):undefined);await assert.rejects(f.ctx.api(path,op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const e=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,metodo:"POST",ruta:path,cuentaId:id,solicitudId:key,solicitudHuella:require("../../modules/finanzas-personales/services/conciliacionCuentaPersonal.service").huellaSolicitud(id,datos),hash:"f".repeat(64)}}):undefined);await e.ctx.api(path,op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});

test("retiro sin recibo no libera incertidumbre; acuse exacto no se confunde con restauración",async()=>{
 const id="a".repeat(24),key="ciclo_cuenta_prueba_0001",datos={confirmacion:true,versionCuenta:"b".repeat(64),motivo:"No uso"},path="/cuentas/"+id+"/retirar",op={method:"POST",headers:{"Idempotency-Key":key},body:JSON.stringify(datos)};
 const f=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true}):undefined);await assert.rejects(f.ctx.api(path,op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const e=entorno(async(_p,o)=>o.method==="POST"?respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,tipo:"RETIRO",metodo:"POST",ruta:path,cuentaId:id,solicitudId:key,solicitudHuella:require("../../modules/finanzas-personales/services/cicloCuentaPersonal.service").huellaSolicitud(id,"RETIRO",datos),hash:"f".repeat(64)}}):undefined);await e.ctx.api(path,op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});

test("detalle patrimonial muestra fuentes declaradas escapadas y se invalida ante fallo sin inventar caja",async()=>{
 let fallar=false;const f=entorno(async p=>{if(fallar&&p==="/patrimonio")throw Error("Inversiones no calculables");});f.ctx.esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 f.fixture["/patrimonio"].patrimonio={activosBase:1000,valorInversiones:120,capitalInvertido:100,resultadoInversiones:20,deudas:500,patrimonioNeto:620,criterioInversiones:"Valores declarados; no disponibles en caja.",inversiones:[{id:A,legacyId:B,nombre:"<img src=x>",clase:"FONDO",fuente:"CANONICA_VINCULADA",valorActualMinor:120,capitalAportadoMinor:100,resultadoDeclaradoMinor:20}]};
 await f.ctx.load();assert.match(f.$("pInversiones").textContent,/120/);assert.match(f.$("detalleInversiones").innerHTML,/&lt;img src=x&gt;/);assert.doesNotMatch(f.$("detalleInversiones").innerHTML,/<img/);assert.match(f.$("detalleInversiones").innerHTML,/CANONICA_VINCULADA/);assert.match(f.$("hDisponibleHoy").textContent,/200/);
 fallar=true;await f.ctx.load();assert.equal(f.$("detalleInversiones").textContent,"No actualizado");assert.equal(f.$("pInversiones").textContent,"No actualizado");assert.equal(f.$("hDisponibleHoy").textContent,"No actualizado");
});

test("alta de activo sin recibo vinculante mantiene incertidumbre; acuse correcto confirma",async()=>{
 const datos={confirmacion:true,nombre:"MOTO",tipo:"VEHICULO",valorActual:100,moneda:"COP",liquido:false,fechaValor:"2026-01-01T05:00:00.000Z"},id="activo_prueba_0001",op={method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify(datos)},f=entorno(async()=>respuesta({ok:true,recibo:{confirmado:true}}));await assert.rejects(f.ctx.api("/activos",op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const e=entorno(async()=>respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,ruta:"/activos",metodo:"POST",activoId:A,solicitudId:id,solicitudHuella:require("../../modules/finanzas-personales/services/creacionActivoRecuperablePersonal.service").huellaSolicitud(datos),hash:"d".repeat(64)}}));await e.ctx.api("/activos",op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});
test("lista de activos muestra originales pendientes de revisión sin sumarlos y escapa su contenido",async()=>{
 const f=entorno();f.ctx.esc=s=>String(s).replaceAll("<","&lt;").replaceAll(">","&gt;");f.fixture["/patrimonio"].patrimonio.activos=[{_id:A,nombre:"<script>",tipo:"VEHICULO",valorMinor:100,liquido:false,creacionSolicitudId:"activo_prueba_0001",fechaValorDeclarado:"2026-01-01T05:00:00.000Z"}];f.fixture["/patrimonio"].patrimonio.activosPreviosPorRevisar=[{id:B,nombre:"Original previo",tipo:"OTRO"}];await f.ctx.load();assert.match(f.$("detalleActivos").innerHTML,/&lt;script&gt;/);assert.doesNotMatch(f.$("detalleActivos").innerHTML,/<script>/);assert.match(f.$("detalleActivos").innerHTML,/no se suma ni se incorpora automáticamente/);assert.match(f.$("detalleActivos").innerHTML,/Declaración con recibo protegido/);
});

test("alta de inversión sin recibo vinculante mantiene incertidumbre; acuse correcto confirma",async()=>{
 const datos={confirmacion:true,nombre:"FONDO",clase:"FONDO",capitalAportado:100,valorActual:120,moneda:"COP",liquidezDias:null,riesgoDeclarado:"NO_CLASIFICADO",fechaValor:"2026-01-01T05:00:00.000Z"},id="inversion_prueba_0001",op={method:"POST",headers:{"Idempotency-Key":id},body:JSON.stringify(datos)},f=entorno(async()=>respuesta({ok:true,recibo:{confirmado:true}}));await assert.rejects(f.ctx.api("/inversiones",op),/recibo vinculante/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const e=entorno(async()=>respuesta({ok:true,recibo:{confirmado:true,certificaEstadoActual:false,ruta:"/inversiones",metodo:"POST",inversionId:A,solicitudId:id,solicitudHuella:require("../../modules/finanzas-personales/services/creacionInversionRecuperablePersonal.service").huellaSolicitud(datos),hash:"d".repeat(64)}}));await e.ctx.api("/inversiones",op);assert.equal(e.ctx.api.estadoFinanciero().bloqueada,false);
});

test("inicio confirmado aparece mientras el historial sigue pendiente sin duplicar consulta home",async()=>{
 const historial=defer(),solicitado=defer();let homes=0;const f=entorno(async p=>{if(p==="/home")homes++;if(p==="/diario?limit=500"){solicitado.resolve();return await historial.promise;}});const carga=f.ctx.load();await solicitado.promise;await new Promise(r=>setImmediate(r));assert.match(f.$("hDisponibleHoy").textContent,/200/);assert.equal(homes,1);historial.resolve(respuesta({dias:[]}));await carga;
});
test("inicio no se pinta antes de comprobar identidad; fallo de integridad no autoriza gasto",async()=>{
 const diagnostico=defer(),solicitado=defer(),f=entorno(async p=>{if(p==="/diagnostico-integridad"){solicitado.resolve();return await diagnostico.promise;}});const carga=f.ctx.load();await solicitado.promise;await new Promise(r=>setImmediate(r));assert.equal(f.$("hDisponibleHoy").textContent,"No actualizado");diagnostico.resolve(respuesta({diagnostico:{identidadExistente:false}}));await carga;assert.equal(f.$("hDisponibleHoy").textContent,"No actualizado");
});

const consultar=pregunta=>({method:"POST",body:JSON.stringify({pregunta})});
function formulario(f){vm.runInContext(src.slice(src.indexOf('$("ask").onsubmit=async e=>'),src.indexOf(';function chatBubble')),f.ctx);f.ctx.body=x=>({method:"POST",body:JSON.stringify(x)});return pregunta=>{f.$("question").value=pregunta;return f.$("ask").onsubmit({preventDefault(){}});};}
test("fallos de consulta no generan pendiente monetario ni cambian la revisión y permiten reintentar",async()=>{
 let enviados=0;const f=entorno(async p=>{if(p==="/consulta"){if(++enviados===1)throw Error("red");return respuesta({ok:true,resultado:{respuesta:"Consulta vigente"}});}}),antes=f.ctx.api.estadoFinanciero();await assert.rejects(f.ctx.api("/consulta",consultar("Disponible Hoy")),/red/);assert.deepEqual(f.ctx.api.estadoFinanciero(),antes);assert.equal(f.storage.size,0);await f.ctx.api("/consulta",consultar("Disponible Hoy"));assert.equal(enviados,2);assert.equal(f.storage.size,0);assert.deepEqual(f.ctx.api.estadoFinanciero(),antes);
 const g=entorno(async p=>p==="/consulta"?{...respuesta({ok:false,error:"No disponible"}),ok:false,status:503}:undefined);await assert.rejects(g.ctx.api("/consulta",consultar("Disponible Hoy")),/No disponible/);assert.equal(g.ctx.api.estadoFinanciero().bloqueada,false);assert.equal(g.storage.size,0);
});
test("consulta no se envía ni resuelve pendientes financieros reales o registro corrupto",async()=>{
 let consultas=0;const f=entorno(async(p,o)=>{if(p==="/consulta"){consultas++;return respuesta({ok:true,resultado:{respuesta:"Consejo"}});}if(o.method==="PATCH")throw Error("commit sin respuesta");});await assert.rejects(f.ctx.api("/prestamos/p",patch("clave_real")));const antes=JSON.stringify([...f.storage]);await assert.rejects(f.ctx.api("/consulta",consultar("Disponible Hoy")),/pendientes/);assert.equal(consultas,0);assert.equal(JSON.stringify([...f.storage]),antes);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);
 const storage=new Map([["gruk.fp.operacionesPendientes.v81:"+A,"corrupto"]]),g=entorno(async()=>assert.fail("no enviar"),storage);await assert.rejects(g.ctx.api("/consulta",consultar("Disponible Hoy")),/pendientes/);assert.equal(storage.values().next().value,"corrupto");
});
test("respuesta conversacional anterior a una mutación se rechaza aun cuando la escritura ya confirmó",async()=>{
 const vieja=defer(),enviada=defer(),f=entorno(async(p,o)=>{if(p==="/consulta"){enviada.resolve();return vieja.promise;}if(o.method==="PATCH")return respuesta({ok:true});});const consulta=f.ctx.api("/consulta",consultar("Disponible Hoy"));await enviada.promise;await f.ctx.api("/prestamos/p",patch("clave_real"));vieja.resolve(respuesta({ok:true,resultado:{respuesta:"Cupo anterior"}}));await assert.rejects(consulta,e=>e.code==="CONSULTA_FINANCIERA_DESACTUALIZADA");assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);assert.equal(JSON.stringify([...f.storage]).includes("sin_clave"),false);
});
test("formulario solo muestra la última pregunta y no interpreta HTML de la respuesta",async()=>{
 const vieja=defer(),enviada=defer();let n=0;const f=entorno(async p=>{if(p==="/consulta"){if(++n===1){enviada.resolve();return vieja.promise;}return respuesta({ok:true,resultado:{respuesta:"<img src=x> Respuesta nueva"}});}}),preguntar=formulario(f);const a=preguntar("primera");await enviada.promise;await preguntar("segunda");assert.equal(f.$("answer").textContent,"<img src=x> Respuesta nueva");vieja.resolve(respuesta({ok:true,resultado:{respuesta:"Respuesta vieja"}}));await a;assert.equal(f.$("answer").textContent,"<img src=x> Respuesta nueva");
});
test("error tardío, cambio de sesión y ocultar panel no reemplazan consejo vigente",async()=>{
 const vieja=defer(),enviada=defer();let n=0;const f=entorno(async p=>{if(p==="/consulta"){if(++n===1){enviada.resolve();return vieja.promise;}return respuesta({ok:true,resultado:{respuesta:"Consejo B"}});}}),preguntar=formulario(f);const a=preguntar("de A");await enviada.promise;f.ctx.token=token(B);await preguntar("de B");vieja.reject(Error("Fallo A"));await a;assert.equal(f.$("answer").textContent,"Consejo B");
 const tardia=defer(),lista=defer(),g=entorno(async p=>{if(p==="/consulta"){lista.resolve();return tardia.promise;}}),preguntarG=formulario(g),b=preguntarG("pregunta");await lista.promise;g.$("app").hidden=true;tardia.resolve(respuesta({ok:true,resultado:{respuesta:"No mostrar"}}));await b;assert.notEqual(g.$("answer").textContent,"No mostrar");
});
test("mutación retira consejo visible y descarta consulta anterior; respuesta inválida no se muestra",async()=>{
 const vieja=defer(),enviada=defer(),f=entorno(async(p,o)=>{if(p==="/consulta"){enviada.resolve();return vieja.promise;}if(o.method==="PATCH")return respuesta({ok:true});}),preguntar=formulario(f);const a=preguntar("Disponible Hoy");await enviada.promise;await f.ctx.api("/prestamos/p",patch("clave_real"));assert.match(f.$("answer").textContent,/No actualizado/);vieja.resolve(respuesta({ok:true,resultado:{respuesta:"Cupo anterior"}}));await a;assert.match(f.$("answer").textContent,/No actualizado/);
 for(const resultado of [{}, {respuesta:1}, {respuesta:" "}]){const g=entorno(async p=>p==="/consulta"?respuesta({ok:true,resultado}):undefined);await formulario(g)("pregunta");assert.match(g.$("answer").textContent,/No pude verificar/);assert.equal(g.ctx.api.estadoFinanciero().bloqueada,false);}
});
test("cerrar y volver con el mismo token no recibe errores ni respuestas de la vista anterior",async()=>{
 const vieja=defer(),enviada=defer(),f=entorno(async p=>{if(p==="/consulta"){enviada.resolve();return vieja.promise;}}),preguntar=formulario(f);f.ctx.limpiarIntentoManual=()=>{};f.ctx.socket=null;f.ctx.localStorage={removeItem(){}};
 const a=preguntar("pregunta previa");await enviada.promise;const sesion=f.ctx.token;f.ctx.clearToken();f.ctx.token=sesion;f.$("answer").textContent="Vista nueva";vieja.resolve(respuesta({ok:true,resultado:{respuesta:"Consejo previo"}}));await a;assert.equal(f.$("answer").textContent,"Vista nueva");assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);
});
test("copilot perdido o rechazado no crea pendiente monetario y permite otra consulta",async()=>{let n=0;const f=entorno(async p=>{if(p==="/copilot"){if(++n===1)throw Error("chat perdido");return respuesta({ok:true,resultado:{clase:"INTENCION",requiereAprobacion:false,mensaje:"Vista previa"}});}});const o={method:"POST",body:JSON.stringify({texto:"me pagan el 15 de cada mes"})};await assert.rejects(f.ctx.api("/copilot",o),/chat perdido/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);assert.equal(f.storage.size,0);assert.equal((await f.ctx.api("/copilot",o)).resultado.mensaje,"Vista previa");assert.equal(f.storage.size,0);});
test("copilot respeta pagos inciertos y descarta consejo si cambian los datos durante el chat",async()=>{const chat=defer(),inicio=defer();let n=0;const f=entorno(async(p,o)=>{if(p==="/copilot"){n++;inicio.resolve();return chat.promise;}if(o.method==="PATCH")throw Error("commit perdido");});const o={method:"POST",body:JSON.stringify({texto:"¿puedo comprar?"})},consulta=f.ctx.api("/copilot",o);await inicio.promise;await assert.rejects(f.ctx.api("/prestamos/p",patch("copilot_pago")),/commit perdido/);const almacen=JSON.stringify([...f.storage]);chat.resolve(respuesta({ok:true,resultado:{mensaje:"Consejo viejo"}}));await assert.rejects(consulta,/datos cambiaron/);await assert.rejects(f.ctx.api("/copilot",o),/pendientes/);assert.equal(n,1);assert.equal(JSON.stringify([...f.storage]),almacen);});

test("GET y asesoría en vuelo anteriores a recuperación se descartan sin crear mutaciones inciertas",async()=>{for(const ruta of ["/prestamos","/inversiones/inteligencia"]){const vieja=defer(),enviada=defer(),f=entorno(async p=>{if(p===ruta){enviada.resolve();return vieja.promise;}}),antes=JSON.stringify([...f.storage]),r=f.ctx.api(ruta,ruta==="/prestamos"?{}:{method:"POST",body:JSON.stringify({capitalMinor:100})});await enviada.promise;f.ctx.invalidarTrasRecuperarDiario();vieja.resolve(respuesta({ok:true,resultado:{respuesta:"Dato anterior"}}));await assert.rejects(r,e=>e.code==="LECTURA_ANTES_RECUPERACION");assert.equal(JSON.stringify([...f.storage]),antes);}});
test("diario recuperado pendiente bloquea gasto e inversión antes de llamar al servidor",async()=>{let llamadas=0;const f=entorno(async()=>{llamadas++;return respuesta({ok:true});});f.ctx.diarioManualPersonal={tienePendientes:()=>true};for(const ruta of ["/gastos/evaluar","/inversiones/inteligencia"])await assert.rejects(f.ctx.api(ruta,{method:"POST",body:JSON.stringify({montoMinor:100})}),/pendientes/);assert.equal(llamadas,0);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);});
test("clasificar inversión como consulta no borra incertidumbres conservadas por versiones anteriores",async()=>{const storage=new Map([["gruk.fp.operacionesPendientes.v81:"+A,JSON.stringify([{id:"sin_clave_historica",huella:"d".repeat(64),tipo:"sin_clave"}])]]),antes=JSON.stringify([...storage]),f=entorno(async()=>assert.fail("Consulta bloqueada no debe enviarse"),storage);await assert.rejects(f.ctx.api("/inversiones/inteligencia",{method:"POST",body:JSON.stringify({capitalMinor:100})}),/pendientes/);assert.equal(JSON.stringify([...storage]),antes);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,true);});

test("invalidar panel y cancelar sesión retiran análisis y descartan compra pendiente con código real",async()=>{
 for(const accion of ["invalidarAutorizacionDisponible","cancelarSolicitudes","load"]){
  const espera=defer(),f=entorno(async p=>p==="/gastos/evaluar"?espera.promise:undefined);
  const a=src.indexOf('$("evaluarCompra").onclick='),b=src.indexOf('function datosMovimientoManual',a);f.ctx.body=x=>({method:"POST",body:JSON.stringify(x)});vm.runInContext(src.slice(a,b),f.ctx);
  f.$("compraMonto").value="100";const pendiente=f.$("evaluarCompra").onclick();const actualizacion=f.ctx[accion]();
  assert.equal(f.$("evaluarCompra").disabled,false);assert.equal(f.$("compraRespuesta").hidden,true);
  espera.resolve(respuesta({ok:true,evaluacion:{estado:"CABE",mensaje:"Anterior"}}));await pendiente;await actualizacion;
  assert.equal(f.$("compraRespuesta").hidden,true);assert.equal(f.$("compraRespuesta").textContent,"");
 }
});

test("aviso C3 bloqueado sobrevive final de load real iniciado antes de preguntar",async()=>{
 const homeViejo=defer(),inicio=defer();let retener=true,consultas=0;const f=entorno(async(p,o)=>{if(p==="/consulta")consultas++;if(o.method==="PATCH")throw Error("respuesta perdida");if(p==="/home"&&retener){retener=false;inicio.resolve();return homeViejo.promise;}});
 await assert.rejects(f.ctx.api("/prestamos/p",patch("c3_pendiente_original")));const originales=JSON.stringify([...f.storage]),carga=f.ctx.load();await inicio.promise;await formulario(f)("¿Puedo gastar hoy?");assert.match(f.$("answer").textContent,/Hay operaciones financieras pendientes/);homeViejo.resolve(respuesta(home(999)));await carga;
 assert.match(f.$("answer").textContent,/Hay operaciones financieras pendientes/);assert.equal(consultas,0);assert.equal(JSON.stringify([...f.storage]),originales);assert.equal(f.$("hDisponibleHoy").textContent,"No actualizado");
});
test("invalidar después de pregunta bloqueada mantiene aviso, nunca consejo anterior",async()=>{let consultas=0;const f=entorno(async(p,o)=>{if(p==="/consulta")consultas++;if(o.method==="PATCH")throw Error("perdida");});await assert.rejects(f.ctx.api("/prestamos/p",patch("c3_aviso_01")));await formulario(f)("¿Puedo gastar hoy?");const antes=JSON.stringify([...f.storage]);for(let i=0;i<3;i++){f.ctx.invalidarAutorizacionDisponible();assert.match(f.$("answer").textContent,/Hay operaciones financieras pendientes/);}assert.equal(consultas,0);assert.equal(JSON.stringify([...f.storage]),antes);});
test("aviso deriva de control actual: otra cuenta o pendiente confirmado retira aviso anterior",async()=>{const f=entorno(async(_p,o)=>{if(o.method==="PATCH")throw Error("perdida");});await assert.rejects(f.ctx.api("/prestamos/p",patch("c3_aviso_02")));await formulario(f)("¿Puedo gastar hoy?");f.ctx.token=token(B);f.ctx.invalidarAutorizacionDisponible();assert.match(f.$("answer").textContent,/No actualizado/);assert.doesNotMatch(f.$("answer").textContent,/Hay operaciones/);assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);});
test("confirmación posterior del mismo dueño no conserva bloqueo visual antiguo",async()=>{let perder=true;const f=entorno(async(_p,o)=>{if(o.method==="PATCH"){if(perder){perder=false;throw Error("respuesta perdida");}return respuesta({ok:true});}});await assert.rejects(f.ctx.api("/prestamos/p",patch("c3_confirmacion_01")));await formulario(f)("¿Puedo gastar hoy?");assert.match(f.$("answer").textContent,/Hay operaciones/);await f.ctx.api("/prestamos/p",patch("c3_confirmacion_01"));assert.equal(f.ctx.api.estadoFinanciero().bloqueada,false);f.ctx.invalidarAutorizacionDisponible();assert.match(f.$("answer").textContent,/No actualizado/);assert.doesNotMatch(f.$("answer").textContent,/Hay operaciones/);});
