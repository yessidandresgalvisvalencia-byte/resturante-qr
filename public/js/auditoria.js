"use strict";

function escaparAuditoriaGRUK(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

async function inicializarAuditoriaGRUK() {
  inicializarAuditoriaFinancieraGRUK();
  inicializarAlertasAuditoriaGRUK();
  const contenedor = document.getElementById("auditoriaGRUK");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando auditoría...</p>";

  try {
    const res = await grukFetch("/api/cerebro/auditoria?limit=100");
    const data = await res.json();

    if (!res.ok || !data.ok) {
      throw new Error(data.error || "No fue posible consultar la auditoría.");
    }

    const eventos = Array.isArray(data.eventos) ? data.eventos : [];
    if (!eventos.length) {
      contenedor.innerHTML = "<p>Todavía no hay revisiones registradas.</p>";
      return;
    }

    contenedor.innerHTML = eventos.map((evento) => {
      const fecha = evento.createdAt
        ? new Date(evento.createdAt).toLocaleString("es-CO")
        : "Sin fecha";

      return `<div class="card">
        <h3>${escaparAuditoriaGRUK(evento.accion)} · ${escaparAuditoriaGRUK(evento.departamento || "SIN_DEPARTAMENTO")}</h3>
        <p><strong>Tipo:</strong> ${escaparAuditoriaGRUK(evento.tipo || "EVENTO")}</p>
        <p><strong>Quién lo hizo:</strong> ${escaparAuditoriaGRUK(evento.actor || "HUMANO")}</p>
        <p><strong>Usuario:</strong> ${escaparAuditoriaGRUK(evento.usuarioId || "Sistema")}</p>
        <p><strong>Qué se revisó:</strong> ${escaparAuditoriaGRUK(evento.tarea || "No disponible")}</p>
        <p><strong>Qué se está midiendo:</strong> ${escaparAuditoriaGRUK(evento.kpi_a_medir || "No disponible")}</p>
        <p><strong>Rol:</strong> ${escaparAuditoriaGRUK(evento.rol || "No disponible")}</p>
        ${evento.modelo ? `<p><strong>Modelo IA:</strong> ${escaparAuditoriaGRUK(evento.modelo)}</p>` : ""}
        <p><strong>Fecha:</strong> ${escaparAuditoriaGRUK(fecha)}</p>
        <p><strong>Situación:</strong> ${escaparAuditoriaGRUK(evento.situacion || "No disponible")}</p>
      </div>`;
    }).join("");
  } catch (error) {
    console.error("Auditoría GRUK:", error);
    contenedor.innerHTML = "<p>No fue posible cargar la auditoría.</p>";
  }
}

function inicializarAuditoriaFinancieraGRUK(){
 const form=document.getElementById("auditoriaFinancieraForm"),out=document.getElementById("auditoriaFinancieraResultado");
 if(!form||!out||form.dataset.inicializado)return;
 form.dataset.inicializado="1";
 const cuenta=form.elements.cuentaId,estadoCuenta=document.getElementById("auditoriaCuentaEstado"),boton=form.querySelector("button");
 const token=localStorage.getItem("grukAuthToken");
 const vigente=()=>form.isConnected&&localStorage.getItem("grukAuthToken")===token;
 const hoy=new Date().toISOString().slice(0,10);
 const inicio=new Date(hoy+"T00:00:00Z");inicio.setUTCDate(inicio.getUTCDate()-6);
 form.elements.desde.value=inicio.toISOString().slice(0,10);form.elements.hasta.value=hoy;
 (async()=>{
  try{
   // JWT claims only choose the requested branch; the server independently authorizes it.
   const parte=token?.split(".")[1];if(!parte)throw Error("sesion");
   const base=parte.replace(/-/g,"+").replace(/_/g,"/");
   const claims=JSON.parse(atob(base.padEnd(Math.ceil(base.length/4)*4,"=")));
   if(typeof claims.sedeId!=="string"||!/^[a-f0-9]{24}$/i.test(claims.sedeId))throw Error("sede");
   const res=await grukFetch("/api/tesoreria/cuentas?sedeId="+encodeURIComponent(claims.sedeId),{cache:"no-store"});
   const body=await res.json();if(!vigente())return;
   if(!res.ok||!body.ok||!Array.isArray(body.cuentas))throw Error("cuentas");
   const cuentas=body.cuentas.filter(x=>typeof x._id==="string"&&/^[a-f0-9]{24}$/i.test(x._id)&&typeof x.nombre==="string"&&x.nombre.trim()&&String(x.sedeId)===claims.sedeId);
   cuenta.replaceChildren(new Option("Selecciona una cuenta",""));
   for(const x of cuentas)cuenta.add(new Option(x.nombre,x._id));
   if(!cuentas.length){estadoCuenta.textContent="Todavía no tienes cuentas de dinero disponibles en esta sede. Registra una caja o cuenta bancaria en Tesorería para poder revisarla.";return;}
   if(cuentas.length===1)cuenta.value=cuentas[0]._id;
   cuenta.disabled=false;boton.disabled=false;
   estadoCuenta.textContent="Selecciona la cuenta que deseas revisar. Las fechas ya están preparadas para los últimos 7 días.";
  }catch{if(vigente())estadoCuenta.textContent="No pudimos cargar tus cuentas. Vuelve a abrir esta pantalla o revisa tus permisos.";}
 })();

 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const button=form.querySelector("button");
  if(button.disabled)return;
  button.disabled=true;out.textContent="Revisando los movimientos de dinero…";
  try{
   const data=new FormData(form);
   const desde=new Date(data.get("desde")+"T00:00:00Z"),hasta=new Date(data.get("hasta")+"T00:00:00Z");
   hasta.setUTCDate(hasta.getUTCDate()+1);
   if(!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde>=hasta||hasta-desde>32*86400000){out.textContent="Elige fechas válidas: la fecha inicial no puede ser posterior a la final y el período no puede superar 32 días.";return;}
   const params=new URLSearchParams({cuentaId:data.get("cuentaId"),desde:desde.toISOString().replace(".000Z","Z"),hasta:hasta.toISOString().replace(".000Z","Z")});
   const res=await grukFetch("/api/cerebro/auditoria/financiera?"+params);
   const body=await res.json();
   if(!res.ok||!body.ok||!Array.isArray(body.informe?.controles))throw Error("consulta");
   const informe=body.informe;
   out.replaceChildren();
   const add=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=String(value??"");parent.appendChild(el);return el;};
   const estados={SATISFACTORIO:"Sin problemas detectados en lo revisado",HALLAZGO:"Hay situaciones por revisar",NO_EVALUABLE:"Falta información para revisar",ERROR:"No se pudo completar la revisión"};
   const etiqueta=v=>estados[v]||String(v??"No disponible").replaceAll("_"," ").toLowerCase();
   add(out,"h3","Resultado: "+etiqueta(informe.estado));
   add(out,"p","Información disponible para la revisión: "+etiqueta(informe.cobertura));
   for(const estado of ["SATISFACTORIO","HALLAZGO","NO_EVALUABLE","ERROR"])add(out,"p",etiqueta(estado)+": "+(informe.resumen?.[estado]??"No disponible"));
   const diagnostico=informe.diagnostico;
   if(Array.isArray(diagnostico?.conclusiones)){
    const panel=add(out,"section","");panel.className="card";
    add(panel,"h3","Diagnóstico financiero");
    add(panel,"p","Conclusiones limitadas a la evidencia disponible. No constituye una opinión de auditoría.");
    const etiquetas={IRREGULARIDAD_EN_ALCANCE:"Irregularidad detectada",LIMITACION_TECNICA:"Limitación técnica",EVIDENCIA_PENDIENTE:"Evidencia pendiente",CONTROL_SATISFACTORIO_EN_ALCANCE:"Control satisfactorio en alcance"};
    for(const c of diagnostico.conclusiones){
     const item=add(panel,"section","");
     add(item,"h4",c.control+" · "+(etiquetas[c.naturaleza]||"Sin clasificación"));
     add(item,"p","Código: "+c.codigo);
     add(item,"p","Prioridad: "+(c.clasificacion?.prioridad||"No determinada"));
     add(item,"p","Recomendación: "+(c.clasificacion?.accion||"Consultar evidencia del control"));
     add(item,"p","Período: "+(c.referencia?.periodo||"No disponible"));
     add(item,"p","Fraude y materialidad: no determinados.");
    }
   }
   for(const c of informe.controles){
    const card=add(out,"section","");card.className="card";
    add(card,"h4",c.control+" · "+etiqueta(c.estado));
    add(card,"p",c.codigo);
    const details=add(card,"details","");
    add(details,"summary","Evidencia disponible");
    add(details,"pre",JSON.stringify(c.evidencia??{},null,2));
   }
  }catch{out.textContent="No pudimos completar la revisión. Comprueba la cuenta seleccionada y las fechas, o consulta con el administrador.";}
  finally{button.disabled=false;}
 });
}

