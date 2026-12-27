"use strict";
// Exclusivo del arnés: no reintenta requests ni transforma respuestas.
const {AsyncLocalStorage}=require("node:async_hooks"),ambito=new AsyncLocalStorage(),browsers=new WeakSet(),contextos=new WeakSet();
function crearControlRutas({emitirPaso}={}){
 if(emitirPaso!==undefined&&typeof emitirPaso!=="function")throw TypeError("Emisor de pasos inválido");
 const estados=new Set();let fallos=0;
 async function ejecutar(fn,nombre){
  if(typeof fn!=="function")throw TypeError("Callback de escenario requerido");
  const s={cerrado:false,pendientes:new Set(),error:null,fallido:false,fallar(e){fallos++;if(!this.fallido){this.error=e;this.fallido=true;}}};estados.add(s);
  if(emitirPaso&&["CONSTANCIA_HISTORICA_ANULADA","CONSTANCIA_HISTORICA_CORREGIDA"].includes(nombre)){let ordinal=0;s.paso=(paso,estado,n)=>{try{emitirPaso(nombre,paso,estado,n);}catch{s.fallar(Error("Emisión de pasos incompleta"));}};s.iniciar=paso=>{if(++ordinal>64){s.fallar(Error("Pasos fuera de capacidad"));return null;}s.paso(paso,"INICIO",ordinal);return ordinal;};}
  return ambito.run(s,async()=>{
   let valor,error,fallido=false;try{valor=await fn();}catch(e){error=e;fallido=true;}
   // Los contextos se cierran en el finally del escenario antes de su retorno.
   while(s.pendientes.size)await Promise.all([...s.pendientes]);
   s.cerrado=true;if(s.fallido)throw s.error;if(fallido)throw error;return valor;
  });
 }
 function exigirSinFallos(){if(fallos||[...estados].some(s=>!s.cerrado||s.pendientes.size))throw Error("Rutas de ensayo incompletas o fallidas; no certificar");return true;}
 return{ejecutar,exigirSinFallos};
}
function observarContexto(context){
 if(contextos.has(context))return context;
 const registrar=context.route.bind(context),retirar=typeof context.unroute==="function"?context.unroute.bind(context):null,handlers=new WeakMap();
 context.route=function(patron,handler,...resto){
  const s=ambito.getStore();if(!s||s.cerrado||typeof handler!=="function")throw Error("Ruta fuera de escenario observado");
  const observado=(route,...args)=>{
   const tarea=Promise.resolve().then(async()=>{
    if(s.cerrado)throw Error("Ruta tardía fuera de escenario observado");
    return handler(route,...args);
   }).catch(async error=>{s.fallar(error);try{await route.abort("failed");}catch{/* El error original sigue retenido en el control. */}});
   s.pendientes.add(tarea);void tarea.then(()=>s.pendientes.delete(tarea));return tarea;
  };
  const lista=handlers.get(handler)||[];lista.push({patron,observado});handlers.set(handler,lista);return registrar(patron,observado,...resto);
 };
 if(retirar)context.unroute=async(patron,handler,...resto)=>{
  if(handler===undefined)return retirar(patron,undefined,...resto);
  const lista=handlers.get(handler)||[],coinciden=lista.filter(x=>x.patron===patron);
  if(!coinciden.length)return retirar(patron,handler,...resto);
  for(const x of coinciden)await retirar(patron,x.observado,...resto);
  handlers.set(handler,lista.filter(x=>x.patron!==patron));
 };
 require("./pasosBrowserPersonal").observarPasos(context,()=>ambito.getStore());
 contextos.add(context);return context;
}
function observarBrowser(browser){
 if(!browser||typeof browser.newContext!=="function")throw TypeError("Browser de ensayo requerido");
 if(browsers.has(browser))return browser;
 const abrir=browser.newContext.bind(browser);browser.newContext=async(...args)=>observarContexto(await abrir(...args));browsers.add(browser);return browser;
}
module.exports={crearControlRutas,observarBrowser};
