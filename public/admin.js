function mostrarToast(mensaje, tipo = "info") {
  let container = document.getElementById("toastContainer");

  if (!container) {
    container = document.createElement("div");
    container.id = "toastContainer";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast ${tipo}`;
  toast.innerText = mensaje;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);

  sonidoNotificacion();
  vibrar();
}

function sonidoNotificacion() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.frequency.value = 660;
    gain.gain.value = 0.05;

    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) {}
}

function vibrar() {
  if (navigator.vibrate) navigator.vibrate(100);
}

let contextoEmpresaGRUK = null;
let adminReadyGRUK = false;
const socket = io();

function getRestaurantId() {
  const restaurantId = contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : localStorage.getItem("adminRestaurantId");

  if (!restaurantId) {
    throw new Error("GRUK: no existe restaurantId para la sesión actual");
  }

  return restaurantId.trim();
}

function tiempoTranscurrido(fecha) {
  const ahora = new Date();
  const creada = new Date(fecha);
  const segundos = Math.floor((ahora - creada) / 1000);

  if (segundos < 60) return `Hace ${segundos} segundos`;

  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `Hace ${minutos} minuto${minutos !== 1 ? "s" : ""}`;

  const horas = Math.floor(minutos / 60);
  return `Hace ${horas} hora${horas !== 1 ? "s" : ""}`;
}

function formatoCOP(valor) {
  return "$" + Math.round(Number(valor || 0)).toLocaleString("es-CO");
}

function toggleMenuGRUK() {
  const menu = document.getElementById("menuAdminGRUK");
  if (menu) menu.classList.toggle("abierto");
}

function cargarCSSModuloGRUK(nombreModulo) {
  const modulosConCSS = new Set([
    "centro-control",
    "configuracion",
    "finanzas",
    "inventario",
    "laboral",
    "reportes",
    "restaurante"
  ]);

  if (!modulosConCSS.has(nombreModulo)) {
    return;
  }

  const id = `css-${nombreModulo}`;

  if (document.getElementById(id)) {
    return;
  }

  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `/css/${nombreModulo}.css`;

  document.head.insertBefore(link, document.getElementById("gruk-design-system") || null);
}
function cargarScriptModuloGRUK(nombreModulo) {
  return new Promise((resolve) => {
    const scripts = {
      "centro-control": "/js/centro-control.js",
      auditoria: "/js/auditoria.js",
      "junta-directiva": "/js/junta-directiva.js",
      memoria: "/js/memoria.js",
      restaurante: "/js/restaurante.js",
      inventario: "/js/inventario.js",
      recetas: "/js/recetas.js",
      reportes: "/js/reportes.js",
      configuracion: "/js/configuracion.js",
      finanzas: "/finanzas.js"
    };

    const src = scripts[nombreModulo];

    if (!src) {
      resolve();
      return;
    }

    const yaExiste = Array.from(document.scripts).find(s => new URL(s.src, location.href).pathname === src);

    if (yaExiste) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.id = `script-${nombreModulo}`;
    script.src = src;
    script.onload = resolve;
    script.onerror = resolve;

    document.body.appendChild(script);
  });
}
async function cargarModuloGRUK(nombreModulo) {
  if (!adminReadyGRUK || (contextoEmpresaGRUK && !GRUKModuleRegistry.enabled(nombreModulo, contextoEmpresaGRUK))) return;
  const contenedor = document.getElementById("contenidoPrincipalGRUK");

  if (!contenedor) {
    console.error("No existe contenidoPrincipalGRUK");
    return;
  }

  contenedor.dataset.moduloActual = nombreModulo;

  contenedor.innerHTML = `
    <div class="card">
      <p>Cargando módulo...</p>
    </div>
  `;


  try {
    cargarCSSModuloGRUK(nombreModulo);

    const res = await grukFetch(`/modulos/${nombreModulo}.html`);
    if (!res.ok) throw new Error("Módulo no disponible");
    const html = await res.text();
    

    contenedor.innerHTML = html;
    if (nombreModulo === "finanzas") {
      const root = contenedor.querySelector(".gruk-finance-reference");
      if (root) {
        const tabs = [...root.querySelectorAll("[data-finance-tab]")];
        const sections = [...root.querySelectorAll("[data-finance-group]")];
        const activate = key => {
          tabs.forEach(tab => tab.setAttribute("aria-pressed", String(tab.dataset.financeTab === key)));
          sections.forEach(section => { section.hidden = section.dataset.financeGroup !== key; });
        };
        tabs.forEach(tab => tab.addEventListener("click", () => activate(tab.dataset.financeTab)));
        activate("resumen");
      }
    }

    await cargarScriptModuloGRUK(nombreModulo);
    await inicializarModuloGRUK(nombreModulo);

    const menu = document.getElementById("menuAdminGRUK");
    if (menu) menu.classList.remove("abierto");

  } catch (error) {
    console.error("Error cargando módulo:", error);

    contenedor.innerHTML = `
      <div class="card">
        <p>No se pudo cargar el módulo ${nombreModulo}.</p>
      </div>
    `;
  }
}


async function inicializarVehiculosMovilidadGRUK(root, scope) {

  const form = root.querySelector("#grukMovilidadForm");
  const status = root.querySelector("#grukMovilidadEstado");
  const list = root.querySelector("#grukMovilidadListado");
  const listStatus = root.querySelector("#grukMovilidadListadoEstado");
  const refresh = root.querySelector("#grukMovilidadActualizar");

  if (!form || !status || !list || !listStatus || !refresh) return;

  if (form.dataset.movilidadInicializada === "true") return;

  const submit = form.querySelector('[type="submit"]');

  if (!submit) return;

  form.dataset.movilidadInicializada = "true";

  const token = localStorage.getItem("grukAuthToken");

  const active = () =>
    root.isConnected &&
    adminReadyGRUK === true &&
    contextoEmpresaGRUK === scope &&
    Boolean(token) &&
    token === localStorage.getItem("grukAuthToken") &&
    GRUKModuleRegistry.enabled("movilidad", scope);

  if (!active()) return;

  const outbox = window.GRUKMovilidadOutbox;
  const transport = window.GRUKMovilidadTransport;
  const sync = window.GRUKMovilidadSync;

  if (!/^[a-f0-9]{24}$/i.test(scope.usuarioId || "") ||
      typeof outbox?.enqueue !== "function" ||
      typeof outbox?.markConfirmed !== "function" ||
      typeof transport?.sendOperation !== "function" ||
      typeof sync?.createCoordinator !== "function") {
    submit.disabled = true;
    status.textContent =
      "Registro vehicular no disponible. Actualiza tu sesión.";
    return;
  }

  const mobilityContext = Object.freeze({
    empresaId: scope.empresaId,
    sedeId: scope.sedeId,
    actorId: scope.usuarioId
  });

  let currentEventId = null;
  let currentEventConfirmed = false;

  const coordinator = sync.createCoordinator({
    context: mobilityContext,
    isSessionCurrent: active,
    isOnline: () => navigator.onLine !== false,
    outbox,
    transport,
    authenticatedFetch: (url, options) => {
      if (!active()) {
        throw new Error("MOVILIDAD_SESSION_CHANGED");
      }

      return grukFetch(url, options);
    },
    persistConfirmation: async args => {
      const receipt = await outbox.markConfirmed(args);

      if (receipt.committed === true &&
          receipt.eventId === currentEventId) {
        currentEventConfirmed = true;
      }

      return receipt;
    }
  });

  form.elements.anio.max = String(
    new Date().getFullYear() + 1
  );

  const today = new Date();
  const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  form.elements.fechaAdquisicion.max = localDate;

  const endpoint = "/api/movilidad/vehiculos";

  let busy = false;
  let loading = false;

  function controls() {
    submit.disabled = !active() || busy || loading;
    refresh.disabled = !active() || busy || loading;
  }

  async function request(options = {}) {

    if (!active()) throw new Error("Sesión no autorizada");

    const response = await grukFetch(endpoint, {
      ...options,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000)
    });

    if (!active()) throw new Error("Sesión modificada");

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("Respuesta del servidor no disponible");
    }

    if (!response.ok || data.ok !== true) {

      const messages = {
        400: "Revisa los datos del vehículo.",
        401: "Tu sesión ha expirado.",
        403: "No tienes autorización para esta operación.",
        409: "Existe un conflicto de registro. Actualiza el listado.",
        429: "Demasiadas solicitudes. Intenta más tarde."
      };

      throw new Error(
        messages[response.status] ||
        "No fue posible completar la operación."
      );
    }

    return data;
  }

  function render(vehicles) {

    if (!active()) return;

    list.replaceChildren();

    const ownership = {
      propio: "Propio",
      financiado: "Financiado",
      arrendado: "Arrendado",
      tercero: "De un tercero"
    };

    for (const vehicle of vehicles) {

      const card = document.createElement("article");
      card.className = "mov-vehicle";

      const heading = document.createElement("h3");

      heading.textContent =
        `${vehicle.marca} ${vehicle.modelo}`;

      card.appendChild(heading);

      const money = value =>
        value == null
          ? "No registrado"
          : `${value} unidades menores (${vehicle.moneda})`;

      const fields = [
        ["Placa", vehicle.placa],
        ["Tipo", vehicle.tipo === "motocicleta"
          ? "Motocicleta" : "Automóvil"],
        ["Año", vehicle.anio],
        ["Combustible", vehicle.combustible],
        ["Cilindraje", vehicle.cilindrajeCC == null
          ? "No aplica o no registrado"
          : `${vehicle.cilindrajeCC} cc`],
        ["Propiedad", ownership[vehicle.propiedad]
          || "No determinada"],
        ["Kilometraje inicial", `${vehicle.kilometrajeInicial} km`],
        ["Kilometraje actual", `${vehicle.kilometrajeActual} km`],
        ["Valor comercial", money(vehicle.valorComercialMinor)],
        ["Valor de adquisición", money(vehicle.valorAdquisicionMinor)],
        ["Fecha de adquisición", vehicle.fechaAdquisicion
          ? String(vehicle.fechaAdquisicion).slice(0, 10)
          : "No registrada"],
        ["Estado", vehicle.estado === "activo"
          ? "Activo" : "Inactivo"]
      ];

      for (const [label, value] of fields) {

        const line = document.createElement("p");
        line.textContent = `${label}: ${value}`;
        card.appendChild(line);
      }

      list.appendChild(card);
    }

    listStatus.textContent = vehicles.length
      ? `${vehicles.length} vehículo(s) registrado(s).`
      : "No hay vehículos registrados en esta sede.";
  }

  async function load() {

    if (!active() || loading) return;

    loading = true;
    controls();

    listStatus.textContent = "Consultando vehículos...";
    list.replaceChildren();

    try {

      const data = await request();

      if (!Array.isArray(data.vehiculos)) {
        throw new Error("Listado inválido");
      }

      render(data.vehiculos);

    } catch {

      if (active()) {
        listStatus.textContent =
          "No fue posible consultar los vehículos. " +
          "Verifica tu conexión y actualiza el listado.";
      }

    } finally {

      loading = false;
      controls();
    }
  }

  async function synchronizePending() {
    if (!active()) return;

    if (navigator.onLine === false) {
      status.textContent =
        "Sin conexión. Los registros pendientes se conservan.";
      return;
    }

    const report = await coordinator.synchronize();

    if (!active()) return;

    const messages = {
      BATCH_COMPLETED:
        "Sincronización de registros pendientes completada.",
      OFFLINE:
        "Sin conexión. Los registros pendientes se conservan.",
      PENDING_RETRY:
        "Sincronización pendiente. Los datos se conservan.",
      SESSION_BLOCKED:
        "Sesión no autorizada. Los registros se conservan.",
      CONFLICT_REVIEW:
        "Existe un registro pendiente que requiere revisión.",
      VALIDATION_REVIEW:
        "Revisa los datos del registro pendiente.",
      CONFIRMATION_INVALID:
        "No fue posible verificar la confirmación del servidor.",
      LOCAL_CONFIRMATION_FAILED:
        "Confirmación local pendiente. No repitas el registro.",
      OUTBOX_UNAVAILABLE:
        "No fue posible consultar los registros pendientes.",
      OUTBOX_INVALID:
        "Los registros pendientes requieren revisión.",
      TRANSPORT_BLOCKED:
        "No fue posible sincronizar. Los datos se conservan.",
      ALREADY_RUNNING:
        "Sincronización en curso."
    };

    status.textContent =
      currentEventConfirmed &&
      report.status === "BATCH_COMPLETED"
        ? "Registro confirmado por el servidor."
        : messages[report.status] ||
          "Sincronización pendiente de revisión.";

    return report;
  }

  async function reconnect() {
    if (!active() || busy || loading) return;

    busy = true;
    controls();

    try {
      await synchronizePending();

      if (active() && navigator.onLine !== false) {
        await load();
      }
    } catch {
      if (active()) {
        status.textContent =
          "Sincronización pendiente. No repitas el registro.";
      }
    } finally {
      busy = false;
      controls();
    }
  }

  const lifecycle = new AbortController();

  window.addEventListener("online", reconnect, {
    signal: lifecycle.signal
  });

  const observer = new MutationObserver(() => {
    if (!active()) {
      lifecycle.abort();
      coordinator.dispose();
      observer.disconnect();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  window.addEventListener("storage", event => {
    if (event.key === "grukAuthToken" || event.key === null) {
      if (!active()) {
        lifecycle.abort();
        coordinator.dispose();
        observer.disconnect();
        controls();
      }
    }
  }, { signal: lifecycle.signal });

  refresh.onclick = reconnect;

  form.onsubmit = async event => {

    event.preventDefault();

    if (!active() || busy || loading) return;

    if (!form.reportValidity()) return;

    const fields = new FormData(form);

    const string = name =>
      String(fields.get(name) || "").trim();

    const number = name =>
      string(name) === "" ? null : Number(string(name));

    const body = {
      tipo: string("tipo"),
      marca: string("marca"),
      modelo: string("modelo"),
      placa: string("placa").toUpperCase(),
      anio: number("anio"),
      combustible: string("combustible"),
      cilindrajeCC: number("cilindrajeCC"),
      propiedad: string("propiedad"),
      kilometrajeInicial: number("kilometrajeInicial"),
      kilometrajeActual: number("kilometrajeActual"),
      valorComercialMinor: number("valorComercialMinor"),
      valorAdquisicionMinor: number("valorAdquisicionMinor"),
      fechaAdquisicion: string("fechaAdquisicion") || null
    };

    if (
      !Number.isSafeInteger(body.kilometrajeInicial) ||
      !Number.isSafeInteger(body.kilometrajeActual) ||
      body.kilometrajeActual < body.kilometrajeInicial
    ) {
      status.textContent =
        "El kilometraje actual no puede ser inferior al inicial.";
      return;
    }

    for (const key of [
      "valorComercialMinor",
      "valorAdquisicionMinor"
    ]) {
      if (
        body[key] !== null &&
        (!Number.isSafeInteger(body[key]) || body[key] < 0)
      ) {
        status.textContent = "El valor monetario no es válido.";
        return;
      }
    }

    busy = true;
    controls();

    let captured = false;

    status.textContent =
      "Guardando registro en almacenamiento seguro...";

    try {
      const operation = await outbox.enqueue({
        context: mobilityContext,
        payload: body,
        isSessionCurrent: active
      });

      captured = true;

      if (!active()) return;

      if (operation.syncStatus !== "pending" ||
          operation.serverConfirmed !== false ||
          !operation.eventId) {
        throw new Error("MOVILIDAD_CAPTURE_INVALID");
      }

      currentEventId = operation.eventId;
      currentEventConfirmed = false;

      form.reset();

      status.textContent =
        "Guardado en este dispositivo. Pendiente de sincronización.";

      if (navigator.onLine === false) return;

      await synchronizePending();

      if (active() && navigator.onLine !== false) {
        await load();
      }

    } catch {
      if (active()) {
        status.textContent = captured
          ? "Registro pendiente. No vuelvas a ingresarlo."
          : "No fue posible confirmar el guardado local. Revisa antes de repetir.";
      }

    } finally {

      busy = false;
      controls();
    }
  };

  if (navigator.onLine !== false) {
    await reconnect();
  } else {
    status.textContent =
      "Modo sin conexión. Puedes registrar vehículos pendientes.";
    listStatus.textContent =
      "Listado del servidor no disponible sin conexión.";
  }
}


function inicializarPresupuestoMovilidadGRUK(root) {
  const panel = root.querySelector(
    "#grukMovilidadPresupuesto"
  );

  if (!panel || panel.dataset.inicializado) return;

  panel.dataset.inicializado = "true";

  const form = panel.querySelector("form");
  const campos = form.elements;

  const estado = panel.querySelector(
    "#grukMovilidadPresupuestoEstado"
  );

  const gastos = panel.querySelector(
    "#grukMovilidadGastosLista"
  );

  const banco = panel.querySelector(
    "#grukMovilidadBancoVirtual"
  );

  const resumen = panel.querySelector(
    "#grukMovilidadResumenVirtual"
  );

  const fondos = panel.querySelector(
    "#grukMovilidadFondosVirtuales"
  );

  const formato = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 2
  });

  function moneda(n) {
    return formato.format(n / 100);
  }

  function numero(input) {
    const n = Number(input.value);

    if (!Number.isSafeInteger(n) || n < 0) {
      throw new Error("Ingresa valores enteros válidos.");
    }

    return n;
  }

  function pesos(input) {
    const n = numero(input) * 100;

    if (!Number.isSafeInteger(n)) {
      throw new Error("El importe supera el límite permitido.");
    }

    return n;
  }

  function actualizarPropiedad() {
    const financiado = campos.propiedad.value === "financiado";
    const tercero = campos.propiedad.value === "tercero";

    panel.querySelector("[data-cuota]").hidden = !financiado;
    panel.querySelector("[data-tercero]").hidden = !tercero;

    campos.cuota.disabled = !financiado;
    campos.tercero.disabled = !tercero;
  }

  campos.propiedad.addEventListener(
    "change",
    actualizarPropiedad
  );

  actualizarPropiedad();

  panel.querySelector(
    "#grukMovilidadAgregarGasto"
  ).addEventListener("click", () => {
    const fila = document.createElement("div");
    fila.className = "mov-form-grid";
    fila.dataset.gasto = "true";

    const concepto = document.createElement("input");
    concepto.type = "text";
    concepto.placeholder = "Mecánico, repuestos, mantenimiento...";
    concepto.setAttribute("aria-label", "Concepto del gasto");
    concepto.maxLength = 100;
    concepto.required = true;

    const valor = document.createElement("input");
    valor.type = "number";
    valor.min = "0";
    valor.step = "1";
    valor.required = true;
    valor.placeholder = "Valor en pesos";
    valor.setAttribute("aria-label", "Valor del gasto");

    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "mov-link";
    quitar.textContent = "Quitar";
    quitar.addEventListener("click", () => fila.remove());

    fila.append(concepto, valor, quitar);
    gastos.append(fila);
  });

  function tarjeta(destino, nombre, valor) {
    const elemento = document.createElement("div");
    elemento.className = "mov-card";

    const titulo = document.createElement("p");
    titulo.textContent = nombre;

    const cantidad = document.createElement("h3");
    cantidad.textContent = moneda(valor);

    elemento.append(titulo, cantidad);
    destino.append(elemento);
  }

  form.addEventListener("input", () => {
    banco.hidden = true;
    estado.textContent = "Distribuye nuevamente para actualizar el cálculo.";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    banco.hidden = true;

    try {
      const payload = {
        saldoRealMinor: pesos(campos.saldo),
        propiedad: campos.propiedad.value,
        arriendoMensualMinor: pesos(campos.arriendo),
        cuotaVehiculoMensualMinor: campos.cuota.disabled
          ? 0 : pesos(campos.cuota),
        liquidacionTerceroMensualMinor: campos.tercero.disabled
          ? 0 : pesos(campos.tercero),
        costoRecargaMinor: pesos(campos.gasolina),
        kilometrosAutonomia: numero(campos.autonomia),
        kilometrosMensuales: numero(campos.kilometros),
        gastosVehiculo: Array.from(
          gastos.querySelectorAll("[data-gasto]")
        ).map((fila, i) => ({
          id: String(i + 1),
          nombre: fila.querySelector('input[type="text"]').value.trim(),
          valorMinor: pesos(
            fila.querySelector('input[type="number"]')
          )
        }))
      };

      const respuesta = await grukFetch(
        "/api/movilidad/presupuesto/calcular",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );

      const datos = typeof respuesta?.json === "function"
        ? await respuesta.json()
        : respuesta;

      if (!datos?.ok) {
        throw new Error(
          datos?.error || "No fue posible distribuir el dinero."
        );
      }

      if (!panel.isConnected) return;

      const r = datos.presupuesto;

      resumen.replaceChildren();
      fondos.replaceChildren();

      tarjeta(resumen, "Dinero informado", r.saldoRealMinor);
      tarjeta(resumen, "Dinero por separar", r.reservadoMinor);
      tarjeta(resumen, "Dinero libre estimado", r.disponibleMinor);
      tarjeta(resumen, "Dinero faltante", r.faltanteMinor);

      for (const fondo of r.fondos) {
        if (fondo.pendienteMinor === 0) continue;

        tarjeta(
          fondos,
          fondo.nombre + " — dinero por separar",
          fondo.reservadoMinor
        );
      }

      banco.hidden = false;

      estado.textContent =
        "Distribución estimada. No representa movimientos bancarios.";

    } catch (error) {
      estado.textContent = error.message;
    }
  });
}

async function inicializarModuloGRUK(nombreModulo) {
  if (nombreModulo === "movilidad") {
    if (
      !adminReadyGRUK ||
      !contextoEmpresaGRUK ||
      !GRUKModuleRegistry.enabled(
        "movilidad", contextoEmpresaGRUK
      )
    ) return;

    const root = document.getElementById(
      "grukMovilidadWorkspace"
    );

    if (!root) return;

    const empresa = root.querySelector(
      "[data-movilidad-empresa]"
    );

    if (empresa) {
      empresa.textContent =
        contextoEmpresaGRUK.empresaNombre ||
        "Empresa autorizada";
    }

    await inicializarVehiculosMovilidadGRUK(root, contextoEmpresaGRUK);
    inicializarPresupuestoMovilidadGRUK(root);
    if (typeof inicializarFinanzasMovilidadGRUK === "function") {
      // GRUK_V2000_SESION_FINANCIERA_14G01

      const scopeFinanzas = contextoEmpresaGRUK;
      const tokenFinanzas = localStorage.getItem("grukAuthToken");

      const contextoFinanzas = Object.freeze({
        empresaId: scopeFinanzas.empresaId,
        sedeId: scopeFinanzas.sedeId,
        actorId: scopeFinanzas.usuarioId
      });

      const sesionFinancieraActiva = () =>
        root.isConnected &&
        adminReadyGRUK === true &&
        contextoEmpresaGRUK === scopeFinanzas &&
        Boolean(tokenFinanzas) &&
        tokenFinanzas === localStorage.getItem("grukAuthToken") &&
        GRUKModuleRegistry.enabled("movilidad", scopeFinanzas);

      inicializarFinanzasMovilidadGRUK(root, {
        context: contextoFinanzas,
        isSessionCurrent: sesionFinancieraActiva,

        authenticatedFetch(url, options = {}) {
          if (!sesionFinancieraActiva()) {
            throw Error("FINANZAS_SESSION_CHANGED");
          }

          const destino = new URL(url, location.origin);

          if (
            destino.origin !== location.origin ||
            ![
              "/api/movilidad/finanzas/ingresos",
              "/api/movilidad/finanzas/gastos",
              "/api/onboarding/me"
            ].includes(destino.pathname)
          ) {
            throw Error("FINANZAS_ENDPOINT_INVALID");
          }

          const headers = new Headers(options.headers);
          headers.set("Authorization", `Bearer ${tokenFinanzas}`);

          return grukFetch(url, {
            ...options,
            headers,
            cache: "no-store",
            redirect: "error"
          });
        }
      });
    }

    for (const button of root.querySelectorAll(
      "[data-movilidad-destino]"
    )) {
      const destino = button.dataset.movilidadDestino;

      const allowed = GRUKModuleRegistry.enabled(
        destino, contextoEmpresaGRUK
      );

      button.hidden = !allowed;
      button.disabled = !allowed;

      button.onclick = allowed
        ? () => cargarModuloGRUK(destino)
        : null;
    }

    return;
  }

  if (nombreModulo === "centro-control" && typeof inicializarCentroControlGRUK === "function") {
    await inicializarCentroControlGRUK();
  }
  if (nombreModulo === "auditoria" && typeof inicializarAuditoriaGRUK === "function") {
    await inicializarAuditoriaGRUK();
  }
  if (nombreModulo === "junta-directiva" && typeof inicializarJuntaDirectivaGRUK === "function") {
    await inicializarJuntaDirectivaGRUK();
  }
  if (nombreModulo === "memoria" && typeof inicializarMemoriaGRUK === "function") {
    await inicializarMemoriaGRUK();
  }
  if (nombreModulo === "recetas" && typeof inicializarRecetasGRUK === "function") {
  await inicializarRecetasGRUK();
}
if (nombreModulo === "costos" && typeof inicializarCostosGRUK === "function") {
  await inicializarCostosGRUK();
}

if (nombreModulo === "deudas" && typeof inicializarDeudasGRUK === "function") {
  await inicializarDeudasGRUK();
}
if (nombreModulo === "mensajes" && typeof inicializarMensajesGRUK === "function") {
  await inicializarMensajesGRUK();
}
  if (nombreModulo === "restaurante" && typeof inicializarRestauranteGRUK === "function") {
    await inicializarRestauranteGRUK();
  }

  if (nombreModulo === "inventario" && typeof inicializarInventarioGRUK === "function") {
    await inicializarInventarioGRUK();
  }

  if (nombreModulo === "reportes" && typeof inicializarReportesGRUK === "function") {
    inicializarReportesGRUK();
  }

  if (nombreModulo === "configuracion" && typeof inicializarConfiguracionGRUK === "function") {
    inicializarConfiguracionGRUK();
  }

  if (nombreModulo === "finanzas" && typeof calcularFinanzasGRUK === "function") {
    const contenedor = document.getElementById("resultadoFinanzasGRUK");

    if (contenedor && typeof generarBloqueFinancieroGRUK === "function") {
      if (contextoEmpresaGRUK && !contextoEmpresaGRUK.restaurantId) {
        contenedor.textContent = "Consultando registros financieros de la sede...";
        try {
          const {empresaId, sedeId} = contextoEmpresaGRUK;
          const response = await grukFetch("/api/finanzas/resumen/" + encodeURIComponent(empresaId) + "?sedeId=" + encodeURIComponent(sedeId) + "&precision=exact&cobertura=1", {cache:"no-store"});
          const data = await response.json();
          if (!response.ok || !data.ok || !data.resumenExacto) throw new Error("Resumen no disponible");
          const {ingresos, gastos, unidad} = data.resumenExacto;
          if (unidad !== "COP" || ![ingresos,gastos].every(v => typeof v === "string" && /^\d+\.\d{2}$/.test(v))) throw new Error("Datos financieros inválidos");
          contenedor.textContent = "";
          const heading = document.createElement("h3");
          heading.textContent = "Registros financieros de la sede — acumulado";
          contenedor.appendChild(heading);
          for (const [label,value] of [["Ventas pagadas",ingresos + " COP"],["Gastos registrados",gastos + " COP"]]) {
            const p = document.createElement("p");
            p.textContent = label + ": " + value;
            contenedor.appendChild(p);
          }
          const cobertura = data.cobertura;
          if (!cobertura || !Number.isSafeInteger(cobertura.ventasTotales) || !Number.isSafeInteger(cobertura.ventasConCosto) || cobertura.ventasConCosto < 0 || cobertura.ventasConCosto > cobertura.ventasTotales || typeof cobertura.costosConfiables !== "string" || !/^\d+\.\d{2}$/.test(cobertura.costosConfiables)) throw new Error("Cobertura inválida");
          const gross = cobertura.utilidadBrutaConfiable;
          for (const [label,value] of [["Ventas con costo verificado",cobertura.ventasConCosto + " / " + cobertura.ventasTotales],["Costos verificados",cobertura.costosConfiables + " COP"],["Utilidad bruta",cobertura.ventasTotales > 0 && cobertura.ventasTotales === cobertura.ventasConCosto && typeof gross === "string" && /^-?\d+\.\d{2}$/.test(gross) ? gross + " COP" : "No determinada"]]) {
            const p = document.createElement("p");
            p.textContent = label + ": " + value;
            contenedor.appendChild(p);
          }
          const note = document.createElement("p");
          note.textContent = "Resumen parcial: no representa utilidad neta ni flujo de caja. Nómina pendiente de conciliación.";
          contenedor.appendChild(note);
        } catch (error) {
          contenedor.textContent = "No se pudo consultar el resumen financiero. No se mostrarán cifras estimadas.";
        }
      } else {
        const f = await calcularFinanzasGRUK(getRestaurantId());
        contenedor.innerHTML = generarBloqueFinancieroGRUK(f);
      }
    }

    if (typeof inicializarTesoreriaGRUK === "function") {
      await inicializarTesoreriaGRUK();
    }
  }
}

function refrescarModuloActualGRUK() {
  const contenedor = document.getElementById("contenidoPrincipalGRUK");
  if (!contenedor) return;

  const moduloActual = contenedor.dataset.moduloActual;

  if (moduloActual) {
    inicializarModuloGRUK(moduloActual);
  }
}

socket.on("pedido:nuevo", (pedido) => {
  if (adminReadyGRUK && (contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : localStorage.getItem("adminRestaurantId")) && pedido.restaurantId === getRestaurantId()) {
    refrescarModuloActualGRUK();
  }
});

socket.on("pedido:actualizado", (pedido) => {
  if (adminReadyGRUK && (contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : localStorage.getItem("adminRestaurantId")) && pedido.restaurantId === getRestaurantId()) {
    refrescarModuloActualGRUK();
  }
});

socket.on("menu:actualizado", (payload) => {
  if (adminReadyGRUK && (contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : localStorage.getItem("adminRestaurantId")) && payload.restaurantId === getRestaurantId()) {
    refrescarModuloActualGRUK();
  }
});

socket.on("llamado:nuevo", (llamado) => {
  if (adminReadyGRUK && (contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : localStorage.getItem("adminRestaurantId")) && llamado.restaurantId === getRestaurantId()) {
    refrescarModuloActualGRUK();
  }
});

socket.on("llamado:actualizado", (llamado) => {
  if (adminReadyGRUK && (contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : localStorage.getItem("adminRestaurantId")) && llamado.restaurantId === getRestaurantId()) {
    refrescarModuloActualGRUK();
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("grukAuthToken");
  const restaurantIdUrl = new URLSearchParams(window.location.search).get("restaurantId");
  if (!token) {
    window.location.href = "/login.html";
    return;
  }
  try {
    // Every administrative session must resolve its scope from the authenticated API.
    // A local flag or restaurant ID must never select a different administrative mode.
    const contexto = await cargarContextoEmpresaGRUK();
    if (token !== localStorage.getItem("grukAuthToken")) throw new Error("Sesión modificada");
    if (restaurantIdUrl && restaurantIdUrl !== contexto.restaurantId) throw new Error("Contexto incorrecto");
    if (!["DUEÑO","ADMIN_SEDE"].includes(contexto.rol)) throw new Error("Rol administrativo requerido");
    contextoEmpresaGRUK = contexto;
    const tenant = document.getElementById("gruk-tenant");
    if (tenant) tenant.textContent = contexto.empresaNombre;
    for (const button of document.querySelectorAll("#menuAdminGRUK button")) {
      const action = button.getAttribute("onclick") || "";
      const match = action.match(/cargarModuloGRUK\('([^']+)'\)/);
      if (match) button.style.display = GRUKModuleRegistry.enabled(match[1], contexto) ? "" : "none";
    }
  } catch (error) {
    adminReadyGRUK = false;
    contextoEmpresaGRUK = null;
    const root = document.getElementById("contenidoPrincipalGRUK");
    if (root) {
      root.textContent = "No fue posible validar una empresa y sede autorizadas. Revisa tu conexión o inicia sesión nuevamente.";
      const link = document.createElement("a");
      link.href = "/login.html";
      link.textContent = "Iniciar sesión";
      root.appendChild(link);
    }
    return;
  }
  adminReadyGRUK = true;
    grukCloudEnableMenu();
  void window.inicializarAvisosOperativosGRUK?.();
  await cargarModuloGRUK("centro-control");
});

function grukCloudAdminAuthorized() {
  return adminReadyGRUK === true &&
    contextoEmpresaGRUK !== null &&
    Boolean(contextoEmpresaGRUK.empresaId) &&
    Boolean(contextoEmpresaGRUK.sedeId) &&
    ["DUEÑO","ADMIN_SEDE"].includes(
      contextoEmpresaGRUK.rol
    );
}

function grukCloudEnableMenu() {
  const button=document.getElementById(
    "grukCloudMenuButton"
  );

  if(!button)return;

  const allowed=grukCloudAdminAuthorized();

  button.hidden=!allowed;
  if (button.style) {
    button.style.display = allowed ? "" : "none";
  }
  button.onclick=allowed?abrirGrukCloudAdmin:null;
}

async function abrirGrukCloudAdmin() {
  if(!grukCloudAdminAuthorized())return;

  const scope=contextoEmpresaGRUK;
  const root=document.getElementById(
    "contenidoPrincipalGRUK"
  );

  if(!root)return;

  const section=document.createElement("section");
  section.className="gruk-cloud-panel";

  const heading=document.createElement("h2");
  heading.textContent="Centro de infraestructura GRUK";

  const description=document.createElement("p");
  description.textContent=
    "Estado: infraestructura operativa no habilitada. "+
    "Los respaldos empresariales reales requieren "+
    "custodia independiente y verificacion.";

  const mount=document.createElement("div");

  section.append(heading,description,mount);

  delete root.dataset.moduloActual;
  root.replaceChildren(section);

  try {
    const module=await import(
      "/gruk-cloud-dashboard.js"
    );

    if(
      !grukCloudAdminAuthorized() ||
      contextoEmpresaGRUK!==scope ||
      !root.contains(section)
    ){
      section.remove();
      return;
    }

    // No fabricate production observations.
    module.renderCloudDashboard(mount,null);
    void grukCloudReadServiceStatus(mount, contextoEmpresaGRUK);


  }catch{
    if(root.contains(section)){
      mount.textContent=
        "No fue posible cargar el panel de infraestructura.";
    }
  }
}


async function grukCloudReadServiceStatus(section,scope) {
  const status=document.createElement("p");

  status.className="gruk-cloud-warning";
  status.textContent="Consultando servicio de almacenamiento.";

  section.appendChild(status);

  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);

  try {
    const response=await fetch("/health/storage",{
      method:"GET",
      cache:"no-store",
      credentials:"same-origin",
      redirect:"error",
      signal:controller.signal
    });

    const data=await response.json();

    if (!grukCloudAdminAuthorized() ||
        contextoEmpresaGRUK!==scope ||
        !section.isConnected) return;

    if (
      data.component!=="gruk-storage" ||
      data.mode!=="standby" ||
      data.realBackupEnabled!==false ||
      data.readyForRealBackup!==false
    ) {
      throw Error("INVALID_STORAGE_STATUS");
    }

    if(response.status===200 &&
       data.status==="standby"){
      status.textContent=
        "Servicio de almacenamiento conectado. "+
        "Modo de espera; respaldos reales no habilitados.";
    }else if(response.status===503 &&
             data.status==="configuration-blocked"){
      status.textContent=
        "Configuracion de almacenamiento bloqueada "+
        "por seguridad.";
    }else{
      throw Error("UNKNOWN_STORAGE_STATUS");
    }

  }catch{
    if (
      grukCloudAdminAuthorized() &&
      contextoEmpresaGRUK===scope &&
      section.isConnected
    ){
      status.textContent=
        "No fue posible consultar el servicio de almacenamiento.";
    }
  }finally{
    clearTimeout(timer);
  }
}
