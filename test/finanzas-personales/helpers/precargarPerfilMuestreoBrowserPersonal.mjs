// --import espera el arranque antes de cargar el ensayo. El padre del runner no se perfila.
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
if(process.env.FP_BROWSER_PERFIL_MUESTREO==="1"&&process.env.NODE_TEST_CONTEXT==="child-v8"){
 const fallo=()=>({version:1,disponible:false,codigo:"PERFIL_MUESTREO_NO_DISPONIBLE",certificaPruebas:false,autorizaProduccion:false});
 let emitido=false;
 const emitir=dto=>{emitido=true;console.log("FP_BROWSER_PERFIL_MUESTREO",JSON.stringify(dto));};
 try{
  require("./destinoBrowserAislado").validarDestinoBrowser(process.env.FP_BROWSER_BACKEND_MONGO_URI,process.env.NODE_ENV);
  const shaFuente=require("node:child_process").execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
  if(!/^[a-f0-9]{40}$/.test(shaFuente))throw Error();
  const {Session}=await import("node:inspector/promises"),{crearPerfilMuestreo}=require("./perfilMuestreoBrowserPersonal");
  const perfil=crearPerfilMuestreo({sesion:new Session()});await perfil.iniciar();
  process.once("beforeExit",async()=>{try{emitir({...await perfil.finalizar(),shaFuente});}catch{emitir(fallo());process.exitCode=process.exitCode||1;}});
  process.once("exit",()=>{if(!emitido){emitir(fallo());process.exitCode=process.exitCode||1;}});
 }catch{emitir(fallo());throw Error("PERFIL_MUESTREO_NO_DISPONIBLE");}
}
