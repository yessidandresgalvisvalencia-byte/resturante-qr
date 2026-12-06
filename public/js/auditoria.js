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
 const form=document.getElementById("auditoriaFinancieraForm"),out=document.getElementById("auditoriaFinancieraResultado"),general=document.getElementById("auditoriaGeneral");
 if(!form||!out||!general||form.dataset.inicializado)return;
 form.dataset.inicializado="1";
 const cuenta=form.elements.cuentaId,estadoCuenta=document.getElementById("auditoriaCuentaEstado"),boton=form.querySelector("button");
 const token=localStorage.getItem("grukAuthToken"),vigente=()=>form.isConnected&&localStorage.getItem("grukAuthToken")===token;
 const hoy=new Date().toISOString().slice(0,10),inicio=new Date(hoy+"T00:00:00Z"),ayer=new Date(inicio);
 inicio.setUTCDate(inicio.getUTCDate()-7);ayer.setUTCDate(ayer.getUTCDate()-1);
 const primeros=inicio.toISOString().slice(0,10),ultimos=ayer.toISOString().slice(0,10);
 form.elements.desde.value=primeros;form.elements.hasta.value=ultimos;
 let cuentas=[],ocupado=false,claims=null,cargadas=false;
 const configurar=document.getElementById("auditoriaConfigurarDinero");
 configurar?.addEventListener("click",async()=>{if(typeof cargarModuloGRUK!=="function")return;await cargarModuloGRUK("finanzas");const campo=document.getElementById("tesoreriaNombreCuenta");if(!campo)return;const grupo=campo.closest("[data-finance-group]")?.dataset.financeGroup;for(const tab of document.querySelectorAll("[data-finance-tab]"))if(tab.dataset.financeTab===grupo)tab.click();campo.scrollIntoView({block:"center"});campo.focus();});
 const add=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=String(value??"");parent.appendChild(el);return el;};
 const estados={SATISFACTORIO:"Sin problemas detectados en lo revisado",HALLAZGO:"Hay un problema por revisar",NO_EVALUABLE:"Falta información para comprobarlo",ERROR:"No se pudo comprobar este punto",HALLAZGOS:"Hay situaciones por revisar",INCOMPLETA:"Falta información para terminar la revisión",CONTROLES_SATISFACTORIOS:"Sin problemas detectados en los puntos revisados",INSUFICIENTE:"Información insuficiente"};
 const etiqueta=v=>estados[v]||"Consulta el detalle de la revisión";
 const temas={"AF-C001":"Registros de dinero","AF-C002":"Pagos recibidos","AF-C003":"Movimientos repetidos","AF-C004":"Dinero registrado y saldo real","AF-C005":"Información contable","AF-C006":"Movimientos anulados o devueltos","AF-C007":"Comprobar que el dinero cuadre"};
 const prioridad=v=>({CRITICA:"Revisar cuanto antes",ALTA:"Revisar pronto",MEDIA:"Requiere atención",BAJA:"Revisar cuando puedas",REVISION:"Requiere atención",REVISION_PRIORITARIA:"Revisar pronto"})[v]||"Consultar el detalle";
 const botones=()=>{general.disabled=ocupado||!cargadas;boton.disabled=ocupado||!cargadas;cuenta.disabled=ocupado||!cuentas.length;};
 (async()=>{
  try{
   const parte=token?.split(".")[1];if(!parte)throw Error("sesion");
   const base=parte.replace(/-/g,"+").replace(/_/g,"/");
   claims=JSON.parse(atob(base.padEnd(Math.ceil(base.length/4)*4,"=")));
   if(![claims.sedeId,claims.empresaId].every(v=>typeof v==="string"&&/^[a-f0-9]{24}$/i.test(v))){estadoCuenta.textContent="Para revisar el dinero de tu negocio, cierra sesión y vuelve a entrar. Si sigue apareciendo este aviso, tu negocio necesita tener una sede vinculada.";return;}
   const res=await grukFetch("/api/tesoreria/cuentas?sedeId="+encodeURIComponent(claims.sedeId),{cache:"no-store"});
   const body=await res.json();if(!vigente())return;
   if(!res.ok||!body.ok||!Array.isArray(body.cuentas))throw Error("cuentas");
   const unicas=new Map();
   for(const x of body.cuentas){if(typeof x._id==="string"&&/^[a-f0-9]{24}$/i.test(x._id)&&typeof x.nombre==="string"&&x.nombre.trim()&&String(x.sedeId)===claims.sedeId)unicas.set(x._id,{id:x._id,nombre:x.nombre});}
   cuentas=[...unicas.values()];
   cuenta.replaceChildren(new Option("Selecciona dónde tienes tu dinero",""));
   for(const x of cuentas)cuenta.add(new Option(x.nombre,x.id));
   cargadas=true;
   if(!cuentas.length){estadoCuenta.textContent="Aún no has registrado dónde guardas tu dinero. Puedes revisar tus ventas y gastos ahora; para comprobar saldos, agrega tu caja, banco o billetera digital.";cuenta.replaceChildren(new Option("Ventas y gastos registrados",""));if(configurar)configurar.hidden=false;boton.textContent="Revisar ventas y gastos de estas fechas";botones();return;}
   if(cuentas.length===1)cuenta.value=cuentas[0].id;
   estadoCuenta.textContent="Encontramos "+cuentas.length+" lugar(es) donde tienes dinero registrado. Puedes revisarlos todos sin elegir uno por uno.";
   botones();
  }catch{if(vigente())estadoCuenta.textContent="No pudimos cargar dónde tienes registrado tu dinero. Vuelve a abrir esta pantalla o consulta con el administrador.";}
 })();
 function mostrarInforme(parent,informe,nombre){
  const card=add(parent,"section","");card.className="card";
  add(card,"h3",nombre);
  add(card,"p",etiqueta(informe.estado));
  const controles=informe.controles;
  const n=e=>controles.filter(c=>c.estado===e).length;
  add(card,"p","Puntos revisados sin problemas detectados: "+n("SATISFACTORIO"));
  add(card,"p","Problemas por revisar: "+n("HALLAZGO"));
  add(card,"p","Puntos que no pudimos comprobar: "+(n("NO_EVALUABLE")+n("ERROR")));
  const problemas=controles.filter(c=>c.estado==="HALLAZGO"||c.estado==="ERROR");
  const faltantes=controles.filter(c=>c.estado==="NO_EVALUABLE");
  function detalle(c,p){
   const d=add(p,"section","");
   add(d,"h4",temas[c.control]||"Punto de revisión financiera");
   add(d,"p",etiqueta(c.estado));
   if(c.estado==="HALLAZGO")add(d,"p","Importancia: "+prioridad(c.clasificacion?.prioridad));
   add(d,"p","Qué puedes hacer: "+(c.clasificacion?.accion||"Revisa los movimientos y documentos de este punto con el administrador."));
   const tecnico=add(d,"details","");add(tecnico,"summary","Ver información de respaldo");add(tecnico,"p",String(c.control??"")+" · "+String(c.codigo??""));add(tecnico,"pre",JSON.stringify(c.evidencia??{},null,2));
  }
  if(problemas.length){add(card,"h4","¿Qué debes revisar y cómo puedes solucionarlo?");for(const c of problemas)detalle(c,card);}
  if(faltantes.length){const d=add(card,"details","");add(d,"summary","¿Qué información nos falta? ("+faltantes.length+")");for(const c of faltantes)detalle(c,d);}
  const d=add(card,"details","");add(d,"summary","Ver todos los puntos revisados");for(const c of controles.filter(c=>c.estado==="SATISFACTORIO"))detalle(c,d);
  add(card,"small","Estos resultados solo se refieren a los registros disponibles. No garantizan que todo el dinero esté correcto ni representan una certificación contable.");
 }
 async function revisar(lista,primero,ultimo){
  if(ocupado||!vigente()||!cargadas)return;
  const desde=new Date(primero+"T00:00:00Z"),hasta=new Date(ultimo+"T00:00:00Z");
  hasta.setUTCDate(hasta.getUTCDate()+1);
  if(!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde>=hasta||hasta-desde>32*86400000){out.textContent="Elige fechas válidas: máximo 32 días y la fecha final no puede ser anterior a la inicial.";return;}
  ocupado=true;botones();out.replaceChildren();
  add(out,"h3","Revisión de tu dinero");
  add(out,"p","Período: "+primero+" a "+ultimo+" (fechas de los registros en hora universal).");
  const progreso=add(out,"p","Comenzando la revisión…"),resultados=add(out,"div","");
  let revisadas=0,fallidas=0,problemas=0,sinComprobar=0;
  try{
   if(!lista.length){
    try{
     const params=new URLSearchParams({sedeId:claims.sedeId,desde:primero,hasta:ultimo,precision:"exact",cobertura:"1"});
     const res=await grukFetch("/api/finanzas/resumen/"+encodeURIComponent(claims.empresaId)+"?"+params,{cache:"no-store"}),body=await res.json();
     if(!vigente())return;
     const r=body.resumenExacto;
     if(!res.ok||!body.ok||r?.unidad!=="COP"||![r.ingresos,r.gastos].every(v=>typeof v==="string"&&/^\\d+\\.\\d{2}$/.test(v)))throw Error("resumen");
     progreso.textContent="Consulta de ventas y gastos registrados (no es una auditoría completa).";
     add(resultados,"p","Ventas pagadas registradas: "+r.ingresos+" COP");add(resultados,"p","Gastos registrados: "+r.gastos+" COP");
     add(resultados,"p","Aún no podemos comprobar cuánto dinero tienes disponible ni si los saldos cuadran. Registra dónde guardas tu dinero para completar la revisión.");
    }catch{if(vigente())progreso.textContent="No pudimos consultar tus ventas y gastos. Intenta nuevamente.";}
    return;
   }
   // Sequential requests reuse the existing scoped audit endpoint, avoiding a burst or a new backend.
   for(const x of lista){
    if(!vigente())return;
    progreso.textContent="Revisando "+x.nombre+" ("+(revisadas+fallidas+1)+" de "+lista.length+")…";
    try{
     const params=new URLSearchParams({cuentaId:x.id,desde:desde.toISOString().replace(".000Z","Z"),hasta:hasta.toISOString().replace(".000Z","Z")});
     const res=await grukFetch("/api/cerebro/auditoria/financiera?"+params,{cache:"no-store"}),body=await res.json();
     if(!vigente())return;
     if(!res.ok||!body.ok||!Array.isArray(body.informe?.controles)||!body.informe.controles.length)throw Error("consulta");
     mostrarInforme(resultados,body.informe,x.nombre);revisadas++;
     if(body.informe.controles.some(c=>c.estado==="HALLAZGO"))problemas++;
     if(body.informe.controles.some(c=>c.estado==="ERROR"||c.estado==="NO_EVALUABLE"))sinComprobar++;
    }catch{if(!vigente())return;fallidas++;add(resultados,"p","No pudimos revisar "+x.nombre+". Intenta de nuevo o consulta con el administrador.");}
   }
   progreso.textContent="Revisamos "+revisadas+" de "+lista.length+" cuentas de dinero. "+problemas+" con problemas por revisar; "+sinComprobar+" con puntos sin comprobar; "+fallidas+" no pudieron consultarse. Los puntos pueden repetirse entre cuentas: no son un total de problemas distintos.";
  }finally{ocupado=false;if(vigente())botones();}
 }
 general.addEventListener("click",()=>revisar(cuentas.slice(),primeros,ultimos));
 form.addEventListener("submit",event=>{event.preventDefault();const seleccion=cuentas.find(x=>x.id===cuenta.value);if(seleccion||!cuentas.length)void revisar(seleccion?[seleccion]:[],form.elements.desde.value,form.elements.hasta.value);});
}

function inicializarAlertasAuditoriaGRUK(){
 const form=document.getElementById("auditoriaFinancieraForm");
 if(!form||form.dataset.alertasInicializadas)return;
 form.dataset.alertasInicializadas="1";
 const panel=document.createElement("section");panel.setAttribute("aria-live","polite");
 const h=document.createElement("h3");h.textContent="Avisos sobre tus finanzas";panel.appendChild(h);
 const estado=document.createElement("p");estado.textContent="Conectando los avisos…";panel.appendChild(estado);
 const lista=document.createElement("ul");panel.appendChild(lista);(document.getElementById("auditoriaGeneral")||form).before(panel);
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
