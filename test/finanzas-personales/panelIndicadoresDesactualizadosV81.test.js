"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const codigo=fs.readFileSync(path.join(__dirname,"../../public/finanzas-personales.js"),"utf8");
function panelSimulado(api){
 const vm=require("node:vm"),elementos=new Map();
 const $=id=>{
  if(!elementos.has(id))elementos.set(id,{textContent:"Anterior",innerHTML:"Anterior",hidden:false,dataset:{},
   style:{},querySelectorAll:()=>[],value:"Borrador pendiente"});
  return elementos.get(id);
 };
 $("hDisponibleHoy").textContent="$500.000";$("hDisponible").textContent="$600.000";
 $("hPatrimonio").textContent="$800.000";$("homeDecisions").textContent="Puedes gastar";
 const contexto=vm.createContext({$,api,token:"sesion-uno",revisionSesionPersonal:1,cargaPanelEnCurso:null,tokenCargaPanel:null,
  window:{grukExplain:()=>{$("metricExplanation").hidden=false;}},Date,Error,money:String,esc:String,
  explicarBalancePersonal:()=>"Balance de prueba",cargarCompromisosCuotas:async()=>{}});
 const inicio=codigo.indexOf("function invalidarAutorizacionDisponible()");
 const fin=codigo.indexOf("function invalidarIndicadoresFinancieros()",inicio);
 vm.runInContext(codigo.slice(inicio,fin),contexto);
 const inicioCarga=codigo.indexOf("async function load(){"),finCarga=codigo.indexOf("}window.deshacerUltimaCuota=",inicioCarga);
 assert.ok(inicio>0&&fin>inicio&&inicioCarga>0&&finCarga>inicioCarga);
 vm.runInContext(codigo.slice(codigo.indexOf("function notificarCambioPanelPersonal()"),finCarga+1),contexto);
 return {$,contexto};
}
function respuestasPanelConCuota(cuota,avisar){
 return async ruta=>{
  if(ruta.startsWith("/prestamos/")&&ruta.endsWith("/cuotas")){avisar();return cuota;}
  const respuestas={
   "/diagnostico-integridad":{diagnostico:{identidadExistente:true,movimientos:1,deudas:1,cuentas:1}},
   "/resumen":{resumen:{ingresos:1000,gastos:100,deudaTotal:500}},
   "/diario?limit=500":{dias:[{fecha:"2026-10-29",balance:900,movimientos:[{_id:"movimiento-anterior",
    tipo:"GASTO",concepto:"Movimiento de cuenta anterior",categoria:"OTROS",monto:100}]}]},
   "/patrimonio":{patrimonio:{activosBase:1000,valorInversiones:0,deudas:500,patrimonioNeto:500}},
   "/prestamos":{prestamos:[{_id:"507f1f77bcf86cd799439012",direccion:"POR_PAGAR",estado:"ACTIVO",
    concepto:"Deuda de cuenta anterior",principalMinor:1000,saldoMinor:500,cuotaMinor:100,tasaMensualPct:0}]},
   "/home":{home:{caja:{comprometidoMinor:100},mes:{flujoRealizadoMinor:900,ingresosMinor:1000,gastosConsumoMinor:100},
    patrimonio:{netoMinor:500},decisiones:[]}},
   "/notificaciones":{notificaciones:[]},"/creditos":{creditos:[]},"/progreso-economico":{},
   "/gastos/hormiga/resumen":{}
  };
  assert.ok(Object.hasOwn(respuestas,ruta),"Ruta simulada inesperada: "+ruta);
  return respuestas[ruta];
 };
}
for(const cambio of ["usuario","logout","oculto","error-de-usuario","sin-cambio"]){
 test("cuotas tardías: "+cambio+" respeta la sesión antes de dibujar préstamos e historial",async()=>{
  let resolver,rechazar,avisar;
  const cuota=new Promise((resolve,reject)=>{resolver=resolve;rechazar=reject;});
  const solicitada=new Promise(resolve=>{avisar=resolve;});
  const {$,contexto}=panelSimulado(respuestasPanelConCuota(cuota,avisar)),carga=contexto.load();
  await Promise.race([solicitada,carga.then(()=>{throw Error("No alcanzó la consulta de cuotas: "+$("live").textContent);})]);
  const ids=["listaPorCobrar","listaPorPagar","listaPrestamosPagados","diario"];
  for(const id of ids)$(id).innerHTML="Contenido actual protegido";
  if(cambio==="usuario"||cambio==="error-de-usuario")contexto.token="sesion-dos";
  if(cambio==="logout")contexto.token=null;
  if(cambio==="oculto")$("app").hidden=true;
  if(cambio==="error-de-usuario")rechazar(Error("Fallo tardío de cuota"));
  else resolver({cuotasPagadas:[],proximaCuota:1});
  await carga;
  if(cambio==="sin-cambio"){
   assert.match($("listaPorPagar").innerHTML,/Deuda de cuenta anterior/);
   assert.match($("diario").innerHTML,/Movimiento de cuenta anterior/);
  }else for(const id of ids)assert.equal($(id).innerHTML,"Contenido actual protegido",id);
 });
}
test("una actualización pendiente retira el monto autorizado y un fallo no lo restaura",async()=>{
 let rechazar;const pendiente=new Promise((_,reject)=>{rechazar=reject;});
 const {$,contexto}=panelSimulado(()=>pendiente);
 const carga=contexto.load();
 assert.equal($("hDisponibleHoy").textContent,"No actualizado");
 assert.equal($("hDisponible").textContent,"No actualizado");
 assert.equal($("hPatrimonio").textContent,"$800.000");
 assert.equal($("captureText").value,"Borrador pendiente");
 contexto.window.grukExplain("disponibleHoy");assert.equal($("metricExplanation").hidden,true);
 rechazar(Object.assign(Error("Consulta incompleta"),{statusCode:422}));await carga;
 assert.equal($("hDisponibleHoy").textContent,"No actualizado");
 assert.match($("homeDecisions").textContent,/No hay una recomendación de gasto confirmada/);
 assert.match($("live").textContent,/Las cifras visibles pueden corresponder a una consulta anterior/);
 assert.equal($("live").dataset.alert,"true");
});
test("una alerta de registros ausentes tampoco conserva la autorización anterior",async()=>{
 const {$,contexto}=panelSimulado(async()=>({diagnostico:{identidadExistente:true,movimientos:0,deudas:0,cuentas:0,
  fechaCreacionCuenta:"2020-01-01T00:00:00.000Z"}}));
 await contexto.load();
 assert.equal($("hDisponibleHoy").textContent,"No actualizado");
 assert.match($("live").textContent,/ALERTA DE INTEGRIDAD/);
 assert.equal($("hPatrimonio").textContent,"$800.000");
});
test("un error tardío de otra sesión no invalida el disponible del usuario actual",async()=>{
 let rechazar;const pendiente=new Promise((_,reject)=>{rechazar=reject;});
 const {$,contexto}=panelSimulado(()=>pendiente),carga=contexto.load();
 contexto.token="sesion-dos";$("hDisponibleHoy").textContent="$250.000";
 $("homeDecisions").textContent="Datos del usuario actual";$("live").textContent="Sesión actual";
 rechazar(Error("Error de sesión anterior"));await carga;
 assert.equal($("hDisponibleHoy").textContent,"$250.000");
 assert.equal($("homeDecisions").textContent,"Datos del usuario actual");
 assert.equal($("live").textContent,"Sesión actual");
});
test("El panel conserva lectura de la misma cuenta y la invalida al cambiar de sesión",()=>{
 assert.match(codigo,/function invalidarIndicadoresFinancieros\(\)/);
 assert.match(codigo,/const ejecucion=\(async\(\)=>\{const liveAlCargar=/);
 assert.doesNotMatch(codigo,/const ejecucion=\(async\(\)=>\{invalidarIndicadoresFinancieros\(\);try\{/);
 assert.match(codigo,/if\(token!==j\.token\)\{cancelarSolicitudes\(\);limpiarIntentoManual\(\);invalidarIndicadoresFinancieros\(\)/);
 const invalidacion=codigo.slice(codigo.indexOf("function invalidarIndicadoresFinancieros()"),codigo.indexOf("let cargaPanelEnCurso="));
 for(const id of ["hDisponibleHoy","hDisponible","hComprometido","hFlujo","hPatrimonio","rIngresos","rGastos","rFlujo","rDeuda","pActivos","pInversiones","pDeudas","pNeto"])assert.ok(invalidacion.includes('"'+id+'"'),"No debe quedar en $0 el indicador "+id);
 for(const id of ["diario","listaPorCobrar","listaPorPagar","listaPrestamosPagados","homeDecisions","compromisosActivos","compromisosArchivados","flujoConciliacion"])assert.ok(invalidacion.includes('"'+id+'"'),"No debe mostrar datos de la sesión anterior: "+id);
 assert.match(codigo,/el\.textContent="No actualizado"/);
 assert.match(codigo,/catch\(e\)\{if\(e\.code==="SESION_CAMBIADA"[\s\S]*?const live=\$\("live"\)/);
 assert.match(codigo,/Las cifras visibles pueden corresponder a una consulta anterior/);
});

test("El panel rechaza indicadores ausentes antes de dibujar cifras financieras",()=>{
 const validacion=codigo.indexOf("const indicadoresObligatorios=");
 const render=codigo.indexOf('$("hComprometido").textContent=money(',validacion);
 assert.ok(validacion>0&&render>validacion,"validación monetaria debe anteceder renderizado");
 const fragmento=codigo.slice(validacion,render);
 for(const campo of ["r.resumen?.ingresos","r.resumen?.gastos","r.resumen?.deudaTotal",
  "home?.caja?.comprometidoMinor","home?.mes?.flujoRealizadoMinor","home?.patrimonio?.netoMinor"])
  assert.ok(fragmento.includes(campo),"indicador sin comprobación: "+campo);
 assert.match(fragmento,/indicadoresObligatorios\.every\(Number\.isSafeInteger\)/);
 assert.match(fragmento,/No se mostrarán como \$0/);
});

test("El formateador de COP nunca inventa $0, no redondea ni pierde precisión",()=>{
 const vm=require("node:vm");
 const inicio=codigo.indexOf("money=n=>{");
 const fin=codigo.indexOf(";async function api",inicio);
 assert.ok(inicio>0&&fin>inicio,"formateador personal presente");
 const money=vm.runInNewContext("("+codigo.slice(inicio,fin)+")",{Intl,Number,NaN});
 assert.match(money(0),/0/);
 assert.match(money(120000),/120/);
 assert.match(money(-5000),/5/);
 for(const valor of [undefined,null,"",false,0.1,1.25,Number.MAX_SAFE_INTEGER+1,"1.5","1e3","NaN",{},Infinity])
  assert.equal(money(valor),"No actualizado",String(valor)+" nunca puede convertirse a pesos");
 assert.match(money("120000"),/120/);
});

test("Cambio de sesión también invalida semáforo, balance y explicación anterior",()=>{
 const inicio=codigo.indexOf("function invalidarIndicadoresFinancieros()");
 const fin=codigo.indexOf("let cargaPanelEnCurso=",inicio);
 const bloque=codigo.slice(inicio,fin);
 for(const id of ["healthPercent","healthLabel","healthArrow","healthBubble","metricExplanation"])
  assert.ok(bloque.includes('$("'+id+'")'),"Debe limpiarse "+id);
 assert.match(bloque,/burbuja\.className="healthBubble neutral"/);
 assert.match(bloque,/Sin datos confirmados/);
 for(const id of ["chatHistory","drafts","histResultados","answer","iiResultado"])assert.ok(bloque.includes('"'+id+'"'),"Debe limpiar información privada visible: "+id);
 for(const id of ["captureText","histQ","histMonto","histDesde","histHasta"])assert.ok(bloque.includes('"'+id+'"'),"Debe limpiar texto del usuario anterior: "+id);
 assert.match(bloque,/el\.replaceChildren\(\)/);
 for(const id of ["homeGreeting","captureMsg","iiMsg","live"])assert.ok(bloque.includes('"'+id+'"'),"Debe limpiar mensajes de la cuenta anterior: "+id);
 assert.match(bloque,/mas\.hidden=true/);
 assert.match(bloque,/el\.dataset\.alert="false"/);
 assert.match(codigo,/function clearToken\(\)[\s\S]*?invalidarIndicadoresFinancieros\(\)/);
});
test("load real invalida visor de avisos antes de esperar y mantiene cifras retiradas ante fallo",async()=>{
 const {crearVisorAvisosPersonal}=require("../../public/finanzas-personales-avisos");let rechazar;const espera=new Promise((_,j)=>rechazar=j),panel=panelSimulado(()=>espera),lista={hijos:[],replaceChildren(){this.hijos=[];},appendChild(x){this.hijos.push(x);}},mas={},estado={};
 const visor=crearVisorAvisosPersonal({lista,mas,estado,documento:{createElement:()=>({textContent:""})},sesion:()=>({token:panel.contexto.token,revision:1,visible:!panel.$("app").hidden}),api:()=>espera});panel.contexto.visorAvisosPersonal=visor;
 visor.recibir({version:"FP_NOTIFICACIONES_OBSERVADAS_V1",hayMas:true,cursorSiguiente:"111111111111111111111111",notificaciones:[{titulo:"Cobro",mensaje:"$25000"}]});assert.equal(lista.hijos.length,1);
 const carga=panel.contexto.load();assert.equal(lista.hijos.length,0);assert.equal(mas.disabled,true);assert.match(estado.textContent,/Verificando/);rechazar(Error("Fallo de lectura"));await carga;assert.equal(lista.hijos.length,0);assert.equal(mas.disabled,true);assert.match(estado.textContent,/no actualizados/);
});
test("fallo tardío de panel de otra cuenta no invalida avisos nuevos",async()=>{
 let rechazar;const espera=new Promise((_,j)=>rechazar=j),panel=panelSimulado(()=>espera);let fallos=0,pendientes=0;panel.contexto.visorAvisosPersonal={pendiente(){pendientes++;},fallar(){fallos++;}};const carga=panel.contexto.load();assert.equal(pendientes,1);panel.contexto.token="sesion-dos";rechazar(Error("ANTIGUA"));await carga;assert.equal(fallos,0);
});
test("aria-busy permanece activo si finaliza una carga antigua y libera solo la vigente",async()=>{
 let rechazarUno,rechazarDos,actual;const uno=new Promise((_,j)=>rechazarUno=j),dos=new Promise((_,j)=>rechazarDos=j);actual=uno;
 const panel=panelSimulado(()=>actual),atributos={};panel.$("app").setAttribute=(k,v)=>{atributos[k]=v;};
 const primera=panel.contexto.load();assert.equal(atributos["aria-busy"],"true");panel.contexto.token="sesion-dos";actual=dos;const segunda=panel.contexto.load();assert.equal(atributos["aria-busy"],"true");
 rechazarUno(Error("Lectura antigua fallida"));await primera;assert.equal(atributos["aria-busy"],"true");rechazarDos(Error("Lectura vigente fallida"));await segunda;assert.equal(atributos["aria-busy"],"false");assert.match(panel.$("answer").textContent,/No actualizado/);
});

test("ráfaga remota durante una lectura invalida la observación y agrupa una recarga",async()=>{
 let j1,j2,actual,consultas=0;const uno=new Promise((_,j)=>j1=j),dos=new Promise((_,j)=>j2=j);actual=uno;const panel=panelSimulado(r=>{if(r==="/diagnostico-integridad")consultas++;return actual;}),attrs={};panel.$("app").setAttribute=(k,v)=>{attrs[k]=v;};const primera=panel.contexto.load();for(let i=0;i<100;i++)panel.contexto.notificarCambioPanelPersonal();assert.equal(consultas,1);assert.match(panel.$("answer").textContent,/No actualizado/);actual=dos;j1(Error("Primera consulta invalidada"));await primera;assert.equal(consultas,2);assert.equal(attrs["aria-busy"],"true");const segunda=panel.contexto.load();j2(Error("Segunda consulta fallida"));await segunda;assert.equal(consultas,2);assert.equal(attrs["aria-busy"],"false");assert.match(panel.$("hDisponibleHoy").textContent,/No actualizado/);
});
test("recarga remota pendiente no cruza cambio de token, sesión u ocultamiento",async()=>{
 for(const cambio of [p=>{p.contexto.token="otra";},p=>{p.contexto.revisionSesionPersonal++;},p=>{p.$("app").hidden=true;}]){let rechazar,consultas=0;const espera=new Promise((_,j)=>rechazar=j),panel=panelSimulado(r=>{if(r==="/diagnostico-integridad")consultas++;return espera;}),primera=panel.contexto.load();panel.contexto.notificarCambioPanelPersonal();cambio(panel);rechazar(Error("Anterior"));await primera;assert.equal(consultas,1);assert.equal(panel.contexto.load.recargaPendiente,null);}
});
test("evento remoto sin carga inicia una consulta real y conserva fallos seguros",async()=>{
 let rechazar,consultas=0;const espera=new Promise((_,j)=>rechazar=j),panel=panelSimulado(r=>{if(r==="/diagnostico-integridad")consultas++;return espera;});panel.contexto.notificarCambioPanelPersonal();assert.equal(consultas,1);const lectura=panel.contexto.load();rechazar(Error("No disponible"));await lectura;assert.equal(consultas,1);assert.match(panel.$("answer").textContent,/No actualizado/);
});
test("respuesta exitosa anterior al aviso no pinta importes mientras espera la recarga",async()=>{
 let resolver,rechazar,actual,consultas=0;const uno=new Promise(r=>resolver=r),dos=new Promise((_,j)=>rechazar=j),normal=respuestasPanelConCuota(Promise.resolve({cuotas:[]}),()=>{});actual=uno;
 const panel=panelSimulado(r=>{if(r==="/diagnostico-integridad"){consultas++;return actual;}return normal(r);}),primera=panel.contexto.load();panel.contexto.notificarCambioPanelPersonal();actual=dos;resolver({diagnostico:{identidadExistente:true,movimientos:1,deudas:1,cuentas:1}});await primera;assert.equal(consultas,2);assert.equal(panel.$("rIngresos").textContent,"Anterior");assert.match(panel.$("hDisponibleHoy").textContent,/No actualizado/);const segunda=panel.contexto.load();rechazar(Error("Nueva lectura no disponible"));await segunda;assert.equal(panel.$("rIngresos").textContent,"Anterior");
});
