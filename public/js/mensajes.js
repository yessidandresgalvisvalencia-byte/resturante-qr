const socketMensajesAdminGRUK = io();

let mensajesLaboralGRUK = [];

function getRestaurantIdMensajesGRUK() {
  return getRestaurantId();
}

function getAdminNombreGRUK() {
  return localStorage.getItem("adminUsuario") || "Administrador";
}

async function inicializarMensajesGRUK() {
  window.pintarAvisosOperativosGRUK?.();
  void window.inicializarAvisosOperativosGRUK?.();
  const chat=document.getElementById("grukChatLaboral");
  const nota=document.getElementById("grukChatEstado");
  // Corporate tenants do not necessarily have a restaurant identifier. Alerts are independently scoped by JWT.
  if(typeof contextoEmpresaGRUK!=="undefined" && contextoEmpresaGRUK && !contextoEmpresaGRUK.restaurantId){
    socketMensajesAdminGRUK.off("laboral:mensaje:nuevo");
    mensajesLaboralGRUK=[];
    if(chat)chat.hidden=true;
    if(nota)nota.textContent="Aquí puedes consultar los avisos del Cerebro. El chat laboral de restaurantes no aplica a esta sede.";
    return;
  }
  if(chat)chat.hidden=false;
  if(nota)nota.textContent="";
  const restaurantId = getRestaurantIdMensajesGRUK();

  socketMensajesAdminGRUK.emit("laboral:unirse", restaurantId);

  socketMensajesAdminGRUK.off("laboral:mensaje:nuevo");

  socketMensajesAdminGRUK.on("laboral:mensaje:nuevo", async (mensaje) => {
    if (mensaje.restaurantId === restaurantId && mensaje.tipoChat === "general") {
      await cargarMensajesLaboralGRUK();
    }
  });

  await cargarMensajesLaboralGRUK();
}

async function cargarMensajesLaboralGRUK() {
  const restaurantId = getRestaurantIdMensajesGRUK();

  try {
    const res = await fetch(`/laboral/mensajes/general/${restaurantId}`);
    const data = await res.json();

    mensajesLaboralGRUK = data.ok ? data.mensajes || [] : [];

    pintarMensajesLaboralGRUK();

  } catch (error) {
    console.error("Error cargando mensajes:", error);
  }
}

async function enviarMensajeLaboralGRUK() {
  const input = document.getElementById("mensajeLaboralTextoGRUK");
  const texto = input?.value.trim();

  if (!texto) return;

  const body = {
    restaurantId: getRestaurantIdMensajesGRUK(),
    remitenteId: "admin",
    remitenteNombre: getAdminNombreGRUK(),
    remitenteRol: "admin",
    tipoChat: "general",
    mensaje: texto
  };

  try {
    const res = await fetch("/laboral/mensajes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (!data.ok) {
      alert(data.mensaje || "No se pudo enviar el mensaje.");
      return;
    }

    input.value = "";

    await cargarMensajesLaboralGRUK();

  } catch (error) {
    console.error("Error enviando mensaje:", error);
    alert("Error enviando mensaje.");
  }
}

function pintarMensajesLaboralGRUK() {
  const contenedor = document.getElementById("listaMensajesLaboralGRUK");
  if (!contenedor) return;

  if (!mensajesLaboralGRUK.length) {
    contenedor.innerHTML = `
      <p style="color:#b8ccd8;text-align:center;">
        No hay mensajes todavía.
      </p>
    `;
    return;
  }

  contenedor.innerHTML = mensajesLaboralGRUK.map(m => {
    const esAdmin = m.remitenteRol === "admin";

    return `
      <div style="
        display:flex;
        justify-content:${esAdmin ? "flex-end" : "flex-start"};
        margin-bottom:10px;
      ">
        <div style="
          max-width:70%;
          background:${esAdmin ? "#07514d" : "#101e28"};
          color:white;
          padding:10px 14px;
          border-radius:14px;
        ">
          <strong>${m.remitenteNombre || "Usuario"}</strong>
          <p style="margin:6px 0;">${m.mensaje}</p>
          <small style="opacity:.8;">
            ${new Date(m.createdAt || Date.now()).toLocaleTimeString("es-CO", {
              hour: "2-digit",
              minute: "2-digit"
            })}
          </small>
        </div>
      </div>
    `;
  }).join("");

  contenedor.scrollTop = contenedor.scrollHeight;
}

window.enviarMensajeLaboralGRUK = enviarMensajeLaboralGRUK;

 // Existing messages module: operational alerts never enter the employee chat.
