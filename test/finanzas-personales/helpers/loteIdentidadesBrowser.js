"use strict";
const {performance}=require("node:perf_hooks");
// Solo prepara fixtures sintéticos del ensayo. El callback debe usar el registro HTTP real.
// No contiene autenticación alternativa, credenciales prefijadas ni reintentos ocultos.
async function prepararIdentidades({cantidad,concurrencia=2,crear,signal}={}){
 if(!Number.isSafeInteger(cantidad)||cantidad<1||cantidad>128||!Number.isSafeInteger(concurrencia)||concurrencia<1||concurrencia>4||typeof crear!=="function"||!signal||typeof signal.addEventListener!=="function")throw TypeError("Configuración de identidades de ensayo inválida");
 const inicio=performance.now(),valores=new Array(cantidad),ids=new Set(),emails=new Set(),tokens=new Set();let siguiente=0,preparadas=0,consumidas=0,enVuelo=0,maxEnVuelo=0,fallo=false,error=null;
 const cancelacion=()=>signal.reason instanceof Error?signal.reason:Error("Preparación de identidades cancelada");
 async function trabajador(){
  while(!fallo&&siguiente<cantidad){
   if(signal.aborted){if(!fallo){error=cancelacion();fallo=true;}return;}
   const indice=siguiente++;enVuelo++;maxEnVuelo=Math.max(maxEnVuelo,enVuelo);
   try{
    const v=await crear();
    if(signal.aborted)throw cancelacion();
    if(!v||!["id","email","password","token"].every(k=>typeof v[k]==="string"&&v[k].length>0)||!/^[a-f0-9]{24}$/.test(v.id))throw Error("Identidad de ensayo incompleta");
    const email=v.email.trim().toLowerCase();if(!email||ids.has(v.id)||emails.has(email)||tokens.has(v.token))throw Error("Identidades de ensayo no independientes");
    ids.add(v.id);emails.add(email);tokens.add(v.token);valores[indice]={...v};preparadas++;
   }catch(e){if(!fallo){error=e;fallo=true;}}finally{enVuelo--;}
  }
 }
 // Drenar todas las altas iniciadas antes de devolver o fallar. No dejar tareas huérfanas.
 await Promise.all(Array.from({length:Math.min(cantidad,concurrencia)},()=>trabajador()));
 ids.clear();emails.clear();tokens.clear();
 if(fallo||signal.aborted){valores.fill(undefined);if(fallo)throw error;throw cancelacion();}
 const duracionPreparacionMs=performance.now()-inicio;
 const resumen=()=>({cantidad,preparadas,consumidas,concurrencia,maxEnVuelo,enVuelo,duracionPreparacionMs});
 function tomar(){if(signal.aborted)throw cancelacion();if(consumidas>=cantidad)throw Error("Se agotaron las identidades declaradas del ensayo");const v=valores[consumidas];valores[consumidas++]=undefined;return v;}
 function verificarConsumo(){if(signal.aborted)throw cancelacion();if(preparadas!==cantidad||consumidas!==cantidad||enVuelo!==0)throw Error("Cantidad de identidades del ensayo no coincide con su consumo");return resumen();}
 return{tomar,verificarConsumo,resumen};
}
module.exports={prepararIdentidades};
