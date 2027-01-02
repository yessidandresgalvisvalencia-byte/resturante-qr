"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{verificarDetalleCompromisos:verificar,MAX_COMPROMISOS}=require("../../modules/finanzas-personales/services/detalleCompromisosVerificablePersonal.service"),D=require("../../modules/finanzas-personales/services/disponibleConversacionalPersonal.service"),G=require("../../modules/finanzas-personales/services/gastoInteligentePersonal.service"),H=require("../../modules/finanzas-personales/services/homePersonal.service"),fixture=require("./helpers/homeVerificadoFixture");
const desde=new Date("2026-12-03T12:00:00Z"),hasta=new Date("2026-12-05T17:00:00Z"),fila=(montoMinor=10,fecha=new Date(+desde))=>({concepto:"Arriendo",montoMinor,fecha}),args=(compromisos=[fila()],totalMinor=10)=>({compromisos,totalMinor,desde,hasta});
function panel(){return fixture(desde,{gastosFijosAntesProximoIngresoMinor:10,compromisosAntesProximoIngreso:[fila()],proximoIngreso:{fecha:hasta,montoMinor:1000000}});}
test("detalle vacío solo acredita total cero y no altera el snapshot",()=>{
 assert.equal(verificar(args([],0)),true);assert.equal(verificar(args([],1)),false);assert.equal(verificar(args(undefined,0)),false);
 const p=panel(),foto=structuredClone(p);assert.equal(D.validar(p,desde).autorizado,true);assert.deepEqual(p,foto);
});
test("detalle suma con BigInt hasta el máximo entero seguro y rechaza exceso",()=>{
 const max=Number.MAX_SAFE_INTEGER;assert.equal(verificar(args([fila(max-1),fila(1)],max)),true);assert.equal(verificar(args([fila(max),fila(1)],max)),false);assert.equal(verificar(args([fila(max-2),fila(1)],max)),false);
 // Nombres e importes iguales no permiten presumir duplicados ni descartar obligaciones.
 assert.equal(verificar(args([fila(),fila()],20)),true);
});
test("cada fecha es un instante dentro de corte inclusivo e ingreso exclusivo",()=>{
 assert.equal(verificar(args([fila(10,new Date(+desde))])),true);assert.equal(verificar(args([fila(10,new Date(+hasta-1))])),true);
 for(const f of [new Date(+desde-1),hasta,new Date(+hasta+1),"2026-12-04T12:00:00","2026-02-30",null,0,[],new Date(NaN)])assert.equal(verificar(args([fila(10,f)])),false,String(f));
 assert.equal(verificar({...args(),desde:hasta,hasta:desde}),false);
});
test("mismo día de ingreso con hora anterior es compromiso; fecha civil usa medianoche Bogotá",()=>{
 assert.equal(verificar(args([fila(10,"2026-12-05T08:00:00-05:00")])),true);assert.equal(verificar(args([fila(10,"2026-12-05")])),true);
 assert.equal(verificar(args([fila(10,"2026-12-03")])),false);
});
test("detalle no acepta importes coercibles ni etiquetas vacías",()=>{
 for(const m of [0,-1,0.1,"10",null,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(verificar(args([fila(m)])),false);
 for(const c of [null,[],{}, {...fila(),concepto:" "},{...fila(),concepto:null}])assert.equal(verificar(args([c])),false);
 for(const total of [-1,0.1,"10",null,NaN])assert.equal(verificar(args([fila()],total)),false);
 const hueco=Array(1);assert.equal(verificar(args(hueco,0)),false);
});
test("detalle acotado acepta todos los registros hasta el límite y nunca autoriza prefijo",()=>{
 const lista=Array.from({length:MAX_COMPROMISOS},()=>fila(1));assert.equal(verificar(args(lista,MAX_COMPROMISOS)),true);lista.push(fila(1));assert.equal(verificar(args(lista,MAX_COMPROMISOS+1)),false);
});
test("flag de aptitud, fórmula y total coincidentes no sustituyen el detalle",()=>{
 for(const cambiar of [p=>delete p.asesor.compromisosAntesProximoIngreso,p=>p.asesor.compromisosAntesProximoIngreso=[],p=>p.asesor.compromisosAntesProximoIngreso.push(fila()),p=>p.asesor.compromisosAntesProximoIngreso[0].montoMinor++,p=>p.asesor.compromisosAntesProximoIngreso[0].fecha=hasta]){
  const p=panel();cambiar(p);const v=D.validar(p,desde);assert.equal(v.autorizado,false);assert.equal(v.codigo,"COMPROMISOS_NO_VERIFICABLES");const r=D.presentar(v);assert.equal(r.datos.disponibleHoyMinor,null);assert.equal(r.datos.aptoParaDisponibleHoy,false);assert.doesNotMatch(r.respuesta,/\$|Arriendo/);
 }
});
test("compra con detalle inválido no presenta impacto, métodos ni cupo alternativo",async()=>{
 const previo=H.obtener;try{for(const detalle of [undefined,[],[fila(9)],[fila(10,hasta)]]){H.obtener=async()=>{const p=panel();p.asesor.compromisosAntesProximoIngreso=detalle;return p;};const r=await G.evaluar("ensayo",{montoMinor:1},{ahora:desde});assert.equal(r.estado,"FALTAN_DATOS");assert.deepEqual(Object.keys(r).sort(),["estado","mensaje"]);}}finally{H.obtener=previo;}
});
test("compra válida conserva Disponible Hoy y no vuelve a restar los compromisos",async()=>{
 const previo=H.obtener,p=panel(),foto=structuredClone(p);try{H.obtener=async()=>p;const r=await G.evaluar("ensayo",{montoMinor:100},{ahora:desde});assert.equal(r.estado,"CABE");assert.equal(r.restanteMinor,p.asesor.disponibleHoyMinor-100);assert.deepEqual(p,foto);}finally{H.obtener=previo;}
});
test("todos los asesores compartidos bloquean el detalle incoherente",()=>{
 const p=panel();p.asesor.compromisosAntesProximoIngreso=[];
 const O=require("../../modules/finanzas-personales/services/obligacionesPersonal.service"),M=require("../../modules/finanzas-personales/services/masterAsesorPersonal.service");
 const r=O.evaluarEstado(p,{montoMinor:1},desde);assert.equal(r.estado,"FALTAN_DATOS");assert.equal(r.calculo,null);assert.equal(r.recomendacion,null);assert.equal(M.estadoConocido(p,desde).disponible,null);
});
test("alerta incluye vencimiento anterior a la hora del ingreso en su mismo día",()=>{
 const r=G.alertarVencimientoProximo({compromisos:[fila(10,"2026-12-05T08:00:00-05:00")],fechaIngreso:hasta,ahora:desde});assert.equal(r.diasRestantes,2);assert.equal(r.montoMinor,10);
});
test("alerta no reintroduce un vencimiento pasado del mismo día ni el instante del ingreso",()=>{
 for(const f of [new Date(+desde-1),hasta])assert.equal(G.alertarVencimientoProximo({compromisos:[fila(10,f)],fechaIngreso:hasta,ahora:desde}),null);
 const r=G.alertarVencimientoProximo({compromisos:[fila(10,desde)],fechaIngreso:hasta,ahora:desde});assert.equal(r.diasRestantes,0);
});
