"use strict";
const {performance,monitorEventLoopDelay}=require("node:perf_hooks");
const {crearCpuHilos,hilosSeguros}=require("./cpuHilosBrowserPersonal");
const RESOLUCION_MS=20,AMBITO="PROCESO_NODE_DEL_ENSAYO_SIN_HIJOS",fallo=()=>({version:1,disponible:false,codigo:"RECURSOS_PROCESO_NO_DISPONIBLES",ambito:AMBITO,certificaPruebas:false,autorizaProduccion:false});
const numero=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0,entero=n=>Number.isSafeInteger(n)&&n>=0;
function recursosSeguros(r){
 const exigir=(n,esEntero=false)=>{if(!(esEntero?entero(n):numero(n)))throw Error("Recursos inválidos");return n;};
 if(r?.version!==1||r.disponible!==true||r.ambito!==AMBITO||r.atribuyeCaso!==false||r.incluyeObservador!==true||r.certificaPruebas!==false||r.autorizaProduccion!==false)throw Error("Recursos inválidos");
 const desdeInicioMs=exigir(r.desdeInicioMs),cpu={};for(const k of ["usuarioUs","sistemaUs","totalUs"])cpu[k]=exigir(r.cpu?.[k],true);if(cpu.totalUs!==cpu.usuarioUs+cpu.sistemaUs)throw Error("Recursos inválidos");cpu.nucleosEquivalentes=desdeInicioMs===0&&r.cpu?.nucleosEquivalentes===null?null:exigir(r.cpu?.nucleosEquivalentes);
 const bucle={};for(const k of ["activoMs","ociosoMs","fraccionActiva"])bucle[k]=exigir(r.bucle?.[k]);if(bucle.fraccionActiva>1)throw Error("Recursos inválidos");
 const memoriaActualBytes={};for(const k of ["rss","heapTotal","heapUsed","external","arrayBuffers"])memoriaActualBytes[k]=exigir(r.memoriaActualBytes?.[k],true);
 const muestras=exigir(r.retrasoBucleMs?.muestras,true);if(r.retrasoBucleMs?.resolucionMs!==RESOLUCION_MS)throw Error("Recursos inválidos");const retrasoBucleMs={muestras,resolucionMs:RESOLUCION_MS};for(const k of ["minimo","maximo","media","p50","p95","p99"]){const n=r.retrasoBucleMs[k];if(muestras===0&&n!==null)throw Error("Recursos inválidos");retrasoBucleMs[k]=muestras===0?null:exigir(n);}
 const hilos=r.hilosCpu===undefined?{}:{hilosCpu:hilosSeguros(r.hilosCpu)};
 return{version:1,disponible:true,ambito:AMBITO,desdeInicioMs,cpu,bucle,memoriaActualBytes,retrasoBucleMs,...hilos,atribuyeCaso:false,incluyeObservador:true,certificaPruebas:false,autorizaProduccion:false};
}
function crearRecursosProceso({ahora=()=>performance.now(),cpu=()=>process.cpuUsage(),memoria=()=>process.memoryUsage(),bucle=()=>performance.eventLoopUtilization(),crearHistograma=()=>monitorEventLoopDelay({resolution:RESOLUCION_MS}),hilos=process.env.FP_BROWSER_HILOS_DIAGNOSTICO==="1"?crearCpuHilos():null}={}){
 if([ahora,cpu,memoria,bucle,crearHistograma].some(f=>typeof f!=="function"))throw TypeError("Configuración de recursos inválida");
 if(hilos!==null&&(typeof hilos?.leer!=="function"||typeof hilos?.cerrar!=="function"))throw TypeError("Observador de hilos inválido");
 let h,inicio,baseCpu,baseBucle,ultimoMs=0,ultimoCpu={user:0,system:0},ultimoBucle={active:0,idle:0},fallida=false,cerrado=false,histCerrado=false;
 function validarCpu(x){if(!x||!entero(x.user)||!entero(x.system))throw Error();return{user:x.user,system:x.system};}
 function validarBucle(x){if(!x||!numero(x.active)||!numero(x.idle))throw Error();return{active:x.active,idle:x.idle};}
 function deshabilitar(){if(histCerrado)return;histCerrado=true;try{h?.disable();}catch{fallida=true;}try{if(hilos?.cerrar()===false)throw Error();}catch{fallida=true;}}
 try{inicio=ahora();if(!numero(inicio))throw Error();baseCpu=validarCpu(cpu());baseBucle=validarBucle(bucle());h=crearHistograma();if(!h||typeof h.enable!=="function"||typeof h.disable!=="function"||typeof h.percentile!=="function")throw Error();h.enable();}catch{fallida=true;deshabilitar();}
 function leer(){
  if(cerrado)return{...fallo(),codigo:"OBSERVADOR_RECURSOS_CERRADO"};if(fallida)return fallo();
  try{
   const ms=ahora()-inicio,c=validarCpu(cpu()),b=validarBucle(bucle()),m=memoria();if(!numero(ms)||ms<ultimoMs)throw Error();
   const user=c.user-baseCpu.user,system=c.system-baseCpu.system,active=b.active-baseBucle.active,idle=b.idle-baseBucle.idle,total=user+system;
   if(!entero(user)||!entero(system)||!entero(total)||user<ultimoCpu.user||system<ultimoCpu.system||!numero(active)||!numero(idle)||active<ultimoBucle.active||idle<ultimoBucle.idle||!numero(active+idle))throw Error();
   const memoriaActualBytes={};for(const k of ["rss","heapTotal","heapUsed","external","arrayBuffers"]){if(!m||!entero(m[k]))throw Error();memoriaActualBytes[k]=m[k];}
   if(!entero(h.count))throw Error();const retrasoBucleMs={muestras:h.count,resolucionMs:RESOLUCION_MS,minimo:null,maximo:null,media:null,p50:null,p95:null,p99:null};
   if(h.count>0){const a=[h.min,h.max,h.mean,h.percentile(50),h.percentile(95),h.percentile(99)];if(a.some(n=>!numero(n))||a[0]>a[1]||a[2]<a[0]||a[2]>a[1]||a[3]<a[0]||a[3]>a[4]||a[4]>a[5]||a[5]>a[1])throw Error();for(const [i,k]of ["minimo","maximo","media","p50","p95","p99"].entries())retrasoBucleMs[k]=a[i]/1e6;}
   ultimoMs=ms;ultimoCpu={user,system};ultimoBucle={active,idle};
   return recursosSeguros({version:1,disponible:true,ambito:AMBITO,desdeInicioMs:ms,cpu:{usuarioUs:user,sistemaUs:system,totalUs:total,nucleosEquivalentes:ms>0?total/(ms*1000):null},bucle:{activoMs:active,ociosoMs:idle,fraccionActiva:active+idle>0?active/(active+idle):0},memoriaActualBytes,retrasoBucleMs,...(hilos?{hilosCpu:hilosSeguros(hilos.leer())}:{}),atribuyeCaso:false,incluyeObservador:true,certificaPruebas:false,autorizaProduccion:false});
  }catch{fallida=true;deshabilitar();return fallo();}
 }
 function cerrar(){if(cerrado)return !fallida;cerrado=true;deshabilitar();return !fallida;}
 return{leer,cerrar};
}
module.exports={crearRecursosProceso,recursosSeguros,RESOLUCION_MS,AMBITO};
