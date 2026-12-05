"use strict";

function escaparAuditoriaGRUK(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

async function inicializarAuditoriaGRUK() {
  inicializarAuditoriaFinancieraGRUK();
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
