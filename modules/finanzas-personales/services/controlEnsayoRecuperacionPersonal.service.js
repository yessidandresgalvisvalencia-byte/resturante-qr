"use strict";
const {performance}=require("node:perf_hooks");
const error=()=>Object.assign(Error("Control de ensayo rechazado; conservar archivo y destino"),{code:"CONTROL_ENSAYO_RECUPERACION_RECHAZADO"});
function crear({signal,presupuestoMs=60000,limiteMonotonicoMs}={}){
 if(!Number.isSafeInteger(presupuestoMs)||presupuestoMs<1||presupuestoMs>60000||signal!==undefined&&!(signal instanceof AbortSignal))throw error();
 const ahora=performance.now(),limite=limiteMonotonicoMs===undefined?ahora+presupuestoMs:limiteMonotonicoMs;
 if(typeof limite!=="number"||!Number.isFinite(limite)||limite<0||limite>ahora+presupuestoMs)throw error();
 let cancelado=signal?.aborted===true,liberado=false;const abortar=()=>{cancelado=true;};
 signal?.addEventListener("abort",abortar,{once:true});
 return{limiteMonotonicoMs:limite,presupuestoMs,
  comprobar(){if(liberado||cancelado||signal?.aborted===true||performance.now()>=limite)throw error();},
  liberar(){if(!liberado){liberado=true;signal?.removeEventListener("abort",abortar);}}
 };
}
module.exports={crear};
