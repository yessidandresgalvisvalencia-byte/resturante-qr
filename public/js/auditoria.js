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
      contenedor.innerHTML = "<p>No existen eventos auditados todavía.</p>";
      return;
    }

    contenedor.innerHTML = eventos.map((evento) => {
      const fecha = evento.createdAt
        ? new Date(evento.createdAt).toLocaleString("es-CO")
        : "Sin fecha";

      return `<div class="card">
        <h3>${escaparAuditoriaGRUK(evento.accion)} · ${escaparAuditoriaGRUK(evento.departamento || "SIN_DEPARTAMENTO")}</h3>
        <p><strong>Tipo:</strong> ${escaparAuditoriaGRUK(evento.tipo || "EVENTO")}</p>
        <p><strong>Actor:</strong> ${escaparAuditoriaGRUK(evento.actor || "HUMANO")}</p>
        <p><strong>Usuario:</strong> ${escaparAuditoriaGRUK(evento.usuarioId || "Sistema")}</p>
        <p><strong>Tarea:</strong> ${escaparAuditoriaGRUK(evento.tarea || "No disponible")}</p>
        <p><strong>KPI:</strong> ${escaparAuditoriaGRUK(evento.kpi_a_medir || "No disponible")}</p>
        <p><strong>Rol:</strong> ${escaparAuditoriaGRUK(evento.rol || "No disponible")}</p>
        ${evento.modelo ? `<p><strong>Modelo IA:</strong> ${escaparAuditoriaGRUK(evento.modelo)}</p>` : ""}
        <p><strong>Fecha:</strong> ${escaparAuditoriaGRUK(fecha)}</p>
        <p><strong>Contexto:</strong> ${escaparAuditoriaGRUK(evento.situacion || "No disponible")}</p>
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
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const button=form.querySelector("button");
  if(button.disabled)return;
  button.disabled=true;out.textContent="Consultando evidencias...";
  try{
   const data=new FormData(form);
   const desde=new Date(data.get("desde")+"T00:00:00Z"),hasta=new Date(data.get("hasta")+"T00:00:00Z");
   hasta.setUTCDate(hasta.getUTCDate()+1);
   if(!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde>=hasta||hasta-desde>32*86400000)throw Error("periodo");
   const params=new URLSearchParams({cuentaId:data.get("cuentaId"),desde:desde.toISOString().replace(".000Z","Z"),hasta:hasta.toISOString().replace(".000Z","Z")});
   const res=await grukFetch("/api/cerebro/auditoria/financiera?"+params);
   const body=await res.json();
   if(!res.ok||!body.ok||!Array.isArray(body.informe?.controles))throw Error("consulta");
   const informe=body.informe;
   out.replaceChildren();
   const add=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=String(value??"");parent.appendChild(el);return el;};
   add(out,"h3","Resultado: "+informe.estado);
   add(out,"p","Cobertura: "+informe.cobertura);
   for(const estado of ["SATISFACTORIO","HALLAZGO","NO_EVALUABLE","ERROR"])add(out,"p",estado+": "+(informe.resumen?.[estado]??"No disponible"));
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
    add(card,"h4",c.control+" · "+c.estado);
    add(card,"p",c.codigo);
    const details=add(card,"details","");
    add(details,"summary","Evidencia disponible");
    add(details,"pre",JSON.stringify(c.evidencia??{},null,2));
   }
  }catch{out.textContent="No fue posible completar la auditoría. Verifica la cuenta, el período y los permisos.";}
  finally{button.disabled=false;}
 });
}

function inicializarAlertasAuditoriaGRUK(){
 const form=document.getElementById("auditoriaFinancieraForm");
 if(!form||form.dataset.alertasInicializadas)return;
 form.dataset.alertasInicializadas="1";
 const panel=document.createElement("section");panel.setAttribute("aria-live","polite");
 const h=document.createElement("h3");h.textContent="Alertas financieras en tiempo real";panel.appendChild(h);
 const estado=document.createElement("p");estado.textContent="Conectando alertas...";panel.appendChild(estado);
 const lista=document.createElement("ul");panel.appendChild(lista);form.before(panel);
 const token=localStorage.getItem("grukAuthToken");
 if(!token||typeof window.io!=="function"){estado.textContent="Canal de alertas no disponible.";return;}
 const socket=window.io({auth:{token},forceNew:true});
 const vistas=new Set();
 const cerrar=()=>{socket.disconnect();lista.replaceChildren();};
 const observer=new MutationObserver(()=>{if(!panel.isConnected){cerrar();observer.disconnect();window.removeEventListener("storage",cambio);}});
 const cambio=()=>{if(localStorage.getItem("grukAuthToken")!==token)cerrar();};
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener("storage",cambio);
 socket.on("connect",()=>{estado.textContent="Canal conectado.";});
 socket.on("disconnect",()=>{estado.textContent="Canal desconectado.";});
 socket.on("connect_error",()=>{estado.textContent="Canal de alertas no disponible.";});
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
