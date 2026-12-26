"use strict";
// Recursos exclusivos de ensayos. No cambia el resultado del test ni termina procesos.
function crearCierreEnsayo(signal,{plazoMs=5000}={}){
 if(!signal||typeof signal.addEventListener!=="function"||!Number.isSafeInteger(plazoMs)||plazoMs<1||plazoMs>5000)throw new TypeError("Señal y plazo de cierre de ensayo requeridos");
 const recursos=[];let estado="ABIERTO",cierre;
 function acotado(nombre,fn){let timer;return Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Cierre de ensayo agotado: "+nombre)),plazoMs);})]).finally(()=>clearTimeout(timer));}
 async function adquirir(nombre,abrir,cerrar){
  if(signal.aborted||estado!=="ABIERTO")throw Error("Ensayo cancelado; no abrir recursos");
  const recurso=await abrir();
  if(signal.aborted||estado!=="ABIERTO"){await acotado(nombre,()=>cerrar(recurso));throw Error("Ensayo cancelado; recurso tardío cerrado");}
  recursos.push({nombre,cerrar:()=>cerrar(recurso)});
  if(nombre==="chromium")require("./rutasObservadasBrowserPersonal").observarBrowser(recurso);
  return recurso;
 }
 function cerrar(){
  if(cierre)return cierre;
  estado="CERRANDO";signal.removeEventListener("abort",alAbortar);
  // Concurrencia evita que HTTP espere al navegador mientras este espera HTTP.
  cierre=Promise.allSettled([...recursos].reverse().map(r=>acotado(r.nombre,r.cerrar))).then(resultados=>{
   estado="CERRADO";const errores=resultados.flatMap((r,i)=>r.status==="rejected"?[Error("No cerró recurso de ensayo: "+recursos[recursos.length-1-i].nombre)]:[]);
   if(errores.length)throw new AggregateError(errores,"Cierre de ensayo incompleto");
  });return cierre;
 }
 function alAbortar(){void cerrar().catch(()=>{});}// El test ya está cancelado; cerrar() conserva su rechazo para finally.
 signal.addEventListener("abort",alAbortar,{once:true});if(signal.aborted)alAbortar();
 return{adquirir,cerrar};
}
function cerrarServidor(server){return new Promise((resolve,reject)=>{
 server.close(error=>error&&error.code!=="ERR_SERVER_NOT_RUNNING"?reject(error):resolve());
 server.closeAllConnections?.();server.closeIdleConnections?.();
});}
function cerrarSocket(io){io.disconnectSockets(true);return new Promise((resolve,reject)=>io.close(error=>error&&error.code!=="ERR_SERVER_NOT_RUNNING"?reject(error):resolve()));}
module.exports={crearCierreEnsayo,cerrarServidor,cerrarSocket};