function inicializarAlertasAuditoriaGRUK(){
 const form=document.getElementById("auditoriaFinancieraForm");
 if(!form||form.dataset.alertasInicializadas)return;
 form.dataset.alertasInicializadas="1";
 const panel=document.createElement("section");panel.setAttribute("aria-live","polite");
 const h=document.createElement("h3");h.textContent="Avisos sobre tus finanzas";panel.appendChild(h);
 const estado=document.createElement("p");estado.textContent="Conectando los avisos…";panel.appendChild(estado);
 const lista=document.createElement("ul");panel.appendChild(lista);form.before(panel);
 const token=localStorage.getItem("grukAuthToken");
 if(!token||typeof window.io!=="function"){estado.textContent="No se pudo conectar a los avisos.";return;}
 const socket=window.io({auth:{token},forceNew:true});
 const vistas=new Set();
 const cerrar=()=>{socket.disconnect();lista.replaceChildren();};
 const observer=new MutationObserver(()=>{if(!panel.isConnected){cerrar();observer.disconnect();window.removeEventListener("storage",cambio);}});
 const cambio=()=>{if(localStorage.getItem("grukAuthToken")!==token)cerrar();};
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener("storage",cambio);
 socket.on("connect",()=>{estado.textContent="Conexión de avisos disponible.";});
 socket.on("disconnect",()=>{estado.textContent="Se perdió la conexión de avisos.";});
 socket.on("connect_error",()=>{estado.textContent="No se pudo conectar a los avisos.";});
 socket.on("gruk:auditoria:alerta",(a,ack)=>{
  if(localStorage.getItem("grukAuthToken")!==token||!panel.isConnected){cerrar();return;}
  if(!a||typeof a.clave!=="string")return;
  if(vistas.has(a.clave)){if(typeof ack==="function")ack({clave:a.clave,recibida:true});return;}
  vistas.add(a.clave);
  const li=document.createElement("li");li.textContent=[a.tipo,a.control,a.prioridad,a.codigo].join(" · ");lista.prepend(li);
  if(lista.children.length>50)lista.lastElementChild.remove();
  if(vistas.size>1000)vistas.delete(vistas.values().next().value);
  if(typeof ack==="function")ack({clave:a.clave,recibida:true});
 });
}
