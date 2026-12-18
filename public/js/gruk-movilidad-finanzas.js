"use strict";

// GRUK Movilidad · Finanzas del conductor (cliente).
// Se carga en admin.html y lo invoca admin.js al abrir el módulo Movilidad.
// Todo el texto dinámico se inserta con textContent (nada de innerHTML).

(function () {
  const BASE = "/api/movilidad/finanzas";
  const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const VIGENCIA_GPS_MS = 60 * 1000;
  const INTERVALO_GPS_MS = 5000;
  const MAX_DESTINOS = 10;

  const formatoMoneda = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 2
  });

  const dinero = minor => formatoMoneda.format(minor / 100);

  function ulid() {
    let t = Date.now();
    let tiempo = "";
    for (let i = 0; i < 10; i += 1) {
      tiempo = CROCKFORD[t % 32] + tiempo;
      t = Math.floor(t / 32);
    }
    const azar = new Uint8Array(16);
    crypto.getRandomValues(azar);
    let sufijo = "";
    for (const b of azar) sufijo += CROCKFORD[b % 32];
    return tiempo + sufijo;
  }

  function elemento(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }

  function tarjeta(destino, titulo, valor, detalle) {
    const caja = elemento("div", "mov-card");
    caja.append(elemento("p", "", titulo), elemento("h3", "", valor));
    if (detalle) caja.append(elemento("p", "", detalle));
    destino.append(caja);
  }

  // "6.2442, -75.5812" o un enlace de Google Maps (…@6.2442,-75.5812,15z)
  function leerCoordenadas(texto) {
    const m = String(texto || "").match(
      /(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/
    );
    if (!m) throw new Error("Escribe las coordenadas como: 6.2442, -75.5812");
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new Error("Las coordenadas están fuera de rango.");
    }
    return { lat, lng };
  }

  async function llamar(ruta, { metodo = "GET", cuerpo, clave } = {}) {
    const cabeceras = { "Content-Type": "application/json" };
    if (clave) cabeceras["Idempotency-Key"] = clave;

    const respuesta = await window.grukFetch(BASE + ruta, {
      method: metodo,
      headers: cabeceras,
      ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
    });

    let datos = null;
    try {
      datos = await respuesta.json();
    } catch {
      datos = null;
    }

    if (!respuesta.ok || !datos?.ok) {
      const error = new Error(datos?.error || "No fue posible completar la operación.");
      error.codigo = datos?.codigo ?? datos?.code;
      error.estado = respuesta.status;
      throw error;
    }
    return datos;
  }

  window.inicializarFinanzasMovilidadGRUK = function (raiz, integracion) {
    const panel = raiz?.querySelector("#grukMovilidadFinanzas");
    if (!panel || panel.dataset.finanzasListo === "true") return;
    panel.dataset.finanzasListo = "true";

    const $ = selector => panel.querySelector(selector);

    const perfilForm = $("#grukFinPerfilForm");
    const perfilEstado = $("#grukFinPerfilEstado");
    const ingresoForm = $("#grukFinIngresoForm");
    const ingresoEstado = $("#grukFinIngresoEstado");
    const gastoForm = $("#grukFinGastoForm");
    const gastoEstado = $("#grukFinGastoEstado");
    const cotizarForm = $("#grukFinCotizarForm");
    const cotizarEstado = $("#grukFinCotizarEstado");

    const campos = perfilForm.elements;

    /* ----------------------------- utilidades ----------------------------- */
    const entero = (input, nombre) => {
      const n = Number(input.value);
      if (!Number.isSafeInteger(n) || n < 0) {
        throw new Error(`${nombre}: ingresa un valor entero válido.`);
      }
      return n;
    };

    const aMinor = (input, nombre) => {
      const n = entero(input, nombre) * 100;
      if (!Number.isSafeInteger(n)) throw new Error("El importe supera el límite permitido.");
      return n;
    };

    const aBps = (input, nombre) => {
      const n = Math.round(Number(input.value) * 100);
      if (!Number.isFinite(n) || n < 0 || n > 10000) {
        throw new Error(`${nombre}: porcentaje inválido.`);
      }
      return n;
    };

    const pesosDeMinor = minor => String(Math.round((minor || 0) / 100));

    /* ------------------------ claves de idempotencia ------------------------ */
    // Si el envío falla por red y se repite, se reutiliza la misma clave: el
    // servidor devuelve el registro original en vez de duplicarlo.
    // GRUK_V2000_CAPTURA_FINANCIERA_14G01

    const almacenamiento = window.GRUKMovilidadFinanzasOffline;

    const sesionValida = () =>
      panel.isConnected &&
      integracion?.isSessionCurrent?.() === true;

    const capturaDisponible = () =>
      sesionValida() &&
      typeof almacenamiento?.enqueue === "function" &&
      ["empresaId", "sedeId", "actorId"].every(
        campo => /^[a-f0-9]{24}$/i.test(
          integracion?.context?.[campo] || ""
        )
      );

    const formulariosEnCurso = new WeakSet();

    // GRUK_V2000_SINCRONIZACION_FINANCIERA_14G02

    const sincronizadorAPI =
      window.GRUKMovilidadFinanzasSync;

    const estadoSync = $("#grukFinSyncEstado");
    const botonSync = $("#grukFinSyncActualizar");

    let sincronizador = null;
    let cicloActivo = null;
    let sesionServidorValidada = false;
    let detenido = false;

    const guardSync = () =>
      !detenido &&
      sesionValida() &&
      sesionServidorValidada;

    // GRUK_V2000_VISUALIZACION_REPARTO_14G08R1

    let ultimoIngresoCapturado = null;

    function pintarIngresoConfirmado({
      operation,
      receipt
    }) {
      if (!guardSync()) return;

      if (
        operation?.tipo !== "INGRESO" ||
        receipt?.status !== "SERVER_CONFIRMED" ||
        receipt.serverConfirmed !== true ||
        receipt.eventId !== operation.eventId
      ) return;

      const scope = integracion.context;

      if (
        operation.empresaId !== scope.empresaId ||
        operation.sedeId !== scope.sedeId ||
        operation.actorId !== scope.actorId
      ) return;

      const d = receipt.distribucion;

      const campos = [
        "gananciaMinor",
        "compensacionDuenoMinor",
        "impuestosMinor",
        "operacionMinor"
      ];

      if (
        !d ||
        campos.some(c =>
          !Number.isSafeInteger(d[c]) || d[c] < 0
        )
      ) return;

      const monto = operation.payload.montoMinor;

      if (!Number.isSafeInteger(monto) || monto < 1) {
        return;
      }

      const suma = campos.reduce(
        (total, c) => total + BigInt(d[c]),
        0n
      );

      if (
        suma !== BigInt(monto) ||
        BigInt(d.gananciaMinor) * 10n < BigInt(monto)
      ) return;

      const destino = $("#grukFinIngresoReparto");

      if (!destino) return;

      const temporal = document.createElement("div");

      tarjeta(
        temporal,
        "Ingreso confirmado",
        dinero(monto)
      );

      tarjeta(
        temporal,
        "Ganancia protegida (prioridad 1)",
        dinero(d.gananciaMinor)
      );

      tarjeta(
        temporal,
        "Compensación al propietario",
        dinero(d.compensacionDuenoMinor)
      );

      tarjeta(
        temporal,
        "Reserva para impuestos",
        dinero(d.impuestosMinor)
      );

      tarjeta(
        temporal,
        "Gastos de operación",
        dinero(d.operacionMinor)
      );

      const nota = document.createElement("p");

      nota.textContent =
        "Último ingreso confirmado en este módulo. " +
        "Distribución virtual registrada por el servidor. " +
        "No representa transferencias bancarias. " +
        "Referencia: " + receipt.eventId;

      temporal.appendChild(nota);

      if (!guardSync()) return;

      destino.replaceChildren(
        ...Array.from(temporal.childNodes)
      );

      if (ultimoIngresoCapturado === operation.eventId) {
        ingresoEstado.textContent = receipt.replayed
          ? "Ingreso previamente registrado y confirmado."
          : "Ingreso registrado y distribuido correctamente.";
      }
    }

    function informarSync(mensaje) {
      if (estadoSync && sesionValida()) {
        estadoSync.textContent = mensaje;
      }
    }

    async function verificarSesionServidor() {
      sesionServidorValidada = false;

      if (!sesionValida() || !navigator.onLine) {
        return false;
      }

      const respuesta = await integracion.authenticatedFetch(
        "/api/onboarding/me",
        {
          method: "GET",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(15000)
        }
      );

      if (!respuesta.ok || !sesionValida()) {
        return false;
      }

      const datos = await respuesta.json();

      // Contrato explícito: no inferir identidades
      // ni aceptar una sesión con campos ausentes.
      // GRUK_V2000_CONTRATO_SESION_14G04

      const esperado = integracion.context;

      sesionServidorValidada =
        sesionValida() &&
        datos?.ok === true &&
        datos.empresaId === esperado.empresaId &&
        datos.sedeId === esperado.sedeId &&
        datos.usuarioId === esperado.actorId &&
        ["DUEÑO", "ADMIN_SEDE"].includes(datos.rol) &&
        datos.tipoNegocio === "servicios" &&
        datos.actividadEconomica === "mensajeria_movilidad";

      return sesionServidorValidada;
    }

    async function ejecutarSincronizacion() {
      if (!capturaDisponible() || detenido) return;

      if (!navigator.onLine) {
        informarSync(
          "Sin conexión. Las operaciones pendientes permanecen guardadas."
        );
        return;
      }

      if (
        typeof sincronizadorAPI?.crearSincronizador !== "function"
      ) {
        informarSync("Sincronizador no disponible.");
        return;
      }

      if (botonSync) botonSync.disabled = true;

      try {
        informarSync("Verificando sesión empresarial…");

        if (!await verificarSesionServidor()) {
          informarSync(
            "Sesión no verificada. Operaciones conservadas."
          );
          return;
        }

        if (!sincronizador) {
          sincronizador =
            sincronizadorAPI.crearSincronizador({
              context: integracion.context,
              isSessionCurrent: guardSync,
              onConfirmed: pintarIngresoConfirmado,
              isOnline: () => navigator.onLine === true,
              authenticatedFetch: (url, opciones) => {
                if (!guardSync()) {
                  throw Error("FINANZAS_SESSION_CHANGED");
                }

                return integracion.authenticatedFetch(
                  url, opciones
                );
              }
            });
        }

        let total = 0;
        let resultado;

        // Lotes limitados: no bloquear indefinidamente
        // la interfaz ante una cola extensa.
        for (let lote = 0; lote < 5; lote++) {
          if (!guardSync() || !navigator.onLine) break;

          resultado = await sincronizador.sincronizar();

          total += resultado.confirmadas || 0;

          if (
            resultado.estado !== "PENDIENTES_RESTANTES" ||
            resultado.confirmadas === 0
          ) break;
        }

        if (!guardSync()) return;

        if (total > 0) {
          await Promise.allSettled([
            refrescarCuenta(),
            refrescarTarifa()
          ]);
        }

        const mensajes = {
          COMPLETADO:
            "Sincronización completada.",
          PENDIENTES_RESTANTES:
            "Quedan operaciones pendientes. Puedes sincronizar nuevamente.",
          SYNC_BUSY:
            "Otra pestaña está sincronizando.",
          SESSION_BLOCKED:
            "Sesión bloqueada. Operaciones conservadas.",
          LOCK_UNAVAILABLE:
            "Este navegador no admite sincronización coordinada.",
          OFFLINE:
            "Sin conexión. Operaciones conservadas.",
          PENDING_RETRY:
            "Servidor no disponible. Operaciones conservadas.",
          CONFLICT_REVIEW:
            "Una operación requiere revisión.",
          CONFIRMATION_INVALID:
            "Respuesta no verificable. Operaciones conservadas.",
          REQUIERE_REVISION:
            "Una operación requiere revisión. Los registros pendientes se conservan."
        };

        informarSync(
          `Confirmadas en este ciclo: ${total}. ` +
          (mensajes[resultado?.estado] ||
            "Consulta las operaciones pendientes.")
        );

      } catch {
        informarSync(
          "Sincronización interrumpida. " +
          "Las operaciones pendientes se conservan."
        );
      } finally {
        sesionServidorValidada = false;

        if (botonSync) botonSync.disabled = false;
      }
    }

    function solicitarSincronizacion() {
      if (cicloActivo) return cicloActivo;

      cicloActivo = ejecutarSincronizacion().finally(() => {
        cicloActivo = null;
      });

      return cicloActivo;
    }

    function alReconectar() {
      if (sesionValida()) {
        void solicitarSincronizacion();
      }
    }

    function alDesconectar() {
      sesionServidorValidada = false;

      informarSync(
        "Sin conexión. Puedes seguir registrando ingresos y gastos."
      );
    }

    function alCambiarSesion(evento) {
      if (
        evento.key === "grukAuthToken" ||
        evento.key === null
      ) {
        if (!sesionValida()) {
          detenerSincronizacion();
        }
      }
    }

    function detenerSincronizacion() {
      detenido = true;
      sesionServidorValidada = false;

      window.removeEventListener("online", alReconectar);
      window.removeEventListener("offline", alDesconectar);
      window.removeEventListener("storage", alCambiarSesion);
      botonSync?.removeEventListener(
        "click", solicitarSincronizacion
      );

      observador.disconnect();
    }

    const observador = new MutationObserver(() => {
      if (!panel.isConnected || !sesionValida()) {
        detenerSincronizacion();
      }
    });

    if (capturaDisponible()) {
      observador.observe(document.body, {
        childList: true,
        subtree: true
      });

      window.addEventListener("online", alReconectar);
      window.addEventListener("offline", alDesconectar);
      window.addEventListener("storage", alCambiarSesion);

      botonSync?.addEventListener(
        "click", solicitarSincronizacion
      );
    }

    async function capturarFinanzas({
      formulario,
      estado,
      tipo,
      payload
    }) {
      if (formulariosEnCurso.has(formulario)) return;

      if (!capturaDisponible()) {
        throw Error(
          "Registro financiero no disponible. Verifica tu sesión."
        );
      }

      formulariosEnCurso.add(formulario);

      const controles = Array.from(formulario.elements);
      const estados = controles.map(c => c.disabled);

      controles.forEach(c => {
        c.disabled = true;
      });

      try {
        estado.textContent =
          "Guardando operación en este dispositivo…";

        const operacion = await almacenamiento.enqueue({
          context: integracion.context,
          tipo,
          payload,
          isSessionCurrent: sesionValida
        });

        if (!sesionValida()) return;

        if (
          operacion?.syncStatus !== "pending" ||
          operacion?.serverConfirmed !== false ||
          !operacion.eventId
        ) {
          throw Error("FINANZAS_CAPTURE_INVALID");
        }

        if (tipo === "INGRESO") {
          ultimoIngresoCapturado = operacion.eventId;
        }

        formulario.reset();

        estado.textContent =
          "Guardado en este dispositivo. " +
          "Pendiente de confirmación del servidor. " +
          "Referencia: " + operacion.eventId;

        if (navigator.onLine) {
          void solicitarSincronizacion();
        }

      } finally {
        controles.forEach((c, i) => {
          c.disabled = estados[i];
        });

        formulariosEnCurso.delete(formulario);
      }
    }

    /* ------------------------------- PERFIL -------------------------------- */
    function actualizarPropiedad() {
      const tipo = campos.propiedad.value;
      const financiado = tipo === "financiado";
      const tercero = tipo === "tercero";

      panel.querySelector("[data-fin-cuota]").hidden = !financiado;
      panel.querySelector("[data-fin-tercero]").hidden = !tercero;
      for (const nodo of panel.querySelectorAll("[data-fin-deuda]")) {
        nodo.hidden = !(financiado || tercero);
      }

      campos.cuota.disabled = !financiado;
      campos.liquidacion.disabled = !tercero;
      campos.saldoPendiente.disabled = !(financiado || tercero);
      campos.acreedor.disabled = !(financiado || tercero);
    }

    function actualizarOperacion() {
      const suma =
        Number(campos.pctGanancia.value || 0) +
        Number(campos.pctDueno.value || 0) +
        Number(campos.pctImpuestos.value || 0);
      campos.pctOperacion.value = String(Math.round((100 - suma) * 100) / 100);
    }

    campos.propiedad.addEventListener("change", actualizarPropiedad);
    for (const nombre of ["pctGanancia", "pctDueno", "pctImpuestos"]) {
      campos[nombre].addEventListener("input", actualizarOperacion);
    }
    actualizarPropiedad();

    function llenarPerfil(p) {
      campos.propiedad.value = p.propiedad;
      actualizarPropiedad();
      campos.arriendo.value = pesosDeMinor(p.arriendoMensualMinor);
      campos.cuota.value = pesosDeMinor(p.cuotaVehiculoMensualMinor);
      campos.liquidacion.value = pesosDeMinor(p.liquidacionTerceroMensualMinor);
      campos.saldoPendiente.value = pesosDeMinor(p.saldoPendienteMinor);
      campos.acreedor.value = p.acreedor || "";
      campos.tanqueada.value = pesosDeMinor(p.costoRecargaMinor);
      campos.autonomia.value = String(p.kilometrosAutonomia);
      campos.kmMensuales.value = String(p.kilometrosMensuales);
      campos.pctGanancia.value = String(p.porcentajes.gananciaBps / 100);
      campos.pctDueno.value = String(p.porcentajes.compensacionDuenoBps / 100);
      campos.pctImpuestos.value = String(p.porcentajes.impuestosBps / 100);
      campos.factorRecogida.value = String(p.tarifa.factorRecogidaBps / 100);
      campos.minimaViaje.value = pesosDeMinor(p.tarifa.minimaViajeMinor);
      campos.redondeo.value = pesosDeMinor(p.tarifa.redondeoMinor);
      actualizarOperacion();
    }

    perfilForm.addEventListener("submit", async evento => {
      evento.preventDefault();
      perfilEstado.textContent = "Guardando…";
      try {
        const financiado = campos.propiedad.value === "financiado";
        const tercero = campos.propiedad.value === "tercero";

        const cuerpo = {
          propiedad: campos.propiedad.value,
          arriendoMensualMinor: aMinor(campos.arriendo, "Arriendo"),
          cuotaVehiculoMensualMinor: financiado ? aMinor(campos.cuota, "Cuota") : 0,
          liquidacionTerceroMensualMinor: tercero ? aMinor(campos.liquidacion, "Liquidación") : 0,
          saldoPendienteMinor: financiado || tercero ? aMinor(campos.saldoPendiente, "Saldo pendiente") : 0,
          acreedor: financiado || tercero ? campos.acreedor.value.trim() : "",
          costoRecargaMinor: aMinor(campos.tanqueada, "Tanqueada"),
          kilometrosAutonomia: entero(campos.autonomia, "Kilómetros por tanqueada"),
          kilometrosMensuales: entero(campos.kmMensuales, "Kilómetros al mes"),
          porcentajes: {
            gananciaBps: aBps(campos.pctGanancia, "Ganancia"),
            compensacionDuenoBps: aBps(campos.pctDueno, "Dueño"),
            impuestosBps: aBps(campos.pctImpuestos, "Impuestos")
          },
          tarifa: {
            factorRecogidaBps: aBps(campos.factorRecogida, "Cobro de recogida"),
            minimaViajeMinor: aMinor(campos.minimaViaje, "Tarifa mínima"),
            redondeoMinor: Math.max(1, aMinor(campos.redondeo, "Redondeo"))
          }
        };

        const datos = await llamar("/perfil", { metodo: "PUT", cuerpo });
        perfilEstado.textContent = "Obligaciones guardadas.";
        if (datos.tarifa) pintarTarifa(datos.tarifa);
        else await refrescarTarifa();
        await refrescarCuenta();
      } catch (error) {
        perfilEstado.textContent = error.message;
      }
    });

    /* -------------------------------- TARIFA -------------------------------- */
    function pintarTarifa(t) {
      const destino = $("#grukFinTarifa");
      destino.replaceChildren();
      tarjeta(destino, "Costo real por kilómetro", dinero(t.desglose.costoKmMinor));
      tarjeta(destino, "Cobrar por km con pedido", dinero(t.tarifaKmMinor));
      tarjeta(destino, "Cobrar por km hacia la recogida", dinero(t.tarifaKmRecogidaMinor));
      $("#grukFinTarifaNota").textContent = t.explicacion.resumen;
    }

    async function refrescarTarifa() {
      try {
        const datos = await llamar("/tarifa");
        pintarTarifa(datos.tarifa);
      } catch (error) {
        $("#grukFinTarifa").replaceChildren();
        $("#grukFinTarifaNota").textContent = error.message;
      }
    }

    /* ---------------- PROYECCIÓN FINANCIERA ---------------- */

    let revisionProyeccion = 0;

    const seccionesProyeccion = [
      "#grukFinProyeccionIndicadores",
      "#grukFinProyeccionObligaciones",
      "#grukFinProyeccionDeuda",
      "#grukFinProyeccionDistribucion",
      "#grukFinProyeccionMotivo",
      "#grukFinProyeccionAlertas"
    ];

    function limpiarProyeccion() {
      for (const selector of seccionesProyeccion) {
        $(selector)?.replaceChildren();
      }
    }

    function pintarProyeccion(p) {
      if (
        p?.naturaleza !== "PROYECCION_NO_CONTABLE" ||
        !p.obligaciones ||
        !p.combustible ||
        !p.recomendacion ||
        !p.rangoNecesidadesOperacion
      ) {
        throw new Error("Proyección financiera inválida.");
      }

      const moneda = new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: p.moneda,
        maximumFractionDigits: 2
      });

      const valor = n => {
        if (!Number.isSafeInteger(n)) {
          return "No disponible";
        }
        return moneda.format(n / 100);
      };

      const porcentaje = n =>
        Number.isSafeInteger(n)
          ? `${(n / 100).toFixed(2)} %`
          : "No disponible";

      const indicadores =
        $("#grukFinProyeccionIndicadores");

      const obligaciones =
        $("#grukFinProyeccionObligaciones");

      const deuda =
        $("#grukFinProyeccionDeuda");

      const distribucion =
        $("#grukFinProyeccionDistribucion");

      const alertas =
        $("#grukFinProyeccionAlertas");

      const o = p.obligaciones;
      const c = p.combustible;
      const r = p.recomendacion;

      limpiarProyeccion();

      tarjeta(
        indicadores,
        "Ingresos de los últimos 30 días",
        valor(p.ingresos30dMinor)
      );

      tarjeta(
        indicadores,
        "Combustible proyectado",
        valor(c.proyectadoMinor),
        `Gasto registrado: ${valor(c.gastoReal30dMinor)}`
      );

      tarjeta(
        indicadores,
        "Otros gastos registrados",
        valor(p.otrosGastos30dMinor)
      );

      tarjeta(
        indicadores,
        "Necesidad operativa estimada",
        valor(p.rangoNecesidadesOperacion.minimoEstimadoMinor)
          + " – " +
        valor(p.rangoNecesidadesOperacion.maximoEstimadoMinor),
        "Rango estimado, pendiente de conciliación."
      );

      tarjeta(
        obligaciones,
        "Arriendo mensual",
        valor(o.arriendoMensualMinor)
      );

      tarjeta(
        obligaciones,
        "Cuota mensual del vehículo",
        valor(o.cuotaVehiculoMensualMinor)
      );

      tarjeta(
        obligaciones,
        "Liquidación al propietario",
        valor(o.liquidacionTerceroMensualMinor)
      );

      tarjeta(
        obligaciones,
        "Total obligaciones mensuales",
        valor(o.totalMensualMinor)
      );

      tarjeta(
        deuda,
        "Saldo pendiente del vehículo",
        valor(o.saldoPendienteVehiculoMinor),
        "Informativo. No se suma como gasto mensual."
      );

      const conceptos = [
        ["Ganancia protegida", "gananciaBps"],
        ["Compensación al dueño", "compensacionDuenoBps"],
        ["Reserva tributaria", "impuestosBps"],
        ["Reserva operativa", "operacionBps"]
      ];

      for (const [nombre, clave] of conceptos) {
        const actual = r.porcentajesActuales?.[clave];
        const recomendado =
          r.porcentajesRecomendados?.[clave];

        tarjeta(
          distribucion,
          nombre,
          porcentaje(recomendado),
          `Actual: ${porcentaje(actual)}`
        );
      }

      $("#grukFinProyeccionMotivo").textContent =
        r.motivo || "No hay recomendación disponible.";

      const advertir = texto => {
        alertas.append(elemento("p", "", texto));
      };

      if (r.deficitActualMinor > 0) {
        advertir(
          "Déficit operativo estimado con la distribución actual: "
          + valor(r.deficitActualMinor)
        );
      }

      if (r.deficitProyectadoMinor > 0) {
        advertir(
          "Déficit estimado después del ajuste recomendado: "
          + valor(r.deficitProyectadoMinor)
        );
      }

      if (p.calidadEvidencia === "PARCIAL") {
        advertir(
          "Evidencia parcial. Completa y verifica los datos financieros."
        );
      }

      if (!c.evidenciaCompleta) {
        advertir(
          "Faltan datos suficientes para estimar el consumo de combustible."
        );
      }

      if (p.posibleSolapamiento) {
        advertir(
          "Posible duplicación entre obligaciones y gastos registrados. "
          + "El rango presentado contempla esta incertidumbre."
        );
      }

      if (p.requiereConciliarPagos) {
        advertir("Los pagos reales están pendientes de conciliación.");
      }

      if (!p.incluyeVencimientosVerificados) {
        advertir("La proyección no incluye vencimientos verificados.");
      }

      if (r.estado === "EVIDENCIA_INSUFICIENTE") {
        advertir("No hay ingresos suficientes para evaluar la cobertura.");
      }
    }

    async function refrescarProyeccion() {
      const estado = $("#grukFinProyeccionEstado");
      if (!estado) return;

      const revision = ++revisionProyeccion;

      limpiarProyeccion();
      estado.textContent = "Calculando proyección…";

      try {
        const { proyeccion } =
          await llamar("/proyeccion");

        if (
          revision !== revisionProyeccion ||
          !panel.isConnected
        ) return;

        pintarProyeccion(proyeccion);

        estado.textContent =
          "Proyección actualizada. Sin modificaciones contables.";
      } catch (error) {
        if (
          revision !== revisionProyeccion ||
          !panel.isConnected
        ) return;

        limpiarProyeccion();

        estado.textContent =
          error.message || "No se pudo obtener la proyección.";
      }
    }

    $("#grukFinProyeccionActualizar")
      ?.addEventListener("click", refrescarProyeccion);

    /* -------------------------------- CUENTA -------------------------------- */
    async function refrescarCuenta() {
      const destino = $("#grukFinCuenta");
      try {
        const { cuenta } = await llamar("/cuenta");
        destino.replaceChildren();
        tarjeta(destino, "Ingresos registrados", dinero(cuenta.totalIngresosMinor));
        tarjeta(destino, "Ganancia del conductor", dinero(cuenta.saldos.gananciaMinor));
        tarjeta(destino, "Compensación al dueño", dinero(cuenta.saldos.compensacionDuenoMinor));
        tarjeta(destino, "Impuestos", dinero(cuenta.saldos.impuestosMinor));
        tarjeta(
          destino,
          "Gastos de operación (disponible)",
          dinero(cuenta.saldos.operacionMinor),
          `Gastos registrados: ${dinero(cuenta.totalGastosMinor)}`
        );
        // GRUK_V2000_CONTROL_VISUAL_13B

        const control = cuenta.controlFinanciero;
        const recomendacion = cuenta.recomendacionDistribucion;

        const avisos = Array.isArray(cuenta.alertas)
          ? [...cuenta.alertas]
          : [];

        if (control) {
          const importeValido = valor =>
            Number.isSafeInteger(valor);

          const indicadores = [
            [
              "Saldo virtual neto",
              control.saldoVirtualNetoMinor,
              "Ingresos registrados menos gastos registrados."
            ],
            [
              "Reservas protegidas",
              control.reservasProtegidasMinor,
              "Ganancia, compensación al dueño e impuestos."
            ],
            [
              "Ganancia protegida",
              control.gananciaProtegidaMinor,
              "Reserva virtual; no equivale a efectivo disponible."
            ],
            [
              "Disponibilidad operativa virtual",
              control.operacionDisponibleMinor,
              "Reserva restante para cubrir la operación."
            ],
            [
              "Déficit operativo",
              control.deficitOperativoMinor,
              control.deficitOperativoMinor > 0
                ? "Los gastos superan la reserva operativa."
                : "Sin déficit en los registros evaluados."
            ]
          ];

          for (const [titulo, valor, detalle] of indicadores) {
            if (importeValido(valor)) {
              tarjeta(destino, titulo, dinero(valor), detalle);
            }
          }

          if (control.deficitOperativoMinor > 0) {
            avisos.push(
              "Déficit operativo detectado. " +
              "Revisa costos, obligaciones y tarifas. " +
              "No utilices automáticamente la ganancia protegida."
            );
          }

          avisos.push(
            "Las reservas son virtuales y requieren " +
            "conciliación con el dinero realmente recibido."
          );
        }

        if (recomendacion) {
          const estados = {
            EVIDENCIA_INSUFICIENTE:
              "Información insuficiente",
            DISTRIBUCION_SOSTENIBLE:
              "Cobertura histórica suficiente",
            INGRESOS_INSUFICIENTES:
              "Ingresos insuficientes",
            REQUIERE_REVISION_DE_OBLIGACIONES:
              "Revisar obligaciones",
            AJUSTE_RECOMENDADO:
              "Ajuste recomendado"
          };

          const caja = elemento("div", "mov-card");

          caja.append(
            elemento("h3", "", "Inteligencia de distribución"),
            elemento(
              "p",
              "",
              estados[recomendacion.estado] ||
                "Evaluación financiera"
            )
          );

          if (typeof recomendacion.motivo === "string") {
            caja.append(
              elemento("p", "", recomendacion.motivo)
            );
          }

          const actual = recomendacion.porcentajesActuales;
          const propuesta = recomendacion.porcentajesRecomendados;

          const porcentaje = bps =>
            Number.isSafeInteger(bps) &&
            bps >= 0 && bps <= 10000
              ? (bps / 100).toLocaleString("es-CO", {
                  maximumFractionDigits: 2
                }) + "%"
              : "No disponible";

          const conceptos = [
            ["Ganancia", "gananciaBps"],
            ["Compensación al dueño", "compensacionDuenoBps"],
            ["Impuestos", "impuestosBps"],
            ["Operación", "operacionBps"]
          ];

          if (actual && propuesta) {
            for (const [nombre, clave] of conceptos) {
              caja.append(
                elemento(
                  "p",
                  "",
                  `${nombre}: actual ${porcentaje(actual[clave])}` +
                  ` | recomendado ${porcentaje(propuesta[clave])}`
                )
              );
            }
          }

          caja.append(
            elemento(
              "p",
              "",
              "La ganancia mínima del 10% permanece protegida."
            ),
            elemento(
              "p",
              "",
              "Evaluación basada en registros históricos. " +
              "No incluye todas las obligaciones futuras."
            ),
            elemento(
              "p",
              "",
              "La recomendación no modifica tus porcentajes " +
              "ni tus obligaciones sin autorización."
            )
          );

          destino.append(caja);
        }

        $("#grukFinCuentaExplicacion").textContent =
          cuenta.explicacion.resumen;

        $("#grukFinCuentaAlertas").textContent =
          avisos.join(" ");
      } catch (error) {
        destino.replaceChildren();
        $("#grukFinCuentaExplicacion").textContent = error.message;
        $("#grukFinCuentaAlertas").textContent = "";
      } finally {
        await refrescarProyeccion();
      }
    }

    $("#grukFinCuentaActualizar").addEventListener("click", refrescarCuenta);

    /* ------------------------------- INGRESOS ------------------------------- */
    ingresoForm.elements.descripcion.maxLength = 300;

    ingresoForm.addEventListener("submit", async evento => {
      evento.preventDefault();

      if (formulariosEnCurso.has(ingresoForm)) return;

      try {
        const cuerpo = {
          montoMinor: aMinor(
            ingresoForm.elements.monto,
            "Valor cobrado"
          ),
          tipo: ingresoForm.elements.tipo.value,
          descripcion:
            ingresoForm.elements.descripcion.value.trim()
        };

        if (cuerpo.montoMinor < 1) {
          throw Error("El valor debe ser mayor a 0.");
        }

        await capturarFinanzas({
          formulario: ingresoForm,
          estado: ingresoEstado,
          tipo: "INGRESO",
          payload: cuerpo
        });

      } catch (error) {
        ingresoEstado.textContent = error.message;
      }
    });


    // GRUK_V2000_COBROS_UI_12M
    const cobroForm = $("#grukFinCobroForm");
    const cobroEstado = $("#grukFinCobroEstado");
    const cobroBoton = $("#grukFinCobroConfirmar");
    const cobroActualizar = $("#grukFinCobrosActualizar");

    const ingresosCobro = new Map();

    let cobroEnCurso = false;
    let consultaCobrosEnCurso = false;

    function actualizarCobroSeleccionado() {
      if (!cobroForm) return;

      const ingreso = ingresosCobro.get(
        cobroForm.elements.ingresoId.value
      );

      const efectivo =
        cobroForm.elements.metodo.value === "efectivo";

      const recibido = cobroForm.elements.recibido;

      $("#grukFinCobroRecibido").hidden = !efectivo;

      recibido.disabled = !efectivo;
      recibido.required = efectivo;

      if (!efectivo) recibido.value = "";

      $("#grukFinCobroImporte").textContent = ingreso
        ? `Importe registrado: ${dinero(ingreso.montoMinor)}`
        : "Selecciona un ingreso registrado.";

      cobroForm.elements.confirmacionCobro.checked = false;

      cobroBoton.disabled =
        !ingreso ||
        !cobroForm.elements.metodo.value ||
        cobroEnCurso ||
        consultaCobrosEnCurso ||
        !navigator.onLine;
    }

    async function refrescarIngresosCobro() {
      if (
        !cobroForm ||
        cobroEnCurso ||
        consultaCobrosEnCurso
      ) return;

      const selector = cobroForm.elements.ingresoId;

      consultaCobrosEnCurso = true;
      cobroActualizar.disabled = true;
      cobroBoton.disabled = true;

      ingresosCobro.clear();

      selector.replaceChildren(
        elemento("option", "", "Seleccionar ingreso")
      );

      selector.options[0].value = "";

      try {
        if (!navigator.onLine) {
          throw new Error(
            "Necesitas conexión para consultar y confirmar cobros."
          );
        }

        const datos = await llamar("/ingresos?limit=100");

        if (!Array.isArray(datos.ingresos)) {
          throw new Error("Respuesta de ingresos no compatible.");
        }

        for (const ingreso of datos.ingresos) {
          const id = String(ingreso._id || "");

          if (
            !/^[a-f0-9]{24}$/i.test(id) ||
            ingreso.tipo !== "viaje" ||
            ingreso.vinculoContable ||
            !Number.isSafeInteger(ingreso.montoMinor) ||
            ingreso.montoMinor <= 0 ||
            ingresosCobro.has(id)
          ) continue;

          ingresosCobro.set(id, ingreso);

          const descripcion =
            String(ingreso.descripcion || "Viaje o domicilio");

          const opcion = elemento(
            "option",
            "",
            `${descripcion} — ${dinero(ingreso.montoMinor)}`
          );

          opcion.value = id;
          selector.append(opcion);
        }

        cobroEstado.textContent = ingresosCobro.size
          ? "Selecciona un ingreso pendiente de vinculación."
          : "No hay ingresos de viaje disponibles para confirmar.";

      } catch (error) {
        ingresosCobro.clear();
        cobroEstado.textContent = error.message;
      } finally {
        consultaCobrosEnCurso = false;
        cobroActualizar.disabled = false;
        actualizarCobroSeleccionado();
      }
    }

    if (cobroForm) {
      cobroBoton.disabled = true;

      cobroActualizar.addEventListener(
        "click",
        refrescarIngresosCobro
      );

      cobroForm.elements.ingresoId.addEventListener(
        "change",
        actualizarCobroSeleccionado
      );

      cobroForm.elements.metodo.addEventListener(
        "change",
        actualizarCobroSeleccionado
      );

      cobroForm.addEventListener("submit", async evento => {
        evento.preventDefault();

        if (cobroEnCurso || consultaCobrosEnCurso) return;

        if (!navigator.onLine) {
          cobroEstado.textContent =
            "No se permiten confirmaciones de cobro sin conexión.";
          return;
        }

        const ingresoId = cobroForm.elements.ingresoId.value;
        const ingreso = ingresosCobro.get(ingresoId);
        const metodo = cobroForm.elements.metodo.value;

        if (
          !ingreso ||
          !["efectivo", "transferencia", "tarjeta",
            "nequi", "daviplata", "otro"].includes(metodo) ||
          !cobroForm.elements.confirmacionCobro.checked
        ) {
          cobroEstado.textContent =
            "Selecciona el ingreso y confirma el pago recibido.";
          return;
        }

        const cuerpo = {
          ingresoId,
          metodo,
          confirmacionCobro: true
        };

        const cliente =
          cobroForm.elements.cliente.value.trim();

        if (cliente) cuerpo.cliente = cliente;

        if (metodo === "efectivo") {
          const recibido =
            cobroForm.elements.recibido.value.trim();

          if (!/^\d{1,15}(?:\.\d{1,2})?$/.test(recibido)) {
            cobroEstado.textContent =
              "Ingresa un valor recibido válido.";
            return;
          }

          const [entero, decimal = ""] = recibido.split(".");

          const minor =
            BigInt(entero) * 100n +
            BigInt(decimal.padEnd(2, "0"));

          if (
            minor < BigInt(ingreso.montoMinor) ||
            minor > BigInt(Number.MAX_SAFE_INTEGER)
          ) {
            cobroEstado.textContent =
              "El efectivo recibido no cubre el importe o supera el límite.";
            return;
          }

          cuerpo.recibido = recibido;
        }

        cobroEnCurso = true;
        cobroBoton.disabled = true;
        cobroActualizar.disabled = true;

        const controles = Array.from(cobroForm.elements);
        const estados = controles.map(c => c.disabled);

        controles.forEach(c => { c.disabled = true; });

        let confirmado = false;

        cobroEstado.textContent = "Confirmando cobro…";

        try {
          const datos = await llamar(
            "/ingresos/confirmar-cobro",
            { metodo: "POST", cuerpo }
          );

          const cobro = datos.cobro;

          if (
            datos.naturaleza !== "COBRO_CENTRAL_DECLARADO" ||
            cobro?.estado !== "COBRO_REGISTRADO" ||
            String(cobro.ingresoId) !== ingresoId ||
            cobro.montoMinor !== ingreso.montoMinor ||
            cobro.moneda !== "COP" ||
            !/^[a-f0-9]{24}$/i.test(String(cobro.ventaId)) ||
            !/^[a-f0-9]{24}$/i.test(String(cobro.movimientoId))
          ) {
            throw new Error(
              "Resultado no verificable. Consulta el estado antes de repetir."
            );
          }

          confirmado = true;

          ingresosCobro.delete(ingresoId);

          for (const opcion of cobroForm.elements.ingresoId.options) {
            if (opcion.value === ingresoId) {
              opcion.remove();
              break;
            }
          }

          cobroForm.reset();

          cobroEstado.textContent = datos.replayed
            ? "El cobro ya estaba registrado. No se duplicó."
            : "Cobro registrado en la contabilidad central.";

          if (cobro.asignacion === "SIN_ASIGNAR") {
            cobroEstado.textContent +=
              " Pendiente de asignación a una cuenta de tesorería.";
          }

          await refrescarCuenta();

        } catch (error) {
          cobroEstado.textContent =
            error.codigo === "COBROS_NO_HABILITADOS"
              ? "La confirmación contable todavía no está habilitada."
              : `${error.message} Consulta el estado antes de cambiar los datos o repetir.`;

        } finally {
          controles.forEach((c, i) => {
            c.disabled = estados[i];
          });

          cobroEnCurso = false;
          cobroActualizar.disabled = false;

          actualizarCobroSeleccionado();

          if (!confirmado) {
            cobroForm.elements.confirmacionCobro.checked = false;
          }
        }
      });
    }


    /* -------------------------------- GASTOS -------------------------------- */
    gastoForm.elements.descripcion.maxLength = 300;

    gastoForm.addEventListener("submit", async evento => {
      evento.preventDefault();

      if (formulariosEnCurso.has(gastoForm)) return;

      try {
        const cuerpo = {
          categoria: gastoForm.elements.categoria.value,
          valorMinor: aMinor(
            gastoForm.elements.valor,
            "Valor del gasto"
          ),
          descripcion:
            gastoForm.elements.descripcion.value.trim()
        };

        if (cuerpo.valorMinor < 1) {
          throw Error("El valor debe ser mayor a 0.");
        }

        await capturarFinanzas({
          formulario: gastoForm,
          estado: gastoEstado,
          tipo: "GASTO",
          payload: cuerpo
        });

      } catch (error) {
        gastoEstado.textContent = error.message;
      }
    });

    /* ----------------------- UBICACIÓN EN TIEMPO REAL ----------------------- */
    const gps = { watchId: null, socket: null, ultima: null, ultimoEnvio: 0, vigilante: null };
    const gpsBoton = $("#grukFinGpsBoton");
    const gpsEstado = $("#grukFinGpsEstado");

    function detenerGps(mensaje = "Ubicación en vivo apagada.") {
      if (gps.watchId !== null) navigator.geolocation.clearWatch(gps.watchId);
      if (gps.socket) {
        gps.socket.emit("movilidad:ubicacion:detener");
        gps.socket.disconnect();
      }
      if (gps.vigilante) clearInterval(gps.vigilante);
      gps.watchId = null;
      gps.socket = null;
      gps.ultima = null;
      gps.vigilante = null;
      gpsBoton.textContent = "Activar mi ubicación en vivo";
      gpsEstado.textContent = mensaje;
    }

    function iniciarGps() {
      if (!navigator.geolocation) {
        gpsEstado.textContent = "Este dispositivo no tiene GPS disponible.";
        return;
      }

      const token = localStorage.getItem("grukAuthToken");
      if (typeof window.io === "function" && token) {
        gps.socket = window.io({ auth: { token } });
      }

      gps.watchId = navigator.geolocation.watchPosition(
        posicion => {
          const punto = {
            lat: posicion.coords.latitude,
            lng: posicion.coords.longitude
          };
          gps.ultima = { ...punto, ts: Date.now() };
          gpsEstado.textContent = "Ubicación en vivo activa.";

          if (gps.socket && Date.now() - gps.ultimoEnvio >= INTERVALO_GPS_MS) {
            gps.ultimoEnvio = Date.now();
            gps.socket.emit("movilidad:ubicacion", punto);
          }
        },
        () => {
          detenerGps("No pude leer tu ubicación. Revisa el permiso de GPS del navegador.");
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );

      gpsBoton.textContent = "Apagar mi ubicación en vivo";
      gpsEstado.textContent = "Buscando señal GPS…";

      // Si el usuario sale del módulo, se apaga el GPS solo.
      gps.vigilante = setInterval(() => {
        if (!panel.isConnected) detenerGps();
      }, 5000);
    }

    gpsBoton.addEventListener("click", () => {
      if (gps.watchId === null) iniciarGps();
      else detenerGps();
    });

    /* ------------------------------- COTIZADOR ------------------------------- */
    const destinosCaja = $("#grukFinDestinos");

    function agregarDestino() {
      if (destinosCaja.children.length >= MAX_DESTINOS) {
        cotizarEstado.textContent = `Máximo ${MAX_DESTINOS} destinos.`;
        return;
      }

      const fila = elemento("div", "mov-form-grid");
      fila.dataset.destino = "true";

      const coordenadas = elemento("input");
      coordenadas.type = "text";
      coordenadas.maxLength = 300;
      coordenadas.required = true;
      coordenadas.placeholder = "Destino: 6.2100, -75.5700";
      coordenadas.setAttribute("aria-label", "Coordenadas del destino");

      const nombre = elemento("input");
      nombre.type = "text";
      nombre.maxLength = 120;
      nombre.placeholder = "Nombre del destino (opcional)";
      nombre.setAttribute("aria-label", "Nombre del destino");

      const quitar = elemento("button", "mov-link", "Quitar");
      quitar.type = "button";
      quitar.addEventListener("click", () => {
        if (destinosCaja.children.length > 1) fila.remove();
      });

      fila.append(coordenadas, nombre, quitar);
      destinosCaja.append(fila);
    }

    $("#grukFinAgregarDestino").addEventListener("click", agregarDestino);
    agregarDestino();

    function pintarCotizacion(datos) {
      const destino = $("#grukFinCotizacion");
      destino.replaceChildren();

      for (const opcion of datos.opciones) {
        const caja = elemento("div", "mov-card");
        caja.append(
          elemento("h3", "", opcion.etiqueta),
          elemento(
            "p",
            "",
            `Hasta la recogida: ${opcion.kmRecogida} km → ${dinero(opcion.cobroRecogidaMinor)}`
          ),
          elemento(
            "p",
            "",
            `Con el pedido: ${opcion.kmPaquete} km → ${dinero(opcion.cobroPaqueteMinor)}`
          ),
          ...(
            Number.isSafeInteger(opcion.subtotalDistanciaMinor)
              ? [
                  elemento(
                    "p",
                    "",
                    `Subtotal por distancia: ${dinero(opcion.subtotalDistanciaMinor)}`
                  )
                ]
              : []
          ),
          ...(
            Number.isSafeInteger(opcion.ajusteTotalMinor)
              ? [
                  elemento(
                    "p",
                    "",
                    `Ajuste total de tarifa: ${dinero(opcion.ajusteTotalMinor)}`
                  )
                ]
              : []
          ),
          elemento("h3", "", `Cobrar: ${dinero(opcion.totalMinor)}`),
          elemento(
            "p",
            "",
            `Ganancia estimada: ${dinero(opcion.reparto.gananciaMinor)}. ` +
            `Reserva operativa estimada: ${dinero(opcion.reparto.operacionMinor)}.`
          )
        );
        // GRUK_V2000_TRANSPARENCIA_TARIFARIA_13B

        const detalles = [
          ["Costo operativo estimado del recorrido", opcion.costoIntegralMinor],
          ["Precio mínimo sostenible estimado", opcion.pisoSostenibleMinor],
          ["Ajuste de cobertura incluido en la tarifa", opcion.ajusteCoberturaMinor]
        ];

        for (const [titulo, valor] of detalles) {
          if (Number.isSafeInteger(valor)) {
            caja.append(
              elemento("p", "", `${titulo}: ${dinero(valor)}`)
            );
          }
        }

        if (Number.isFinite(opcion.kmTotales)) {
          caja.append(
            elemento(
              "p",
              "",
              `Distancia total considerada: ${opcion.kmTotales} km`
            )
          );
        }

        caja.append(
          elemento(
            "p",
            "",
            "Los ajustes de cobertura están incluidos en el precio " +
            "final y no deben sumarse nuevamente."
          ),
          elemento(
            "p",
            "",
            "Cotización estimada según las distancias y costos " +
            "disponibles. No constituye un cobro confirmado " +
            "ni garantiza la rentabilidad real del recorrido."
          )
        );

        if (opcion.paradas) {
          caja.append(elemento("p", "", `Paradas: ${opcion.paradas.join(" → ")}`));
        }
        destino.append(caja);
      }
    }

    cotizarForm.addEventListener("submit", async evento => {
      evento.preventDefault();
      cotizarEstado.textContent = "Calculando…";
      try {
        const recogida = {
          ...leerCoordenadas(cotizarForm.elements.recogida.value),
          ...(cotizarForm.elements.recogidaNombre.value.trim()
            ? { nombre: cotizarForm.elements.recogidaNombre.value.trim() }
            : {})
        };

        const destinos = Array.from(destinosCaja.querySelectorAll("[data-destino]")).map(fila => {
          const [coordenadas, nombre] = fila.querySelectorAll("input");
          return {
            ...leerCoordenadas(coordenadas.value),
            ...(nombre.value.trim() ? { nombre: nombre.value.trim() } : {})
          };
        });

        const cuerpo = {
          recogida,
          destinos,
          modo: cotizarForm.elements.modo.value
        };

        // Si el GPS está activo y reciente, se usa como punto de partida; si no,
        // el servidor usa la última ubicación que recibió por Socket.IO.
        if (gps.ultima && Date.now() - gps.ultima.ts <= VIGENCIA_GPS_MS) {
          cuerpo.origen = { lat: gps.ultima.lat, lng: gps.ultima.lng };
        }

        const datos = await llamar("/cotizar", { metodo: "POST", cuerpo });
        pintarCotizacion(datos);
        cotizarEstado.textContent = "Cotización lista. No registra ningún ingreso.";
      } catch (error) {
        $("#grukFinCotizacion").replaceChildren();
        cotizarEstado.textContent =
          error.codigo === "UBICACION_ACTUAL_REQUERIDA"
            ? "Activa tu ubicación en vivo para saber cuántos km hay hasta la recogida."
            : error.message;
      }
    });

    /* ------------------------------ carga inicial ------------------------------ */
    (async () => {
      try {
        const { perfil } = await llamar("/perfil");
        if (perfil) llenarPerfil(perfil);
        else perfilEstado.textContent = "Registra tus obligaciones para empezar.";
      } catch (error) {
        perfilEstado.textContent = error.message;
      }
      await Promise.all([refrescarTarifa(), refrescarCuenta()]);

      if (capturaDisponible() && navigator.onLine) {
        void solicitarSincronizacion();
      }
    })();
  };
})();
