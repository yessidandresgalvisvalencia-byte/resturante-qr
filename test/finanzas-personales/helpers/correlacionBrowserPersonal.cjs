"use strict";
const {extraerPerfil}=require("./extraerPerfilBrowserPersonal.cjs");
function correlacionar({perfil,http,fin},sha){
 const p=extraerPerfil("FP_BROWSER_PERFIL_MUESTREO "+JSON.stringify(perfil),sha),r=fin?.recursosProceso;
 if(http?.shaFuente!==sha||fin?.shaFuente!==sha||fin.tipo!=="FASE_FIN"||fin.fase!=="LIMPIEZA"||r?.ambito!=="PROCESO_NODE_DEL_ENSAYO_SIN_HIJOS"||r.disponible!==true||r.atribuyeCaso!==false||http.abortada!==false||!Array.isArray(http.grupos))throw Error("CORRELACION_NO_VERIFICABLE");
 const natural=x=>Number.isSafeInteger(x)&&x>=0,real=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
 if(![http.iniciadas,http.terminadas,http.pendientesAlCorte,r.cpu?.usuarioUs,r.cpu?.sistemaUs,r.cpu?.totalUs].every(natural)||http.iniciadas!==http.terminadas+http.pendientesAlCorte||r.cpu.usuarioUs+r.cpu.sistemaUs!==r.cpu.totalUs||!real(http.duracionObservadaMs)||!real(r.desdeInicioMs))throw Error("CONTADORES_NO_VERIFICABLES");
 const grupos=new Map();let suma=0;for(const g of http.grupos){if(typeof g.grupo!=="string"||grupos.has(g.grupo)||!natural(g.solicitudes))throw Error("GRUPOS_NO_VERIFICABLES");grupos.set(g.grupo,g.solicitudes);suma+=g.solicitudes;}if(suma!==http.terminadas)throw Error("SUMA_NO_VERIFICABLE");
 return{shaFuente:sha,perfil:p,http:{duracionMs:http.duracionObservadaMs,iniciadas:http.iniciadas,terminadas:http.terminadas,pendientes:http.pendientesAlCorte,estaticas:grupos.get("GET ESTATICO")??0,home:grupos.get("GET HOME")??0,resumen:grupos.get("GET RESUMEN")??0,patrimonio:grupos.get("GET PATRIMONIO")??0},proceso:{duracionMs:r.desdeInicioMs,cpuTotalUs:r.cpu.totalUs,incluyeHijos:false,incluyeObservador:true},ventanasCoincidentes:false,latenciasSonAditivas:false,atribuyeCausa:false,certificaPruebas:false,autorizaProduccion:false};
}
module.exports={correlacionar};
