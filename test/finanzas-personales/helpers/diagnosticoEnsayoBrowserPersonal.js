"use strict";
const {performance}=require("node:perf_hooks");
const CASOS=Object.freeze([
 "CONTEXTO_RETIRO_DEUDA","RESTAURACION","CIERRE","COPIA_IMPUTACION_APLICADA","COPIA_IMPUTACION_NO_APLICADA","CALENDARIO_HTTP_INCIERTO_Y_RECHAZO_ANTIGUO","CUENTA_POR_COBRAR_DECLARADA_VISIBLE_SIN_CAJA","APROBACION_CONTEXTO_PROPIO_RESPUESTA_PERDIDA_SIN_REPETIR_CAJA","CAPTURA_CONTEXTO_PRIVADO_RESPUESTA_PERDIDA_SIN_APROBACION","COPIA_CAPTURA_SIN_REINTERPRETAR_NI_APROBAR","CALENDARIO_CONTEXTO_MINIMIZADO_LEGADO_Y_RESPUESTA_PERDIDA","RECEPCION_CALENDARIO_CONTEXTO_ORIGINAL_RESPUESTA_PERDIDA","REGISTRO_ORIGINAL_CONTEXTO_PRIVADO_RESPUESTA_PERDIDA","AUDITORIA_MOVIMIENTO_LECTURA_PAGINADA_Y_CAMBIO_CADENA","CONTEXTO_COMPENSACION_CAJA_CORREGIR_ANULAR_RESTAURAR","CONTEXTO_CONCILIACION_RECIBO_NO_REPONE_SALDO_TRAS_GASTO","CONTEXTO_CUENTAS_RECIBO_TRAS_RESPUESTA_PERDIDA_SIN_DUPLICAR_CAJA","REVISION_FUENTES_META_AMBIGUAS_SIN_REPARAR","AUDITORIA_META_MINIMIZA_PEER_Y_MUESTRA_CONTEXTO_PROPIO","ADOPCION_META_ANTIGUA_CONSERVA_ESTADO_Y_RESPUESTA","CICLO_META_CONSERVA_ORIGINAL_Y_RECUPERA_RESPUESTA","META_DECLARADA_RECUPERA_RESPUESTA_SIN_MOVER_CAJA","BORRADOR_DESCARTADO_RESTAURADO_SIN_APROBAR","CONTROL_PERSISTENCIA_IGNORADA_Y_CONFIRMACION_MANUAL","MOVIMIENTO_MANUAL_EN_VUELO_CAMBIO_SESION","ARCHIVO_DIARIO_MANUAL_CAPACIDAD","SOCKET_REVOCACION_Y_VENCIMIENTO","LEGADO_MANUAL_ACTIVA","LEGADO_MANUAL_ANULADA","LEGADO_MANUAL_CORREGIDA","CONSTANCIA_HISTORICA_ANULADA","CONSTANCIA_HISTORICA_CORREGIDA"
]);
const LIMITE_MS=120000,CONCURRENCIA=2,MAX_SALIDA=65536;
function httpSeguro(x){
 const numero=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
 if(!x||!Array.isArray(x.grupos)||x.grupos.length>84)throw Error("Resumen HTTP diagnóstico inválido");
 const r={};for(const k of ["duracionObservadaMs","iniciadas","terminadas","pendientesAlCorte","maxPendientes"]){if(!numero(x[k]))throw Error("Resumen HTTP diagnóstico inválido");r[k]=x[k];}
 r.grupos=x.grupos.map(g=>{if(!g||typeof g.grupo!=="string"||!/^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD|OTRO) (LOGIN|REGISTRO|HOME|RESUMEN|PATRIMONIO|INTEGRIDAD|DIARIO|ASESORIA|PRESTAMOS|TRANSACCIONES|OTRA_API|ESTATICO|OTRA)$/.test(g.grupo))throw Error("Grupo HTTP diagnóstico inválido");const a={grupo:g.grupo};for(const k of ["solicitudes","sumaMs","maxMs","p50Ms","p95Ms"]){if(!numero(g[k]))throw Error("Grupo HTTP diagnóstico inválido");a[k]=g[k];}a.estados={};if(!g.estados||typeof g.estados!=="object"||Array.isArray(g.estados))throw Error("Grupo HTTP diagnóstico inválido");for(const [k,n]of Object.entries(g.estados)){if(!["1xx","2xx","3xx","4xx","5xx","CERRADA"].includes(k)||!Number.isSafeInteger(n)||n<0)throw Error("Grupo HTTP diagnóstico inválido");a.estados[k]=n;}return a;});return r;
}
function crearDiagnostico({signal,medicion,shaFuente,emitir,ahora=()=>performance.now()}){
 if(!signal||typeof signal.addEventListener!=="function"||typeof signal.removeEventListener!=="function"||typeof medicion?.resumen!=="function"||typeof emitir!=="function"||typeof ahora!=="function"||typeof shaFuente!=="string"||!/^[a-f0-9]{40}$/.test(shaFuente))throw TypeError("Diagnóstico de ensayo inválido");
 const inicio=ahora(),casos=new Map(),fases=new Map();let maxCasosActivos=0,ultimo=0,secuencia=0,cerrado=false,emisionFallida=false,abortado=signal.aborted;
 function tiempo(){const n=ahora()-inicio;if(!Number.isFinite(n)||n<ultimo||n<0)throw Error("Reloj diagnóstico inválido");ultimo=n;return n;}
 function salida(dto){const literal=JSON.stringify(dto);if(Buffer.byteLength(literal,"utf8")>MAX_SALIDA)throw Error("Diagnóstico fuera de capacidad");try{emitir(JSON.parse(literal));}catch{emisionFallida=true;}}
 const evento=(tipo,datos)=>salida({version:1,tipo,shaFuente,secuencia:++secuencia,ms:tiempo(),...datos,certificaPruebas:false,autorizaProduccion:false});
 function corte(causa){if(!["ABORTO","ANTES_CIERRE","FIN"].includes(causa))throw TypeError("Corte diagnóstico inválido");const ms=tiempo(),filas=[...casos.values()].map(c=>({nombre:c.nombre,estado:c.estado,registradoMs:c.registradoMs,iniciadoMs:c.iniciadoMs,finalizadoMs:c.finalizadoMs,colaMs:(c.iniciadoMs??ms)-c.registradoMs,ejecucionMs:c.iniciadoMs===null?0:(c.finalizadoMs??ms)-c.iniciadoMs})),estados={EN_COLA:0,EN_CURSO:0,TERMINADO:0,ERROR:0,CANCELADO:0};for(const c of filas)estados[c.estado]++;
  const http=httpSeguro(medicion.resumen({shaFuente,abortada:abortado||signal.aborted}));
  // El observador existente solo entrega categorías; no se incorporan datos ajenos.
  const r={version:1,tipo:"CORTE",causa,shaFuente,secuencia:++secuencia,ms,limiteEnsayoMs:LIMITE_MS,concurrenciaEsperada:CONCURRENCIA,abortado:abortado||signal.aborted,emisionFallida,registrados:casos.size,maxCasosActivos,estados,casos:filas,fases:[...fases.values()].map(f=>({nombre:f.nombre,inicioMs:f.inicioMs,finMs:f.finMs,duracionMs:(f.finMs??ms)-f.inicioMs})),http,certificaPruebas:false,autorizaProduccion:false,alcance:"Ensayo sintético. Cola y duración de callbacks no son CPU ni atribución causal; TAP determina aprobación."};salida(r);return JSON.parse(JSON.stringify(r));
 }
 function alAbortar(){if(cerrado)return;abortado=true;try{corte("ABORTO");}catch{emisionFallida=true;}}
 signal.addEventListener("abort",alAbortar,{once:true});if(signal.aborted)alAbortar();
 function fase(nombre){if(cerrado||!["PREPARACION","LIMPIEZA"].includes(nombre)||fases.has(nombre))throw Error("Fase diagnóstica inválida");const f={nombre,inicioMs:tiempo(),finMs:null};fases.set(nombre,f);evento("FASE_INICIO",{fase:nombre});let terminada=false;return()=>{if(terminada)return;terminada=true;f.finMs=tiempo();evento("FASE_FIN",{fase:nombre});};}
 function probar(t,nombre,fn){
  if(cerrado||!CASOS.includes(nombre)||casos.has(nombre)||casos.size>=CASOS.length||typeof t?.test!=="function"||typeof fn!=="function")throw TypeError("Escenario diagnóstico inválido");
  const c={nombre,estado:"EN_COLA",registradoMs:tiempo(),iniciadoMs:null,finalizadoMs:null};casos.set(nombre,c);
  return t.test(nombre,async hijo=>{c.iniciadoMs=tiempo();c.estado="EN_CURSO";maxCasosActivos=Math.max(maxCasosActivos,[...casos.values()].filter(x=>x.estado==="EN_CURSO").length);evento("CASO_INICIO",{caso:nombre});try{const r=await fn(hijo);c.estado=signal.aborted||hijo?.signal?.aborted?"CANCELADO":"TERMINADO";return r;}catch(error){c.estado=signal.aborted||hijo?.signal?.aborted?"CANCELADO":"ERROR";throw error;}finally{c.finalizadoMs=tiempo();evento("CASO_FIN",{caso:nombre,estado:c.estado,colaMs:c.iniciadoMs-c.registradoMs,ejecucionMs:c.finalizadoMs-c.iniciadoMs});}});
 }
 function exigirCobertura(){if(maxCasosActivos>CONCURRENCIA||casos.size!==CASOS.length||CASOS.some(n=>!casos.has(n))||[...casos.values()].some(c=>c.estado!=="TERMINADO")||emisionFallida||abortado||signal.aborted)throw Error("Diagnóstico o escenarios incompletos; no certificar ensayo");return true;}
 function finalizar(){if(cerrado)return null;cerrado=true;signal.removeEventListener("abort",alAbortar);return corte("FIN");}
 return{probar,fase,corte,exigirCobertura,finalizar};
}
module.exports={crearDiagnostico,CASOS,LIMITE_MS,CONCURRENCIA,MAX_SALIDA};