(function(){
 "use strict";
 let canal=null,token=null,alertas=new Map(),enabled=false,loading=null,estado="pendiente";
 const valid=a=>a&&/^[a-f0-9]{64}$/.test(a.clave)&&/^AO-C0(?:3[3-9]|40)$/.test(a.control)&&["REVISION","REVISION_PRIORITARIA"].includes(a.prioridad)&&["NUEVO","PERSISTENTE","ESCALADO","REINCIDENTE","RESUELTO_OBSERVADO","MEJORA_OBSERVADA"].includes(a.tipo)&&["titulo","mensaje","recomendacion","verificacion"].every(k=>typeof a[k]==="string"&&a[k].length<=1000);
 const current=()=>token&&token===localStorage.getItem("grukAuthToken");
 function limpiar(){if(canal)canal.disconnect();canal=null;alertas.clear();enabled=false;estado="pendiente";token=null;pintar();}
 function pintar(){
  const root=document.getElementById("grukAlertasOperativas"),button=document.getElementById("grukAvisosCerebro");
  if(button){button.hidden=!current();button.textContent=enabled?"Avisos del Cerebro ("+alertas.size+")":"Avisos del Cerebro";}
  if(!root)return;
  root.replaceChildren();root.hidden=!current();
  if(!current())return;
  const h=document.createElement("h2");h.textContent="Avisos automáticos del Cerebro";root.appendChild(h);
  if(!enabled){const p=document.createElement("p");p.textContent=estado==="sesion"?"Para consultar los avisos, cierra sesión y vuelve a entrar. Si continúa, revisa que tu negocio tenga una sede vinculada.":estado==="error"?"No pudimos consultar los avisos. Puedes volver a intentarlo.":"Consultando tus avisos…";root.appendChild(p);const b=document.createElement("button");b.type="button";b.textContent="Volver a consultar";b.addEventListener("click",()=>void iniciar());root.appendChild(b);return;}
  if(!alertas.size){const p=document.createElement("p");p.textContent="Por ahora no hay avisos operativos registrados. Esto no significa que todos los procesos estén libres de problemas.";root.appendChild(p);}
  for(const a of [...alertas.values()].reverse()){
   const item=document.createElement("article");item.className="card";
   for(const [tag,text] of [["h3",a.titulo],["p",a.tipo==="MEJORA_OBSERVADA"?"Resultado favorable":a.prioridad+" · "+a.tipo],["p","Área responsable: "+(a.areaResponsable||"Dirección")],["p",a.mensaje],["p","Recomendación: "+a.recomendacion],["p","Verificación: "+a.verificacion],["small","Referencia: "+a.control]]){
    const n=document.createElement(tag);n.textContent=text;item.appendChild(n);
   }
   root.appendChild(item);
  }
 }
 function incorporar(a){if(!valid(a))return false;if(!alertas.has(a.clave)&&alertas.size>=50)alertas.delete(alertas.keys().next().value);alertas.set(a.clave,a);return true;}
 async function recuperar(){
  if(!current())return false;
  const captured=token;
  try{
   const res=await grukFetch("/api/cerebro/auditoria/operativa/alertas",{cache:"no-store",redirect:"error"});
   if(token!==captured||!current())return false;
   if(!res.ok){alertas.clear();enabled=false;estado=[401,403,404].includes(res.status)?"sesion":"error";pintar();return false;}
   const data=await res.json();if(token!==captured||!current())return false;if(!data.ok||!Array.isArray(data.alertas)){enabled=false;estado="error";pintar();return false;}
   for(const a of data.alertas.slice(0,50).reverse())incorporar(a);
   enabled=true;pintar();return true;
  }catch{if(token===captured&&current()){enabled=false;estado="error";pintar();}return false;}
 }
 async function iniciar(){
  if(loading)return loading;
  if(canal&&current()){pintar();return recuperar();}
  limpiar();
  const candidato=localStorage.getItem("grukAuthToken");if(!candidato)return;
  // Presentation only: HTTP and Socket.IO still independently verify the signed JWT and tenant.
  try{
   const parte=candidato.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");
   const claims=JSON.parse(atob(parte.padEnd(Math.ceil(parte.length/4)*4,"=")));
   if(!["DUEÑO","ADMIN_SEDE"].includes(claims.rol))return;
  }catch{return;}
  token=candidato;pintar();
  loading=(async()=>{
   if(!await recuperar()||!current()||typeof window.io!=="function")return;
   const captured=token;
   canal=window.io({auth:{token:captured},forceNew:true});
   canal.on("connect",()=>{void recuperar();});
   canal.on("gruk:auditoria:operativa:alerta",(a,ack)=>{
    if(token!==captured||!current()||!valid(a)){if(!current())limpiar();return;}
    const nueva=!alertas.has(a.clave);
    incorporar(a);enabled=true;pintar();
    if(nueva&&typeof mostrarToast==="function")mostrarToast("GRUK: "+a.titulo+" — "+a.mensaje,"info");
    if(typeof ack==="function")ack({recibida:true,clave:a.clave});
   });
  })().finally(()=>{loading=null;});
  return loading;
 }
 window.inicializarAvisosOperativosGRUK=iniciar;
 window.pintarAvisosOperativosGRUK=pintar;
 window.addEventListener("storage",e=>{if(e.key==="grukAuthToken"&&!current())limpiar();});
 window.addEventListener("pagehide",limpiar);
 document.getElementById("gruk-logout")?.addEventListener("click",limpiar);
 document.getElementById("grukAvisosCerebro")?.addEventListener("click",()=>{if(current()&&typeof cargarModuloGRUK==="function")void cargarModuloGRUK("mensajes");});
})();
