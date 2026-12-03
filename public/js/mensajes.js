const socketMensajesAdminGRUK = io({autoConnect:false, auth: cb => cb({token: localStorage.getItem("grukAuthToken") || ""})});
function escaparMensajeGRUK(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

let mensajesLaboralGRUK = [];

function getRestaurantIdMensajesGRUK() {
  return getRestaurantId();
}

function getAdminNombreGRUK() {
  return localStorage.getItem("adminUsuario") || "Administrador";
}

async function inicializarMensajesGRUK() {
  const restaurantId = getRestaurantIdMensajesGRUK();

  socketMensajesAdminGRUK.off("connect", unirSalaMensajesGRUK);
  socketMensajesAdminGRUK.on("connect", unirSalaMensajesGRUK);
  if (socketMensajesAdminGRUK.connected) unirSalaMensajesGRUK();
  else socketMensajesAdminGRUK.connect();

  socketMensajesAdminGRUK.off("laboral:mensaje:nuevo");

  socketMensajesAdminGRUK.on("laboral:mensaje:nuevo", async (mensaje) => {
    if (mensaje.restaurantId === restaurantId && mensaje.tipoChat === "general") {
      await cargarMensajesLaboralGRUK();
    }
  });

  await cargarMensajesLaboralGRUK();
}

function unirSalaMensajesGRUK() {
  socketMensajesAdminGRUK.emit("laboral:unirse", getRestaurantIdMensajesGRUK());
}
async function cargarMensajesLaboralGRUK() {
  const restaurantId = getRestaurantIdMensajesGRUK();

  try {
    const res = await grukFetch(`/laboral/mensajes/general/${encodeURIComponent(restaurantId)}`);
    const data = await res.json();

    if (!res.ok || !data.ok) throw new Error(data.mensaje || "No se pudieron cargar los mensajes");
    if (restaurantId !== getRestaurantIdMensajesGRUK()) return;
    mensajesLaboralGRUK = data.mensajes || [];

    pintarMensajesLaboralGRUK();

  } catch (error) {
    console.error("Error cargando mensajes:", error);
    mostrarToast("No se pudieron cargar los mensajes", "error");
  }
}

async function enviarMensajeLaboralGRUK() {
  const input = document.getElementById("mensajeLaboralTextoGRUK");
  const texto = input?.value.trim();

  if (!texto) return;

  const body = {
    restaurantId: getRestaurantIdMensajesGRUK(),
    tipoChat: "general",
    mensaje: texto
  };

  try {
    const res = await grukFetch("/laboral/mensajes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (!res.ok || !data.ok) {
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
      <p style="color:#94a3b8;text-align:center;">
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
          background:${esAdmin ? "#2563eb" : "#1e293b"};
          color:white;
          padding:10px 14px;
          border-radius:14px;
        ">
          <strong>${escaparMensajeGRUK(m.remitenteNombre || "Usuario")}</strong>
          <p style="margin:6px 0;">${escaparMensajeGRUK(m.mensaje)}</p>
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