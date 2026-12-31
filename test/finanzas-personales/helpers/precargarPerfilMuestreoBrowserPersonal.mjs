// --import espera el arranque antes de cargar el ensayo. El padre del runner no se perfila.
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
if(process.env.FP_BROWSER_PERFIL_MUESTREO==="1"&&process.env.NODE_TEST_CONTEXT==="child-v8"){
 const fallo=()=>({version:1,disponible:false,codigo:"PERFIL_MUESTREO_NO_DISPONIBLE",certificaPruebas:false,autorizaProduccion:false});
 let emitido=false;
 const emitir=dto=>{emitido=true;console.log("FP_BROWSER_PERFIL_MUESTREO",JSON.stringify(dto));};
 try{
  require("./destinoBrowserAislado").validarDestinoBrowser(process.env.FP_BROWSER_BACKEND_MONGO_URI,process.env.NODE_ENV);
  // Las copias de compatibilidad no llevan .git: el checkout original sigue siendo la fuente.
  const shaFuente=require("node:child_process").execFileSync("git",["-C",process.env.GITHUB_WORKSPACE||process.cwd(),"rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim();
  if(!/^[a-f0-9]{40}$/.test(shaFuente))throw Error();
  const {Session}=await import("node:inspector/promises"),{crearPerfilMuestreo,crearCortePerfil}=require("./perfilMuestreoBrowserPersonal");
  const perfil=crearPerfilMuestreo({sesion:new Session()});
  if(process.env.FP_BROWSER_PERFIL_CASO!==undefined){
   if(process.env.FP_BROWSER_PERFIL_CASO!=="ARCHIVO_DIARIO_MANUAL_CAPACIDAD")throw Error();
   const modulo=require("./perfilMuestreoBrowserPersonal");
   modulo.casoActivo=modulo.crearPerfilCaso({perfil,emitir:dto=>emitir({...dto,shaFuente}),fallar:()=>{process.exitCode=process.exitCode||1;}});
   process.once("beforeExit",()=>modulo.casoActivo.cerrar("FIN_PROCESO"));
   process.once("exit",()=>{if(!emitido){emitir(fallo());process.exitCode=process.exitCode||1;}});
  }else{
  await perfil.iniciar();
  const publicacion=crearCortePerfil({perfil,emitir:dto=>emitir({...dto,shaFuente}),fallar:()=>{process.exitCode=process.exitCode||1;}});
  process.once("beforeExit",()=>publicacion.finalizar());
  process.once("exit",()=>{if(!emitido){emitir(fallo());process.exitCode=process.exitCode||1;}});
  }
 }catch{emitir(fallo());throw Error("PERFIL_MUESTREO_NO_DISPONIBLE");}
}
