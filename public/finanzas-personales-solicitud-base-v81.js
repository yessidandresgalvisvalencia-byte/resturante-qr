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
 function montar({documento,tokenActual,control}){
  const boton=documento.getElementById("v81BaseConsultar"),estado=documento.getElementById("v81BaseEstado"),vista=documento.getElementById("v81BaseVista");if(!boton||!estado||!vista)return null;let revision=0;
  function limpiar(){revision++;vista.replaceChildren();estado.textContent="Consulta local: no confirma registros ni reenvía solicitudes.";}
  async function consultar(){limpiar();const t=tokenActual(),r=revision;if(!t){estado.textContent="Inicia sesión para consultar tus solicitudes conservadas.";return;}const vigente=()=>tokenActual()===t&&revision===r;
   try{const datos=await control().solicitudesLedgerBaseV81(t,vigente);if(!vigente())return;const fragmento=documento.createDocumentFragment();for(const fila of datos.filas){const bloque=documento.createElement("article"),titulo=documento.createElement("p"),detalle=documento.createElement("pre");titulo.textContent=(fila.solicitud.body.tipo==="INGRESO"?"Ingreso":"Gasto")+" · COP "+fila.solicitud.body.montoCop+" · "+fila.solicitud.body.fechaContable+" · referencia "+fila.id;detalle.textContent=fila.cuerpo;detalle.style.whiteSpace="pre-wrap";detalle.style.overflowWrap="anywhere";bloque.append(titulo,detalle);fragmento.append(bloque);}vista.replaceChildren(fragmento);estado.textContent=datos.filas.length+" solicitud(es) originales conservadas. No confirma que estén registradas. "+(datos.referenciasSinCuerpo?"Hay "+datos.referenciasSinCuerpo+" referencia(s) antiguas sin cuerpo identificable; no se reconstruyen.":"");
   }catch(e){if(vigente()){vista.replaceChildren();estado.textContent="No se pudo verificar la copia local. Conserva los originales; no se envió nada.";}}
  }
  boton.onclick=consultar;limpiar();return{limpiar,consultar};
 }
 const api={ruta,validar,montar};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.SolicitudBaseV81Personal=api;
})(typeof window!=="undefined"?window:globalThis);
