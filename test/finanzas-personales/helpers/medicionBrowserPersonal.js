"use strict";
const {performance}=require("node:perf_hooks");
// Observador exclusivo del ensayo: nunca almacena URL, cuerpos, cabeceras o identidad.
function categoria(raw){
 if(typeof raw!=="string"||raw.length>8192)return"OTRA";
 const p=raw.split("?",1)[0];
 const conocidas={"/api/auth/login":"LOGIN","/api/auth/registro":"REGISTRO","/api/home":"HOME","/api/resumen":"RESUMEN","/api/patrimonio":"PATRIMONIO","/api/diagnostico-integridad":"INTEGRIDAD","/api/diario":"DIARIO","/api/consulta":"ASESORIA"};
 return (Object.hasOwn(conocidas,p)?conocidas[p]:null)||(/^\/api\/prestamos(?:\/|$)/.test(p)?"PRESTAMOS":/^\/api\/transacciones(?:\/|$)/.test(p)?"TRANSACCIONES":/^\/api\//.test(p)?"OTRA_API":"ESTATICO");
}
function crearMedicion({ahora=()=>performance.now(),limite=50000}={}){
 if(typeof ahora!=="function"||!Number.isSafeInteger(limite)||limite<1||limite>50000)throw TypeError("Configuración de medición inválida");
 const inicio=ahora(),grupos=new Map();let iniciadas=0,terminadas=0,pendientes=0,maxPendientes=0;
 const tiempo=desde=>{const n=ahora()-desde;if(!Number.isFinite(n)||n<0)throw Error("Reloj de medición no monotónico");return n;};
 function iniciar(metodo,ruta){
  if(iniciadas>=limite)throw Error("Medición de ensayo supera capacidad");
  const m=["GET","POST","PUT","PATCH","DELETE","OPTIONS","HEAD"].includes(metodo)?metodo:"OTRO",nombre=m+" "+categoria(ruta),desde=ahora();iniciadas++;pendientes++;maxPendientes=Math.max(maxPendientes,pendientes);let finalizada=false;
  return(estado=null)=>{if(finalizada)return;const ms=tiempo(desde),familia=Number.isInteger(estado)&&estado>=100&&estado<=599?Math.floor(estado/100)+"xx":"CERRADA";finalizada=true;pendientes--;terminadas++;if(!grupos.has(nombre))grupos.set(nombre,{nombre,ms:[],estados:{}});const g=grupos.get(nombre);g.ms.push(ms);g.estados[familia]=(g.estados[familia]||0)+1;};
 }
 function observar(req,res){const terminar=iniciar(req.method,req.url);res.once("finish",()=>terminar(res.statusCode));res.once("close",()=>terminar());}
 function resumen({shaFuente=null,abortada=false}={}){
  if(shaFuente!==null&&!/^[a-f0-9]{40}$/.test(shaFuente))throw TypeError("SHA de fuente inválido");
  const gruposOrdenados=[...grupos.values()].map(g=>{const v=[...g.ms].sort((a,b)=>a-b),suma=v.reduce((a,b)=>a+b,0),percentil=p=>v[Math.max(0,Math.ceil(v.length*p)-1)];return{grupo:g.nombre,solicitudes:v.length,sumaMs:suma,maxMs:v.at(-1),p50Ms:percentil(.5),p95Ms:percentil(.95),estados:{...g.estados}};}).sort((a,b)=>b.sumaMs-a.sumaMs||a.grupo.localeCompare(b.grupo));
  return{version:1,shaFuente,duracionObservadaMs:tiempo(inicio),iniciadas,terminadas,pendientesAlCorte:pendientes,maxPendientes,abortada:abortada===true,grupos:gruposOrdenados,limiteEnsayoMs:120000,certificaPruebas:false,autorizaProduccion:false,alcance:"HTTP local sintético; suma de duraciones concurrentes no equivale a tiempo de CPU ni atribución causal"};
 }
 return{iniciar,observar,resumen};
}
module.exports={crearMedicion,categoria};
