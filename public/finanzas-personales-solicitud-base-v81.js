"use strict";
(function(root){
 const ruta="/v81/movimientos";
 function exacto(x,ks){return x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===ks;}
 // Solo valida/expone la solicitud conservada. No consulta ni confirma registros financieros.
 function validar(s,ahora=null){try{
  if(!exacto(s,"body,path")||s.path!==ruta||!exacto(s.body,"fechaContable,id,montoCop,timestamp,tipo"))return false;const b=s.body;
  if(typeof b.id!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(b.id)||!["INGRESO","GASTO"].includes(b.tipo)||typeof b.montoCop!=="string"||!/^(?:0|[1-9]\d{0,14})(?:\.\d{1,2})?$/.test(b.montoCop))return false;
  const [e,d=""]=b.montoCop.split(".");if(BigInt(e)*100n+BigInt(d.padEnd(2,"0"))<=0n)return false;
  if(typeof b.fechaContable!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.fechaContable))return false;const f=Date.parse(b.fechaContable+"T00:00:00Z");if(!Number.isFinite(f)||new Date(f).toISOString().slice(0,10)!==b.fechaContable)return false;
  if(typeof b.timestamp!=="string"||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(b.timestamp))return false;
  const [y,m,day]=b.timestamp.slice(0,10).split("-").map(Number),c=new Date(0);c.setUTCFullYear(y,m-1,day);if(c.getUTCFullYear()!==y||c.getUTCMonth()!==m-1||c.getUTCDate()!==day)return false;
  const offset=b.timestamp.match(/([+-])(\d{2}):(\d{2})$/),t=Date.parse(b.timestamp);if(offset&&Number(offset[2])===14&&Number(offset[3])!==0||!Number.isFinite(t))return false;
  return ahora===null||Number.isFinite(ahora)&&f<=ahora&&t<=ahora+60000;
 }catch{return false;}}
 async function reciboValido(usuario,r,s,digerir){try{
  if(typeof usuario!=="string"||!/^[a-f0-9]{24}$/.test(usuario)||!validar(s)||!exacto(r,"certificaEstadoActual,confirmado,evento,modificaCaja,usuarioId,version")||r.version!==1||r.usuarioId!==usuario||r.confirmado!==true||r.modificaCaja!==false||r.certificaEstadoActual!==false)return false;
  const e=r.evento,b=s.body,conContexto=Object.hasOwn(e||{},"auditoriaCompromiso"),ks=(conContexto?"auditoriaCompromiso,":"")+"fechaContable,hashActual,hashAnterior,id,montoCentavos,timestamp,tipo,version";
  if(!exacto(e,ks)||e.id!==b.id||e.tipo!==b.tipo||e.fechaContable!==b.fechaContable||e.timestamp!==b.timestamp||typeof e.montoCentavos!=="string"||!/^[1-9]\d{0,16}$/.test(e.montoCentavos)||!Number.isSafeInteger(e.version)||e.version<1||! /^[a-f0-9]{64}$/.test(e.hashAnterior)||! /^[a-f0-9]{64}$/.test(e.hashActual)||e.version===1&&e.hashAnterior!=="0".repeat(64)||conContexto&&!/^[a-f0-9]{64}$/.test(e.auditoriaCompromiso))return false;
  const [entero,decimal=""]=b.montoCop.split(".");if(BigInt(e.montoCentavos)!==BigInt(entero)*100n+BigInt(decimal.padEnd(2,"0")))return false;
  const contenido=[e.id,usuario,e.tipo,e.montoCentavos,e.fechaContable,e.timestamp,null,null,null,e.version];if(conContexto)contenido.push(["FP_LEDGER_BASE_V81_CTX_V1",e.auditoriaCompromiso]);return await digerir(e.hashAnterior+":"+JSON.stringify(contenido))===e.hashActual;
 }catch{return false;}}
 function montar({documento,tokenActual,control,api,usuarioDeToken,digerir}){
  const boton=documento.getElementById("v81BaseConsultar"),estado=documento.getElementById("v81BaseEstado"),vista=documento.getElementById("v81BaseVista");if(!boton||!estado||!vista)return null;let revision=0;
  function limpiar(){revision++;vista.replaceChildren();estado.textContent="Consulta local: no confirma registros ni reenvía solicitudes.";}
  async function consultar(){limpiar();const t=tokenActual(),r=revision;if(!t){estado.textContent="Inicia sesión para consultar tus solicitudes conservadas.";return;}const vigente=()=>tokenActual()===t&&revision===r;
   try{const datos=await control().solicitudesLedgerBaseV81(t,vigente);if(!vigente())return;const fragmento=documento.createDocumentFragment();for(const fila of datos.filas){const bloque=documento.createElement("article"),titulo=documento.createElement("p"),detalle=documento.createElement("pre");titulo.textContent=(fila.solicitud.body.tipo==="INGRESO"?"Ingreso":"Gasto")+" · COP "+fila.solicitud.body.montoCop+" · "+fila.solicitud.body.fechaContable+" · referencia "+fila.id;detalle.textContent=fila.cuerpo;detalle.style.whiteSpace="pre-wrap";detalle.style.overflowWrap="anywhere";bloque.append(titulo,detalle);
    if(api&&usuarioDeToken&&digerir){const cotejo=documento.createElement("button"),resultado=documento.createElement("p");cotejo.type="button";cotejo.textContent="Consultar registro propio";cotejo.onclick=async()=>{if(!vigente()||cotejo.disabled)return;cotejo.disabled=true;resultado.textContent="Consultando recibo propio…";try{const leer=async()=>{const x=await control().solicitudesLedgerBaseV81(t,vigente),p=x.filas.find(p=>p.id===fila.id);if(!p||p.huella!==fila.huella||p.cuerpo!==fila.cuerpo)throw Error();};await leer();if(!vigente())return;const r=await api(ruta+"/recibos/"+encodeURIComponent(fila.id));if(!vigente())return;if(!await reciboValido(usuarioDeToken(t),r.recibo,fila.solicitud,digerir)||!vigente())throw Error();await leer();if(vigente())resultado.textContent="Registro histórico cotejado con esta solicitud. No acredita saldo actual. La solicitud sigue conservada.";}catch{if(vigente())resultado.textContent="No se pudo cotejar. Conserva la solicitud; la ausencia de recibo no prueba rechazo.";}finally{if(vigente())cotejo.disabled=false;}};bloque.append(cotejo,resultado);}
    fragmento.append(bloque);}vista.replaceChildren(fragmento);estado.textContent=datos.filas.length+" solicitud(es) originales conservadas. No confirma que estén registradas. "+(datos.referenciasSinCuerpo?"Hay "+datos.referenciasSinCuerpo+" referencia(s) antiguas sin cuerpo identificable; no se reconstruyen.":"");
   }catch(e){if(vigente()){vista.replaceChildren();estado.textContent="No se pudo verificar la copia local. Conserva los originales; no se envió nada.";}}
  }
  boton.onclick=consultar;limpiar();return{limpiar,consultar};
 }
 const api={ruta,validar,reciboValido,montar};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.SolicitudBaseV81Personal=api;
})(typeof window!=="undefined"?window:globalThis);
