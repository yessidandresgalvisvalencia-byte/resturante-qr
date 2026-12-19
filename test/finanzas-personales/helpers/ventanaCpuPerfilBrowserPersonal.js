"use strict";
const {performance}=require("node:perf_hooks");
const ORDEN=Object.freeze(["ANTES_INICIAR","DESPUES_INICIAR","ANTES_DETENER","DESPUES_DETENER"]);
const entero=n=>Number.isSafeInteger(n)&&n>=0,numero=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
function ventanaCpuSegura(r){
 const error=()=>Object.assign(Error("VENTANA_CPU_NO_DISPONIBLE"),{detalle:"CONTADOR_CPU"});
 if(r?.version!==1||r.ambito!=="PROCESO_NODE_SIN_HIJOS"||r.lecturasNoAtomicas!==true||r.incluyeHilosNativos!==true||r.incluyeObservador!==true||r.atribuyeHilo!==false||r.atribuyeFuncion!==false||r.pesosV8SonCpu!==false||r.certificaPruebas!==false||r.autorizaProduccion!==false)throw error();
 function copiar(x){const ms=x?.duracionObservadaMs,u=x?.cpu?.usuarioUs,s=x?.cpu?.sistemaUs,t=x?.cpu?.totalUs;if(!numero(ms)||!entero(u)||!entero(s)||!entero(t)||!entero(u+s)||u+s!==t)throw error();const n=ms===0?null:t/(ms*1000);if(x.cpu.nucleosEquivalentes!==n||n!==null&&!numero(n))throw error();return{duracionObservadaMs:ms,cpu:{usuarioUs:u,sistemaUs:s,totalUs:t,nucleosEquivalentes:n}};}
 const interior=copiar(r.interior),exterior=copiar(r.exterior),inicio=copiar(r.bordes?.inicio),fin=copiar(r.bordes?.fin);
 for(const k of ["usuarioUs","sistemaUs","totalUs"]){const suma=interior.cpu[k]+inicio.cpu[k]+fin.cpu[k];if(!entero(suma)||suma!==exterior.cpu[k])throw error();}
 const sumaMs=interior.duracionObservadaMs+inicio.duracionObservadaMs+fin.duracionObservadaMs;if(interior.duracionObservadaMs>exterior.duracionObservadaMs||!numero(sumaMs)||Math.abs(sumaMs-exterior.duracionObservadaMs)>Number.EPSILON*8*Math.max(1,sumaMs,exterior.duracionObservadaMs))throw error();
 return{version:1,ambito:"PROCESO_NODE_SIN_HIJOS",lecturasNoAtomicas:true,interior,exterior,bordes:{inicio,fin},incluyeHilosNativos:true,incluyeObservador:true,atribuyeHilo:false,atribuyeFuncion:false,pesosV8SonCpu:false,certificaPruebas:false,autorizaProduccion:false};
}
function crearVentanaCpu({ahora=()=>performance.now(),cpu=()=>process.cpuUsage()}={}){
 if(typeof ahora!=="function"||typeof cpu!=="function")throw TypeError("VENTANA_CPU_CONFIGURACION_INVALIDA");
 const lecturas=[];let fallida=false,final=null;
 const fallo=detalle=>{fallida=true;return Object.assign(Error("VENTANA_CPU_NO_DISPONIBLE"),{detalle});};
 function tomar(fase){
  if(fallida||final||fase!==ORDEN[lecturas.length])throw fallo("ORDEN_CPU");
  let ms,c;try{ms=ahora();}catch{throw fallo("RELOJ_CPU");}if(!numero(ms)||lecturas.length&&ms<lecturas.at(-1).ms)throw fallo("RELOJ_CPU");
  try{const r=cpu();c={usuarioUs:r?.user,sistemaUs:r?.system};}catch{throw fallo("CONTADOR_CPU");}
  if(!entero(c.usuarioUs)||!entero(c.sistemaUs)||!entero(c.usuarioUs+c.sistemaUs)||lecturas.length&&(c.usuarioUs<lecturas.at(-1).usuarioUs||c.sistemaUs<lecturas.at(-1).sistemaUs))throw fallo("CONTADOR_CPU");
  lecturas.push({ms,...c});
 }
 function intervalo(a,b){
  const duracionObservadaMs=b.ms-a.ms,usuarioUs=b.usuarioUs-a.usuarioUs,sistemaUs=b.sistemaUs-a.sistemaUs,totalUs=usuarioUs+sistemaUs;
  if(!numero(duracionObservadaMs)||!entero(usuarioUs)||!entero(sistemaUs)||!entero(totalUs))throw fallo("CONTADOR_CPU");
  const nucleosEquivalentes=duracionObservadaMs===0?null:totalUs/(duracionObservadaMs*1000);if(nucleosEquivalentes!==null&&!numero(nucleosEquivalentes))throw fallo("CONTADOR_CPU");
  return{duracionObservadaMs,cpu:{usuarioUs,sistemaUs,totalUs,nucleosEquivalentes}};
 }
 function resumen(){
  if(fallida||lecturas.length!==4)throw fallo("ORDEN_CPU");
  if(!final)final={version:1,ambito:"PROCESO_NODE_SIN_HIJOS",lecturasNoAtomicas:true,interior:intervalo(lecturas[1],lecturas[2]),exterior:intervalo(lecturas[0],lecturas[3]),bordes:{inicio:intervalo(lecturas[0],lecturas[1]),fin:intervalo(lecturas[2],lecturas[3])},incluyeHilosNativos:true,incluyeObservador:true,atribuyeHilo:false,atribuyeFuncion:false,pesosV8SonCpu:false,certificaPruebas:false,autorizaProduccion:false};
  return ventanaCpuSegura(final);
 }
 return{tomar,resumen};
}
module.exports={crearVentanaCpu,ventanaCpuSegura,ORDEN};
