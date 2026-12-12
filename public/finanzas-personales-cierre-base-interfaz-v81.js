"use strict";
(function(root){
 const Archivo=typeof module!=="undefined"&&module.exports?require("./finanzas-personales-cierre-base-v81"):root.CierreBaseV81Personal;
 const fallo=()=>Error("No se pudo verificar el cierre. Conserva solicitud, clave, decisión y recibos;404 no prueba rechazo.");
 function crearFlujo({almacenamiento,digerir,control,api,usuarioDeToken,invalidar=()=>{},ahora=()=>new Date()}){
  const archivo=Archivo.crearArchivo({almacenamiento,digerir});
  async function cotejar(t,f,v){const p=(await control().solicitudesLedgerBaseV81(t,v)).filas.find(p=>p.id===f.id);if(!v()||!p||p.huella!==f.huella||p.cuerpo!==f.cuerpo)throw fallo();}
  async function preparar(t,f,motivo,confirmado=false,v=()=>true){
   if(confirmado!==true)throw fallo();f=JSON.parse(JSON.stringify(f));const u=usuarioDeToken(t);await cotejar(t,f,v);const previo=await archivo.leer(u,f.id,v);let d=previo?.decision;
   if(!d){const fecha=ahora(),p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(fecha);d={solicitud:JSON.parse(f.cuerpo),timestamp:fecha.toISOString(),fechaContable:["year","month","day"].map(k=>p.find(x=>x.type===k).value).join("-"),motivoCierre:motivo,confirmacionCierre:true};}
   else if(d.motivoCierre!==motivo)throw fallo();invalidar();await control().prepararCierreBaseV81(t,f,d,true,v);await cotejar(t,f,v);return archivo.leer(u,f.id,v);
  }
  async function enviar(t,f,confirmado=false,v=()=>true){if(confirmado!==true)throw fallo();f=JSON.parse(JSON.stringify(f));await cotejar(t,f,v);const d=await archivo.leer(usuarioDeToken(t),f.id,v);if(!d||!v())throw fallo();invalidar();const r=await api(Archivo.ruta,{method:"POST",headers:{"Idempotency-Key":f.id},body:d.decisionOriginal,confirmarCierreBase:true});if(!v())throw fallo();return r;}
  async function consultar(t,f,v=()=>true){
   f=JSON.parse(JSON.stringify(f));const u=usuarioDeToken(t);await cotejar(t,f,v);const d=await archivo.leer(u,f.id,v);if(!d||!v())throw fallo();invalidar();const j=await api(Archivo.ruta+"/"+encodeURIComponent(f.id));
   if(!v()||!j||Object.keys(j).sort().join(",")!=="ok,recibo"||j.ok!==true||!await Archivo.reciboValido(u,j.recibo,f,d.decision,digerir)||!v())throw fallo();await cotejar(t,f,v);const a=await archivo.conservar(u,f.id,j.recibo,v);await cotejar(t,f,v);if(!a.estable())throw fallo();return{...a,recibo:JSON.parse(a.reciboOriginal)};
  }
  async function resolver(t,f,confirmado=false,v=()=>true){if(confirmado!==true)throw fallo();f=JSON.parse(JSON.stringify(f));const a=await consultar(t,f,v);if(!v()||!a.estable())throw fallo();if(!await control().confirmarCierreBaseV81(t,f,a.recibo,true,v))throw fallo();return true;}
  return{preparar,enviar,consultar,resolver,leer:(t,id,v)=>archivo.leer(usuarioDeToken(t),id,v),historial:(t,v)=>archivo.leerCatalogo(usuarioDeToken(t),v)};
 }
 function montar(o){
  const {documento,tokenActual,control,confirmar}=o,boton=documento.getElementById("baseCierreConsultar"),estado=documento.getElementById("baseCierreEstado"),vista=documento.getElementById("baseCierreVista"),historial=documento.getElementById("baseCierreHistorial"),botonH=documento.getElementById("baseCierreVerHistorial");if(!boton||!estado||!vista||!historial||!botonH)return null;
  const flujo=crearFlujo(o);let revision=0,ocupada=false;
  const pre=texto=>{const e=documento.createElement("pre");e.textContent=texto;e.style.whiteSpace="pre-wrap";e.style.overflowWrap="anywhere";return e;};
  function limpiar(){revision++;vista.replaceChildren();historial.replaceChildren();estado.textContent="El cierre conserva una decisión sin registrar dinero. Consulta propia requerida antes de resolver.";}
  async function consultar(){if(ocupada)return;limpiar();const t=tokenActual(),r=revision;if(!t)return;const v=()=>tokenActual()===t&&revision===r;
   ocupada=true;try{const filas=await control().solicitudesLedgerBaseV81(t,v);for(const f of filas.filas){
    const a=documento.createElement("article"),titulo=documento.createElement("p"),motivo=documento.createElement("input"),label=documento.createElement("label"),detalle=pre(""),respuesta=documento.createElement("p");titulo.textContent="Cerrar intención "+f.id+" · no devuelve dinero ni anula una compra real";motivo.maxLength=240;label.textContent="Motivo del cierre,8 a240 caracteres";label.append(motivo);a.append(titulo,pre(f.cuerpo),label,detalle,respuesta);
    const mostrar=async()=>{const d=await flujo.leer(t,f.id,v);if(!v())return;if(d){motivo.value=d.decision.motivoCierre;motivo.disabled=true;detalle.textContent=d.decisionOriginal+(d.reciboOriginal?"\nRecibo histórico: "+d.reciboOriginal:"");}};await mostrar();
    function accion(nombre,confirmacion,fn,terminar=false){const b=documento.createElement("button");b.type="button";b.textContent=nombre;b.onclick=async()=>{if(ocupada||!v()||confirmacion&&!confirmar(confirmacion))return;ocupada=true;b.disabled=true;respuesta.textContent="Verificando acción…";let exito=false;try{await fn();if(v()){await mostrar();exito=true;respuesta.textContent=terminar?"Pendiente resuelto con cierre propio conservado. Actualiza tus fuentes para consultar Disponible Hoy.":"Acción terminada. El pendiente se conserva hasta consultar y resolver explícitamente.";}}catch{if(v())respuesta.textContent="No se confirmó la acción. Conserva originales: consulta el recibo propio;404 no prueba rechazo. No se reenvió el movimiento financiero.";}finally{ocupada=false;if(v())b.disabled=false;}if(terminar&&exito&&v()){await consultar();estado.textContent="Pendiente resuelto; decisión y recibo siguen en el historial. Disponible Hoy requiere una nueva consulta consistente.";}};a.append(b);}
    accion("Conservar decisión de cierre","Confirmo cerrar esta intención con su misma clave. No devuelve dinero ni anula una compra real. La decisión permanecerá conservada.",()=>flujo.preparar(t,f,motivo.value,true,v));
    accion("Enviar mismo cierre","Enviar únicamente la decisión de cierre conservada con la misma clave. No registra el ingreso o gasto original.",()=>flujo.enviar(t,f,true,v));
    accion("Consultar cierre propio",null,()=>flujo.consultar(t,f,v));
    accion("Resolver pendiente con cierre","Consultar de nuevo el recibo propio, conservarlo y resolver este pendiente. No acredita saldo actual.",()=>flujo.resolver(t,f,true,v),true);
    if(!v())return;vista.append(a);
   }if(v())estado.textContent=filas.filas.length+" intención(es) conservadas. Elegir cierre bloquea nuevos envíos financieros hasta resolver con evidencia propia. Esta pestaña no es un backup independiente.";
   }catch{if(v())estado.textContent="No se pudo verificar el control. Conserva originales; ninguna solicitud fue enviada.";}finally{ocupada=false;}
  }
  async function verHistorial(){if(ocupada)return;limpiar();const t=tokenActual(),r=revision;if(!t)return;const v=()=>tokenActual()===t&&revision===r;ocupada=true;try{const h=await flujo.historial(t,v);if(!v())return;for(const x of h.filas){const a=documento.createElement("article"),p=documento.createElement("p");p.textContent=x.tipo+" · "+x.id+" · evidencia histórica, no saldo actual";a.append(p,pre(x.fila.cuerpo),pre(x.decisionOriginal));if(x.reciboOriginal)a.append(pre(x.reciboOriginal));historial.append(a);}estado.textContent=h.filas.length+" evidencia(s) conservadas. Puede haber decisiones sin cierre confirmado. Usa Descargar copia cifrada de cierres para guardarlas aparte; cerrar la pestaña puede perderlas.";}catch{if(v())estado.textContent="Historial no verificable. Conserva originales; no se borró ni envió nada.";}finally{ocupada=false;}}
  boton.onclick=consultar;botonH.onclick=verHistorial;limpiar();return{limpiar,consultar,verHistorial};
 }
 const api={crearFlujo,montar};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CierreBaseInterfazV81Personal=api;
})(typeof window!=="undefined"?window:globalThis);
