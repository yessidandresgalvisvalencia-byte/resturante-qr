"use strict";
const fs=require("node:fs"),{performance}=require("node:perf_hooks");
const AMBITO="HILOS_NODE_PRESENTES_EN_AMBAS_LECTURAS",MAX_HILOS=128;
const natural=s=>typeof s==="string"&&/^(0|[1-9][0-9]{0,23})$/.test(s);
function parsearStat(texto,tid){
 if(typeof texto!=="string"||Buffer.byteLength(texto)>16384||!natural(tid))throw Error("Stat de ensayo inválido");
 const abierto=texto.indexOf(" ("),cierre=texto.lastIndexOf(") ");
 if(abierto<1||cierre<abierto||texto.slice(0,abierto)!==tid)throw Error("Stat de ensayo inválido");
 const campos=texto.slice(cierre+2).trim().split(/\s+/);
 // Después de comm: state=campo3; utime14, stime15 y starttime22.
 if(campos.length<20||!/^[RSDZTtWXxKIP]$/.test(campos[0])||![campos[11],campos[12],campos[19]].every(natural))throw Error("Stat de ensayo inválido");
 return{inicio:campos[19],usuario:BigInt(campos[11]),sistema:BigInt(campos[12])};
}
function hilosSeguros(r){
 const entero=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_HILOS,ms=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
 if(r?.version!==1||r.disponible!==true||r.ambito!==AMBITO||r.unidad!=="TICKS_SIN_CONVERSION"||r.snapshotAtomico!==false||r.atribuyeBcrypt!==false||r.incluyeHijos!==false||r.certificaPruebas!==false||r.autorizaProduccion!==false||!ms(r.intervaloObservadoMs)||!ms(r.lecturaActualMs))throw Error("CPU de hilos inválida");
 const conteos={};for(const k of ["anteriores","actuales","comunes","nuevos","desaparecidos"]){if(!entero(r.conteos?.[k]))throw Error("CPU de hilos inválida");conteos[k]=r.conteos[k];}
 if(conteos.comunes<1||conteos.actuales!==conteos.comunes+conteos.nuevos||conteos.anteriores!==conteos.comunes+conteos.desaparecidos)throw Error("CPU de hilos inválida");
 const grupo=g=>{if(!g||![g.usuario,g.sistema,g.total].every(natural)||BigInt(g.total)!==BigInt(g.usuario)+BigInt(g.sistema))throw Error("CPU de hilos inválida");return{usuario:g.usuario,sistema:g.sistema,total:g.total};};
 return{version:1,disponible:true,ambito:AMBITO,unidad:"TICKS_SIN_CONVERSION",intervaloObservadoMs:r.intervaloObservadoMs,lecturaActualMs:r.lecturaActualMs,conteos,principal:grupo(r.principal),otrosHilos:grupo(r.otrosHilos),snapshotAtomico:false,atribuyeBcrypt:false,incluyeHijos:false,certificaPruebas:false,autorizaProduccion:false};
}
function crearCpuHilos({plataforma=process.platform,pid=process.pid,ahora=()=>performance.now(),listar=()=>fs.readdirSync("/proc/self/task"),leer=tid=>fs.readFileSync("/proc/self/task/"+tid+"/stat","utf8")}={}){
 if(!Number.isSafeInteger(pid)||pid<1||[ahora,listar,leer].some(f=>typeof f!=="function"))throw TypeError("Observador de hilos inválido");
 const fallo=()=>({version:1,disponible:false,codigo:"CPU_HILOS_NO_DISPONIBLE",certificaPruebas:false,autorizaProduccion:false});
 let previo=null,fallido=false,cerrado=false;
 function captura(){
  if(plataforma!=="linux")throw Error();const inicio=ahora(),ids=listar();
  if(!Number.isFinite(inicio)||inicio<0||!Array.isArray(ids)||ids.length<1||ids.length>MAX_HILOS||new Set(ids).size!==ids.length||ids.some(t=>!natural(t)||t==="0"))throw Error();
  const filas=new Map(ids.map(t=>[t,parsearStat(leer(t),t)])),fin=ahora();
  if(!filas.has(String(pid))||!Number.isFinite(fin)||fin<inicio)throw Error();return{inicio,fin,filas};
 }
 try{previo=captura();}catch{fallido=true;}
 function observar(){
  if(cerrado||fallido)return fallo();
  try{
   const actual=captura();if(actual.inicio<previo.fin)throw Error();
   const principal={usuario:0n,sistema:0n},otros={usuario:0n,sistema:0n};let comunes=0;
   for(const [tid,b]of actual.filas){const a=previo.filas.get(tid);if(!a||a.inicio!==b.inicio){if(tid===String(pid))throw Error();continue;}if(b.usuario<a.usuario||b.sistema<a.sistema)throw Error();comunes++;const g=tid===String(pid)?principal:otros;g.usuario+=b.usuario-a.usuario;g.sistema+=b.sistema-a.sistema;}
   const grupo=g=>({usuario:String(g.usuario),sistema:String(g.sistema),total:String(g.usuario+g.sistema)});
   const r=hilosSeguros({version:1,disponible:true,ambito:AMBITO,unidad:"TICKS_SIN_CONVERSION",intervaloObservadoMs:actual.fin-previo.fin,lecturaActualMs:actual.fin-actual.inicio,conteos:{anteriores:previo.filas.size,actuales:actual.filas.size,comunes,nuevos:actual.filas.size-comunes,desaparecidos:previo.filas.size-comunes},principal:grupo(principal),otrosHilos:grupo(otros),snapshotAtomico:false,atribuyeBcrypt:false,incluyeHijos:false,certificaPruebas:false,autorizaProduccion:false});
   previo=actual;return r;
  }catch{fallido=true;previo=null;return fallo();}
 }
 function cerrar(){cerrado=true;previo=null;return !fallido;}
 return{leer:observar,cerrar};
}
module.exports={crearCpuHilos,hilosSeguros,parsearStat,AMBITO,MAX_HILOS};
