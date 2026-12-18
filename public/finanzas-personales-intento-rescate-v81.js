"use strict";
(function(root){
 const MAX_ARCHIVO=12*1024*1024,uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(s);
 function montar({documento,tokenActual,copia,guardarArchivo,confirmar}){
  const ids=["intentoRescatePanel","intentoRescateId","intentoRescateFrase","intentoRescateArchivo","intentoRescateLeer","intentoRescateDescargar","intentoRescateAbrir","intentoRescateLimpiar","intentoRescateEstado","intentoRescateVista"],n=Object.fromEntries(ids.map(id=>[id,documento.getElementById(id)]));
  if(!Object.values(n).every(Boolean))return null;
  const panel=n.intentoRescatePanel,id=n.intentoRescateId,frase=n.intentoRescateFrase,archivo=n.intentoRescateArchivo,estado=n.intentoRescateEstado,vista=n.intentoRescateVista,botones=[n.intentoRescateLeer,n.intentoRescateDescargar,n.intentoRescateAbrir],controles=[...botones,id,frase,archivo];let revision=0,operacion=null;
  const habilitar=ocupado=>{for(const c of controles)c.disabled=ocupado;};
  function reiniciar(formulario=false){revision++;operacion=null;habilitar(false);vista.replaceChildren();estado.textContent="Sin comprobante revisado. Consulta un UUID propio o abre su copia cifrada; no cambia datos financieros.";if(formulario){id.value="";frase.value="";archivo.value="";}}
  function mostrar(r){
   const a=documento.createElement("article"),p=documento.createElement("p");p.textContent="Intento "+r.plan.intentoId+" · "+(r.plan.acuseConservado?"acuse local conservado":"sin acuse conservado")+". Fecha declarada por el cliente: "+r.plan.creadoEn+". No certifica saldo, éxito financiero ni historial completo.";p.style.overflowWrap="anywhere";a.append(p);
   for(const [titulo,raw]of [["Decisión original",r.paquete.decisionOriginal],["Acuse original",r.paquete.acuseOriginal]]){const h=documento.createElement("p"),pre=documento.createElement("pre");h.textContent=titulo;pre.textContent=raw===null?"No hay acuse conservado; su ausencia no demuestra éxito ni fracaso financiero.":raw;pre.style.whiteSpace="pre-wrap";pre.style.overflowWrap="anywhere";a.append(h,pre);}vista.replaceChildren(a);
  }
  async function ejecutar(fn){
   if(operacion)return;const t=tokenActual(),r=revision,entrada=id.value,f=archivo.files?.[0]??null,cantidad=archivo.files?.length??0,clave=frase.value,op={};frase.value="";operacion=op;habilitar(true);vista.replaceChildren();estado.textContent="Verificando comprobante…";
   const vigente=()=>operacion===op&&revision===r&&tokenActual()===t&&id.value===entrada&&(archivo.files?.[0]??null)===f&&(archivo.files?.length??0)===cantidad;
   try{if(!t)throw Error("SESION");await fn({t,id:entrada.trim(),f,cantidad,clave,vigente});}catch{if(vigente())estado.textContent="No pude verificar el comprobante. Revisa UUID, archivo, frase y usuario. Conserva los originales; no se borró, instaló ni registró dinero.";}finally{if(operacion===op){operacion=null;habilitar(false);}}
  }
  n.intentoRescateLeer.onclick=()=>ejecutar(async({t,id,vigente})=>{const r=await copia.leerIntentoRescate(t,id,vigente);if(!vigente())return;mostrar(r);estado.textContent="Comprobante local revisado. Conserva su UUID y descarga una copia cifrada con la frase aparte. No es historial completo ni custodia independiente.";});
  n.intentoRescateDescargar.onclick=()=>ejecutar(async({t,id,clave,vigente})=>{if(!uuid(id))throw Error("UUID");if(!await confirmar("Descargar el comprobante de este intento propio, con decisión y acuse si existe. No incluye la preparación ni otros intentos. Guarda UUID, archivo y frase aparte; no es respaldo completo ni custodia independiente.")){if(vigente())estado.textContent="Descarga cancelada; originales intactos.";return;}if(!vigente())return;const raw=await copia.exportarIntentoRescate(t,id,clave,vigente);if(!vigente())return;guardarArchivo(raw,"gruk-intento-rescate-"+id+".json");estado.textContent="Descarga cifrada solicitada. Verifica que puedes abrirla y guarda la frase aparte. No modifica originales ni restaura datos financieros.";});
  n.intentoRescateAbrir.onclick=()=>ejecutar(async({t,f,cantidad,clave,vigente})=>{if(cantidad!==1||!f||!Number.isSafeInteger(f.size)||f.size<1||f.size>MAX_ARCHIVO||typeof f.text!=="function")throw Error("ARCHIVO");const raw=await f.text();if(!vigente())return;const r=await copia.abrirIntentoRescate(t,raw,clave,vigente);if(!vigente())return;mostrar(r);estado.textContent="Copia de comprobante abierta en revisión, sin instalar ni activar. Conserva archivo, UUID y frase; no acredita saldo ni historial completo.";});
  n.intentoRescateLimpiar.onclick=()=>reiniciar(true);id.addEventListener("input",()=>reiniciar());archivo.addEventListener("change",()=>reiniciar());reiniciar(true);
  return{limpiar:()=>reiniciar(true),seleccionar(valor){if(!uuid(valor))return false;reiniciar(true);id.value=valor;panel.open=true;estado.textContent="UUID de recuperación listo para consultar. No se consultó ni modificó información financiera.";return true;}};
 }
 const api={montar,MAX_ARCHIVO};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.IntentoRescateInterfazV81Personal=api;
})(typeof window!=="undefined"?window:globalThis);
