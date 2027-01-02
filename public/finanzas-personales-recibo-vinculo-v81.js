"use strict";
(function(root){
 const Portable=typeof module!=="undefined"&&module.exports?require("./finanzas-personales-diario-portable"):root.CopiaDiarioManualPersonal;
 const VERSION="FP_RECIBO_VINCULO_HISTORICO_V81_V1",MAX_ARCHIVO=65536;
 const oid=x=>typeof x==="string"&&/^[a-f0-9]{24}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const falla=()=>Error("Recibo no verificable; conserva el archivo y consulta de nuevo. No confirma rechazo de una solicitud pendiente.");
 function exacto(x,ks){return x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join(",")===ks.split(",").sort().join(",");}
 function fecha(x,ahora){return typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x&&Date.parse(x)<=ahora;}
 function canon(x){if(x===null||typeof x!=="object")return JSON.stringify(x);return Array.isArray(x)?"["+x.map(canon).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canon(x[k])).join(",")+"}";}
 function validarRecibo(r,movimientoId,ahora=Date.now()){
  if(!oid(movimientoId)||!Number.isFinite(ahora)||!r)throw falla();
  const c=r.contextoAuditoria,legado=c?.origen==="LEGADO_SIN_CONTEXTO";
  if(!exacto(r,"movimientoId,cuentaId,evidencia,confirmadoEn,contextoAuditoria,modificaSaldo,certificaSaldoBancario"+(legado?"":",versionAuditoria,hashActual"))||r.movimientoId!==movimientoId||!oid(r.cuentaId)||typeof r.evidencia!=="string"||r.evidencia.trim().length<12||r.evidencia.length>240||!fecha(r.confirmadoEn,ahora)||r.modificaSaldo!==false||r.certificaSaldoBancario!==false)throw falla();
  if(legado){if(!exacto(c,"origen,identidadDispositivoVerificada,ipExpuesta"))throw falla();}
  else{
   if(r.versionAuditoria!==1||!hex(r.hashActual)||r.evidencia!==r.evidencia.trim()||!exacto(c,"origen,capturadoEn,red,dispositivoDeclarado,navegadorDeclarado,identidadDispositivoVerificada,ipExpuesta")||!fecha(c.capturadoEn,ahora))throw falla();
   if(c.origen==="HTTP_SOCKET"){
    if(c.red!=="PEER_SOCKET_NO_CLIENTE_VERIFICADO"||!["MOVIL","ESCRITORIO","DESCONOCIDO","NO_OBSERVADO"].includes(c.dispositivoDeclarado)||!["CHROMIUM","FIREFOX","SAFARI","OTRO","NO_OBSERVADO"].includes(c.navegadorDeclarado))throw falla();
   }else if(c.origen!=="INTERNO_SIN_RED"||c.red!=="NO_OBSERVADA"||c.dispositivoDeclarado!=="NO_OBSERVADO"||c.navegadorDeclarado!=="NO_OBSERVADO")throw falla();
  }
  if(c.identidadDispositivoVerificada!==false||c.ipExpuesta!==false)throw falla();
  return JSON.parse(JSON.stringify(r));
 }
 function paquete(usuarioId,recibo){if(!oid(usuarioId))throw falla();return{version:VERSION,usuarioId,recibo:validarRecibo(recibo,recibo?.movimientoId)};}
 function validarPaquete(p,usuarioId){if(!oid(usuarioId)||!exacto(p,"version,usuarioId,recibo")||p.version!==VERSION||p.usuarioId!==usuarioId)throw falla();return paquete(usuarioId,p.recibo);}
 function portable(usuarioId,original,crypto){
  if(!Portable||!oid(usuarioId))throw falla();
  return Portable.crear({crypto,diario:{extraer:()=>validarPaquete(original,usuarioId),planRecuperacion:(_t,p)=>validarPaquete(p,usuarioId)}});
 }
 async function exportar(p,frase,vigente=()=>true,crypto=root.crypto){const original=validarPaquete(p,p?.usuarioId);return portable(original.usuarioId,original,crypto).exportar(original.usuarioId,frase,vigente);}
 async function abrir(usuarioId,archivo,frase,vigente=()=>true,crypto=root.crypto){if(typeof archivo!=="string"||new TextEncoder().encode(archivo).length>MAX_ARCHIVO)throw falla();const x=await portable(usuarioId,null,crypto).abrir(usuarioId,archivo,frase,vigente);return validarPaquete(x.paquete,usuarioId);}
 function montar({documento=root.document,api,tokenActual,usuarioDeToken,descargar,crypto=root.crypto}){
  const ids=["vhMovimiento","vhConsultar","vhEstado","vhDetalle","vhFrase","vhExportar","vhArchivo","vhRecuperar","vhCotejar"],n=Object.fromEntries(ids.map(id=>[id,documento.getElementById(id)]));if(ids.some(id=>!n[id]))return null;
  let revision=0,ocupado=false,actual=null,esperado=null;
  const vigente=(t,v)=>Boolean(t)&&tokenActual()===t&&revision===v;
  const habilitar=()=>{n.vhMovimiento.disabled=n.vhArchivo.disabled=n.vhFrase.disabled=n.vhConsultar.disabled=n.vhRecuperar.disabled=ocupado;n.vhExportar.disabled=ocupado||!actual;n.vhCotejar.disabled=ocupado||!esperado;};
  function limpiar(){revision++;ocupado=false;actual=esperado=null;for(const id of ["vhMovimiento","vhFrase","vhArchivo"])n[id].value="";n.vhDetalle.replaceChildren();n.vhEstado.textContent="";habilitar();}
  function mostrar(p,estado){n.vhDetalle.replaceChildren();const r=p.recibo,c=r.contextoAuditoria;for(const texto of [estado,"Movimiento: "+r.movimientoId,"Cuenta de origen declarada: "+r.cuentaId,"Evidencia conservada: "+r.evidencia,"Confirmado en: "+r.confirmadoEn,c.origen==="LEGADO_SIN_CONTEXTO"?"Registro legado sin contexto conservado; no se inventa evidencia retrospectiva.":"Contexto: "+c.origen+" · "+c.capturadoEn+" · dispositivo declarado "+c.dispositivoDeclarado+" / "+c.navegadorDeclarado+" (sin verificar).",r.hashActual?"Hash de referencia del servidor: "+r.hashActual:"Sin hash contextual histórico.","No mueve caja, no verifica saldo bancario ni acredita la elegibilidad actual de la cuenta. El hash no es un ancla independiente ni se recalcula en esta pantalla."]){const el=documento.createElement("p");el.textContent=texto;n.vhDetalle.append(el);}}
  async function ejecutar(accion){if(ocupado)return;const t=tokenActual(),v=++revision;if(!t||!oid(usuarioDeToken(t)))return;ocupado=true;habilitar();try{await accion(t,v);}catch{if(vigente(t,v)){actual=null;n.vhEstado.textContent="No se pudo verificar. Conserva el archivo y la referencia: un recibo ausente no confirma rechazo. No se reenvió ninguna confirmación.";}}finally{if(revision===v){ocupado=false;habilitar();}}}
  async function consultar(t,v,previo){
   const id=previo?previo.recibo.movimientoId:n.vhMovimiento.value.trim();if(!oid(id))throw falla();
   actual=null;habilitar();const j=await api("/v81/vinculos-historicos/recibos/"+id,{method:"GET"});if(!vigente(t,v))return;
   if(!exacto(j,"ok,recibo")||j.ok!==true)throw falla();const p=paquete(usuarioDeToken(t),validarRecibo(j.recibo,id));
   if(previo&&canon(p)!==canon(previo))throw falla();if(!vigente(t,v))return;actual=p;esperado=null;n.vhMovimiento.value=id;mostrar(p,"Recibo propio consultado en el servidor en esta sesión.");n.vhEstado.textContent="Confirmación histórica consultada por GET; no se creó ni reenvió un vínculo.";
  }
  n.vhConsultar.onclick=()=>ejecutar((t,v)=>{esperado=null;n.vhDetalle.replaceChildren();return consultar(t,v,null);});
  n.vhMovimiento.oninput=()=>{revision++;ocupado=false;actual=esperado=null;n.vhDetalle.replaceChildren();n.vhEstado.textContent="Referencia cambiada; consulta su propio recibo.";habilitar();};
  n.vhCotejar.onclick=()=>ejecutar((t,v)=>consultar(t,v,esperado));
  n.vhExportar.onclick=()=>ejecutar(async(t,v)=>{const p=actual;if(!p)throw falla();const frase=n.vhFrase.value;n.vhFrase.value="";const archivo=await exportar(p,frase,()=>vigente(t,v)&&actual===p,crypto);if(!vigente(t,v)||actual!==p)return;
   if(descargar)await descargar(archivo);else{const blob=new root.Blob([archivo],{type:"application/json"}),url=root.URL.createObjectURL(blob),a=documento.createElement("a");a.href=url;a.download="gruk-recibo-vinculo-v81.grukfp";a.click();root.setTimeout(()=>root.URL.revokeObjectURL(url),1000);}if(vigente(t,v))n.vhEstado.textContent="Copia cifrada descargada. Guarda archivo y frase por separado; no reemplaza un respaldo independiente.";
  });
  n.vhRecuperar.onclick=()=>ejecutar(async(t,v)=>{const f=n.vhArchivo.files?.[0],frase=n.vhFrase.value;n.vhFrase.value="";if(!f||!Number.isSafeInteger(f.size)||f.size<1||f.size>MAX_ARCHIVO)throw falla();const texto=await f.text();if(!vigente(t,v))return;const p=await abrir(usuarioDeToken(t),texto,frase,()=>vigente(t,v),crypto);if(!vigente(t,v))return;actual=null;esperado=p;n.vhMovimiento.value=p.recibo.movimientoId;mostrar(p,"COPIA SIN COTEJAR: no acredita una consulta actual al servidor.");n.vhEstado.textContent="Copia abierta solo en memoria. Pulsa Cotejar copia por GET; importar no consulta ni reenvía solicitudes.";
  });
  habilitar();return{limpiar};
 }
 const out={validarRecibo,paquete,validarPaquete,exportar,abrir,montar,canon,MAX_ARCHIVO,VERSION};if(typeof module!=="undefined"&&module.exports)module.exports=out;else root.ReciboVinculoV81Personal=out;
})(typeof window!=="undefined"?window:globalThis);
