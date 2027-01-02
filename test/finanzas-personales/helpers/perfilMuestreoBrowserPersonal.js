"use strict";
const path=require("node:path"),{fileURLToPath}=require("node:url");
const {crearVentanaCpu,ventanaCpuSegura}=require("./ventanaCpuPerfilBrowserPersonal");
const INTERVALO_US=1000,VENTANA_MS=30000,MAX_NODOS=100000,MAX_MUESTRAS=1000000;
const CATEGORIAS=Object.freeze(["RAIZ","INACTIVO","RECOLECCION","PROGRAMA","NODE_INTERNO","BCRYPT_PRINCIPAL","MONGOOSE","MONGODB_BSON","PLAYWRIGHT","PERSONAL","ENSAYO_PERSONAL","OTRAS_DEPENDENCIAS","OTRO"]);
const DETALLES=Object.freeze(["ESTRUCTURA","NODOS","RELACIONES","ANCESTROS","RAIZ","MUESTRAS","PESOS","PESO_NO_ENTERO","PESO_NEGATIVO","SUMA_PESO_INSEGURA","TIMESTAMP_INSEGURO","TIMESTAMP_FUERA_VENTANA","ORDEN_CPU","RELOJ_CPU","CONTADOR_CPU"]),ETAPAS=Object.freeze(["CONECTAR","HABILITAR","INTERVALO","INICIAR","DETENER","RESUMIR","DESHABILITAR","DESCONECTAR","MEDIR_CPU"]);
const entero=n=>Number.isSafeInteger(n)&&n>=0;
function categoria(frame,raiz){
 if(!frame||typeof frame.url!=="string"||typeof frame.functionName!=="string")throw Error();
 if(frame.url===""){const especiales={"(root)":"RAIZ","(idle)":"INACTIVO","(garbage collector)":"RECOLECCION","(program)":"PROGRAMA"};return Object.hasOwn(especiales,frame.functionName)?especiales[frame.functionName]:"OTRO";}
 if(frame.url.startsWith("node:"))return "NODE_INTERNO";
 let archivo;try{archivo=frame.url.startsWith("file:")?fileURLToPath(frame.url):frame.url;}catch{return "OTRO";}
 if(!path.isAbsolute(archivo))return "OTRO";
 archivo=path.resolve(archivo);const relativo=path.relative(raiz,archivo).split(path.sep).join("/");
 if(relativo.startsWith("modules/finanzas-personales/"))return "PERSONAL";
 if(relativo.startsWith("test/finanzas-personales/"))return "ENSAYO_PERSONAL";
 const paquete=archivo.split(path.sep).join("/").match(/\/node_modules\/([^/]+)\//)?.[1];
 if(paquete==="bcrypt")return "BCRYPT_PRINCIPAL";
 if(paquete==="mongoose")return "MONGOOSE";
 if(["mongodb","bson"].includes(paquete))return "MONGODB_BSON";
 if(["playwright","playwright-core"].includes(paquete))return "PLAYWRIGHT";
 return paquete?"OTRAS_DEPENDENCIAS":"OTRO";
}
// Solo pesos temporales del aislado V8. No son process.cpuUsage ni CPU de hilos nativos.
function resumirPerfil(profile,{raiz=process.cwd()}={}){
 let detalle="ESTRUCTURA";
 try{
  if(typeof raiz!=="string"||!path.isAbsolute(raiz)||!profile||!Array.isArray(profile.nodes)||profile.nodes.length<1||profile.nodes.length>MAX_NODOS||!Array.isArray(profile.samples)||profile.samples.length>MAX_MUESTRAS||!Array.isArray(profile.timeDeltas)||profile.samples.length!==profile.timeDeltas.length||!entero(profile.startTime)||!entero(profile.endTime)||profile.endTime<profile.startTime)throw Error();
  raiz=path.resolve(raiz);const nodos=new Map(),padres=new Map(),grupos=Object.fromEntries(CATEGORIAS.map(c=>[c,{categoria:c,muestrasHoja:0,pesoHojaUs:0,pesoPilaUs:0}]));
  detalle="NODOS";for(const n of profile.nodes){if(!n||!entero(n.id)||nodos.has(n.id)||!Array.isArray(n.children??[]))throw Error();nodos.set(n.id,{id:n.id,categoria:categoria(n.callFrame,raiz),hijos:n.children??[]});}
  detalle="RELACIONES";for(const n of nodos.values())for(const id of n.hijos){if(!entero(id)||!nodos.has(id)||padres.has(id)||id===n.id)throw Error();padres.set(id,n.id);}
  // Validar árbol completo aun si una rama no tiene muestras. Evitar ciclos y profundidad ilimitada.
  detalle="ANCESTROS";const ancestros=new Map();
  for(const id of nodos.keys()){
   const visitados=new Set();let cursor=id,cadena=[];
   while(cursor!==undefined){if(visitados.has(cursor)||cadena.length>=2048)throw Error();visitados.add(cursor);cadena.push(nodos.get(cursor).categoria);cursor=padres.get(cursor);}
   ancestros.set(id,[...new Set(cadena)]);
  }
  detalle="RAIZ";if([...nodos.keys()].filter(id=>!padres.has(id)).length!==1)throw Error();
  // CDP expresa deltas adyacentes: reconstruir puntos, no truncar deltas negativos.
  // Mantener muestra/timestamp asociados y ordenar como el modelo de CPU de DevTools.
  const puntos=[];let timestamp=0,negativos=0,deltaMinimoUs=null;
  for(let i=0;i<profile.samples.length;i++){
   const id=profile.samples[i],delta=profile.timeDeltas[i];detalle="MUESTRAS";if(!nodos.has(id))throw Error();detalle="PESO_NO_ENTERO";if(!Number.isSafeInteger(delta))throw Error();
   detalle="TIMESTAMP_INSEGURO";if(!Number.isSafeInteger(timestamp+delta))throw Error();timestamp+=delta;
   detalle="TIMESTAMP_FUERA_VENTANA";if(timestamp<0||timestamp>profile.endTime-profile.startTime)throw Error();
   if(delta<0)negativos++;deltaMinimoUs=deltaMinimoUs===null?delta:Math.min(deltaMinimoUs,delta);puntos.push({id,timestamp,indice:i});
  }
  puntos.sort((a,b)=>a.timestamp-b.timestamp||a.indice-b.indice);
  let pesoTotalUs=0,reordenadas=0,tiemposIguales=0;
  for(let i=0;i<puntos.length;i++){
   const punto=puntos[i],id=punto.id,n=nodos.get(id),peso=punto.timestamp-pesoTotalUs;
   detalle="SUMA_PESO_INSEGURA";if(!entero(peso)||!entero(pesoTotalUs+peso))throw Error();pesoTotalUs+=peso;
   if(punto.indice!==i)reordenadas++;if(i>0&&punto.timestamp===puntos[i-1].timestamp)tiemposIguales++;
   const hoja=grupos[n.categoria];hoja.muestrasHoja++;hoja.pesoHojaUs+=peso;
   for(const c of ancestros.get(id))grupos[c].pesoPilaUs+=peso;
  }
  const cronologia={version:1,metodo:"TIMESTAMPS_RELATIVOS_ORDENADOS",deltasNegativos:negativos,deltaMinimoUs,muestrasReordenadas:reordenadas,tiemposIguales,ultimoTimestampEntradaUs:timestamp,ultimoTimestampOrdenadoUs:pesoTotalUs,sinPesoFinalUs:profile.endTime-profile.startTime-pesoTotalUs,requiereRevisionTemporal:negativos>0||reordenadas>0,certificaCronologiaFisica:false};
  return{version:1,disponible:true,ambito:"AISLADO_V8_PRINCIPAL_SIN_HILOS_NATIVOS_NI_HIJOS",intervaloSolicitadoUs:INTERVALO_US,duracionPerfilUs:profile.endTime-profile.startTime,muestras:profile.samples.length,pesoTotalUs,grupos:CATEGORIAS.map(c=>grupos[c]),cronologia,pesosSonCpu:false,pilasSonAditivas:false,atribuyeCaso:false,incluyeObservador:true,certificaPruebas:false,autorizaProduccion:false};
 }catch{throw Object.assign(Error("PERFIL_MUESTREO_INVALIDO"),{detalle});}
}
function crearPerfilMuestreo({sesion,raiz=process.cwd(),ventanaCpu=crearVentanaCpu()}={}){
 if(!sesion||typeof sesion.connect!=="function"||typeof sesion.post!=="function"||typeof sesion.disconnect!=="function")throw TypeError("PERFIL_MUESTREO_CONFIGURACION_INVALIDA");
 if(typeof ventanaCpu?.tomar!=="function"||typeof ventanaCpu?.resumen!=="function")throw TypeError("PERFIL_MUESTREO_CONFIGURACION_INVALIDA");
 let iniciado=false,terminado=false,inicioPromesa,finPromesa,desconectado=false;
 function desconectar(){if(desconectado)return;desconectado=true;sesion.disconnect();}
 function iniciar(){if(inicioPromesa)return inicioPromesa;if(terminado)return Promise.reject(Error("PERFIL_MUESTREO_CERRADO"));inicioPromesa=(async()=>{let etapa="CONECTAR";try{sesion.connect();etapa="HABILITAR";await sesion.post("Profiler.enable");etapa="INTERVALO";await sesion.post("Profiler.setSamplingInterval",{interval:INTERVALO_US});etapa="MEDIR_CPU";ventanaCpu.tomar("ANTES_INICIAR");etapa="INICIAR";await sesion.post("Profiler.start");etapa="MEDIR_CPU";ventanaCpu.tomar("DESPUES_INICIAR");iniciado=true;return true;}catch(e){terminado=true;try{desconectar();}catch{}throw Object.assign(Error("PERFIL_MUESTREO_NO_DISPONIBLE"),{etapa,detalle:DETALLES.includes(e?.detalle)?e.detalle:"NO_CLASIFICADO"});}})();return inicioPromesa;}
 function finalizar(){if(finPromesa)return finPromesa;finPromesa=(async()=>{let etapa="DETENER";try{if(inicioPromesa)await inicioPromesa;if(!iniciado||terminado)throw Error();terminado=true;etapa="MEDIR_CPU";ventanaCpu.tomar("ANTES_DETENER");etapa="DETENER";const r=await sesion.post("Profiler.stop");etapa="MEDIR_CPU";ventanaCpu.tomar("DESPUES_DETENER");const ventana=ventanaCpuSegura(ventanaCpu.resumen());etapa="RESUMIR";const dto=resumirPerfil(r.profile,{raiz});etapa="DESHABILITAR";await sesion.post("Profiler.disable");etapa="DESCONECTAR";desconectar();return{...dto,ventanaCpuProceso:ventana};}catch(e){terminado=true;try{desconectar();}catch{}throw Object.assign(Error("PERFIL_MUESTREO_NO_DISPONIBLE"),{etapa,detalle:DETALLES.includes(e?.detalle)?e.detalle:"NO_CLASIFICADO"});}})();return finPromesa;}
 return{iniciar,finalizar};
}
function crearCortePerfil({perfil,emitir,fallar,programar=setTimeout,cancelar=clearTimeout}){
 if(typeof perfil?.finalizar!=="function"||[emitir,fallar,programar,cancelar].some(f=>typeof f!=="function"))throw TypeError("PERFIL_MUESTREO_CONFIGURACION_INVALIDA");
 let cierre=null,emitido=false,temporizador;
 function finalizar(corte="BUCLE_VACIO"){
  if(!["BUCLE_VACIO","VENTANA_30S","FIN_CASO","ERROR_CASO","ABORTO_CASO","FIN_PROCESO"].includes(corte))throw TypeError("CORTE_PERFIL_INVALIDO");
  if(cierre)return cierre;
  cierre=(async()=>{try{cancelar(temporizador);const dto=await perfil.finalizar();emitir({...dto,corte,abarcaTodoEnsayo:corte==="BUCLE_VACIO"});emitido=true;}catch(e){fallar();try{emitir({version:1,disponible:false,codigo:"PERFIL_MUESTREO_NO_DISPONIBLE",etapa:ETAPAS.includes(e?.etapa)?e.etapa:"NO_CLASIFICADO",detalle:DETALLES.includes(e?.detalle)?e.detalle:"NO_CLASIFICADO",certificaPruebas:false,autorizaProduccion:false});emitido=true;}catch{}}})();return cierre;
 }
 temporizador=programar(()=>{void finalizar("VENTANA_30S");},VENTANA_MS);temporizador.unref();
 return{finalizar:corte=>finalizar(corte),sinSalida:()=>!emitido};
}
module.exports={resumirPerfil,crearPerfilMuestreo,crearCortePerfil,CATEGORIAS,INTERVALO_US,VENTANA_MS,MAX_NODOS,MAX_MUESTRAS};

// Mismo profiler y corte de 30s, activados al entrar al caso; no atribuye CPU exclusiva.
function crearPerfilCaso({perfil,emitir,fallar,crearCorte=crearCortePerfil}){
 let inicio=null,publicacion=null,cierre=null,usado=false;
 const cerrar=(motivo="FIN_CASO")=>{if(!["FIN_CASO","ERROR_CASO","ABORTO_CASO","FIN_PROCESO"].includes(motivo))throw TypeError("CORTE_PERFIL_INVALIDO");if(cierre)return cierre;cierre=(async()=>{if(inicio)await inicio;if(!publicacion){fallar();emitir({disponible:false,codigo:"CASO_PERFIL_NO_EJECUTADO",certificaPruebas:false,autorizaProduccion:false});return;}await publicacion.finalizar(motivo);})();return cierre;};
 async function ejecutar(fn){if(usado||cierre)throw Error("CASO_PERFIL_REPETIDO");usado=true;inicio=perfil.iniciar();await inicio;publicacion=crearCorte({perfil,emitir:dto=>emitir({...dto,caso:"ARCHIVO_DIARIO_MANUAL_CAPACIDAD",abarcaTodoEnsayo:false,atribuyeCaso:false}),fallar});let motivo="FIN_CASO";try{return await fn();}catch(e){motivo="ERROR_CASO";throw e;}finally{await cerrar(motivo);}}
 return{ejecutar,cerrar};
}
module.exports.crearPerfilCaso=crearPerfilCaso;
module.exports.casoActivo=null;
