"use strict";

function escaparGRUK(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// Presentation only: never mutate stored decisions or user-provided records.
function textoEjecutivoGRUK(valor) {
  return String(valor ?? "").replace(/\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?)*|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/gu, "").trim();
}

// Read current authorized financial data independently of historical decisions.
async function cargarIndicadoresActualesGRUK() {
  const root = document.getElementById("indicadoresActualesGRUK");
  const ctx = typeof contextoEmpresaGRUK !== "undefined" ? contextoEmpresaGRUK : null;
  if (!root) return;
  const vigente = () => root.isConnected && contextoEmpresaGRUK === ctx;
  if (!ctx?.empresaId || !ctx?.sedeId) { root.textContent = "Selecciona una sede autorizada."; return; }
  const sede = encodeURIComponent(ctx.sedeId);
  const consultar = async url => {
    const res = await grukFetch(url, {cache:"no-store"});
    const data = await res.json();
    if (!res.ok || !data.ok) throw Error("Consulta financiera no disponible");
    return data;
  };
  const [t,f] = await Promise.allSettled([
    // Match Finanzas: server enforces owner company scope or admin authorized branch.
    consultar("/api/tesoreria/resumen"),
    consultar("/api/finanzas/resumen/"+encodeURIComponent(ctx.empresaId)+"?sedeId="+sede+"&precision=exact&cobertura=1")
  ]);
  if (!vigente()) return;
  const tes = t.status === "fulfilled" ? t.value.resumen : null;
  const pro = t.status === "fulfilled" ? t.value.proyeccion : null;
  const fin = f.status === "fulfilled" ? f.value : null;
  const monto = v => typeof v === "number" && Number.isFinite(v) ? v.toLocaleString("es-CO",{style:"currency",currency:"COP",minimumFractionDigits:2}) : "No verificable";
  const exacto = v => typeof v === "string" && /^\d+\.\d{2}$/.test(v) ? v.replace(/\B(?=(\d{3})+\.)/g,".").replace(/\.(\d{2})$/,",$1")+" COP" : "No verificable";
  const estado = tes?.estadoConfiabilidad === "COMPLETO" ? "Saldo registrado · alcance autorizado" : tes?.estadoConfiabilidad === "PARCIAL" ? "Saldo parcial: requiere conciliación" : tes?.estadoConfiabilidad === "SIN_CONFIGURAR" ? "No hay cuentas en el alcance autorizado" : "Consulta no disponible";
  const indicadores = [
    ["Tesorería · alcance autorizado",monto(tes?.saldoDisponible),estado],
    ["Caja operativa libre",monto(pro?.saldoLibreOperativo),"Descontadas las reservas; requiere saldo completo"],
    ["Ventas pagadas",exacto(fin?.resumenExacto?.ingresos),"Acumulado de la sede; no equivale a saldo"],
    ["Ventas registradas",Number.isSafeInteger(fin?.cobertura?.ventasTotales)?String(fin.cobertura.ventasTotales):"No verificable","Ventas pagadas de la sede"],
    ["Cobros sin asignar",monto(tes?.movimientosSinAsignar?.entradas?.monto),"No incluidos en cuentas asignadas"],
    ["Gastos registrados",exacto(fin?.resumenExacto?.gastos),"Acumulado de la sede"],
    ["Obligaciones exigibles · 7 días",monto(pro?.obligaciones?.proximos7d?.monto),"Incluye vencidas; monto cuantificado"],
    ["Cobros previstos · 7 días",monto(pro?.cobrosEsperados?.proximos7d?.monto),"Proyección, no saldo disponible"]
  ];
  root.innerHTML = '<p>Tesorería y obligaciones: mismo alcance autorizado de Finanzas. Ventas y gastos: sede seleccionada.</p><section class="gruk-kpis" aria-label="Indicadores financieros actuales">'+indicadores.map(([label,value,note])=>'<article class="gruk-kpi"><span>'+escaparGRUK(label)+'</span><strong>'+escaparGRUK(value)+'</strong><small>'+escaparGRUK(note)+'</small></article>').join("")+'</section>';
  if (tes?.advertencia) { const p=document.createElement("p");p.textContent=tes.advertencia;root.appendChild(p); }
  const btn=document.createElement("button");btn.type="button";btn.textContent="Actualizar saldos";btn.addEventListener("click",()=>{btn.disabled=true;cargarIndicadoresActualesGRUK().catch(()=>{btn.disabled=false;});});root.appendChild(btn);
}

async function inicializarCentroControlGRUK() {
  await Promise.allSettled([cargarIndicadoresActualesGRUK(),cargarDecisionCerebroGRUK()]);
}

async function cargarPlanesPagoDecisionGRUK(
  decisionId
) {
  const res =
    await grukFetch(
      `/api/cerebro/decisiones/${encodeURIComponent(
        decisionId
      )}/planes-pago`
    );

  const data =
    await res.json();

  if (!res.ok || !data.ok) {
    throw new Error(
      data.error ||
      "No fue posible consultar los planes de pago"
    );
  }

  return Array.isArray(data.planes)
    ? data.planes
    : [];
}

function renderizarPlanesPagoGRUK(
  planes
) {
  if (!Array.isArray(planes) || !planes.length) {
    return "";
  }

  return planes.map((plan) => `
    <div class="card">
      <h3>Plan autorizado con caja actual</h3>
      <p>
        <strong>Total autorizado:</strong>
        ${formatoCOP(plan.totalAutorizado || 0)}
      </p>
      <p>
        <strong>Saldo disponible al aprobar:</strong>
        ${formatoCOP(plan.saldoDisponibleSnapshot || 0)}
      </p>
      <p>
        <strong>Estado:</strong>
        PENDIENTE DE CONFIRMACIÓN MANUAL
      </p>
      <ol>
        ${(plan.items || []).map((item) => `
          <li>
            ${escaparGRUK(item.descripcion || "Obligación")}
            · ${formatoCOP(item.monto || 0)}
            · vence ${item.fechaVencimiento
              ? escaparGRUK(
                  new Date(
                    item.fechaVencimiento
                  ).toLocaleDateString("es-CO")
                )
              : "sin fecha"}
            · <strong>${escaparGRUK(item.estado || "")}</strong>
            ${item.estado === "PENDIENTE_CONFIRMACION"
              ? `
                <button
                  data-plan-confirmar="1"
                  data-plan="${escaparGRUK(plan._id)}"
                  data-item="${escaparGRUK(item._id)}"
                >
                  Verificar pago en Caja
                </button>
              `
              : item.estado === "REQUIERE_REGISTRO_PAGO"
                ? "<em> · requiere documento/pago real en GRUK</em>"
                : ""}
          </li>
        `).join("")}
      </ol>
      <p>
        <small>
          Este plan es una autorización operativa. GRUK no ha movido dinero ni ha confirmado pagos bancarios.
        </small>
      </p>
    </div>
  `).join("");
}

async function cargarDecisionCerebroGRUK() {
  const contenedor = document.getElementById("cerebroDecisionGRUK");
  if (!contenedor) return;

  try {
    const res = await grukFetch("/api/cerebro/ultima-decision");
    const data = await res.json();

    if (!res.ok || !data.ok) {
      contenedor.innerHTML = "<p>No fue posible consultar al Cerebro.</p>";
      return;
    }

    const d = data.decision;
    if (!d) {
      contenedor.innerHTML = "<p>El Cerebro todavía no ha generado una decisión empresarial.</p>";
      return;
    }

    const ordenes = d.ordenes_por_departamento || [];
    const financiero = d.contexto_financiero || null;

    let planesPago = [];

    try {
      planesPago =
        await cargarPlanesPagoDecisionGRUK(
          d._id
        );
    } catch (error) {
      console.error(
        "Planes de pago no disponibles:",
        error
      );
    }

    const politicaPagos =
      financiero?.politicaPriorizacionPagos || null;

    const excepcionesPago =
      Array.isArray(
        financiero?.excepcionesPrioridadPago
      )
        ? financiero.excepcionesPrioridadPago
        : [];

    const excepcionesPagoHTML =
      excepcionesPago.length
        ? `
          <h4>Excepciones temporales aplicadas</h4>
          <ul>
            ${excepcionesPago.map((item) => `
              <li>
                ${escaparGRUK(item.origenTipo)}
                · ${escaparGRUK(item.motivo)}
                · expira ${escaparGRUK(
                  new Date(item.expiresAt).toLocaleString("es-CO")
                )}
              </li>
            `).join("")}
          </ul>
        `
        : "";

    const politicaPagosHTML =
      politicaPagos
        ? `
          <p>
            <strong>Política de prioridad:</strong>
            ${politicaPagos.usar_precedencia_categoria
              ? `ACTIVA · ${escaparGRUK(
                  (politicaPagos.precedencia_categorias || [])
                    .join(" > ")
                )}`
              : "INACTIVA · vencimiento, fecha y monto"}
          </p>
        `
        : "";

    const cobrosPrioritarios =
      Array.isArray(financiero?.cobrosPriorizados)
        ? financiero.cobrosPriorizados
        : [];

    const carteraHTML =
      cobrosPrioritarios.length
        ? `
          <h4>Cobros priorizados</h4>
          <ol>
            ${cobrosPrioritarios.map((item) => `
              <li>
                ${escaparGRUK(item.descripcion || "Venta pendiente")}
                · ${formatoCOP(item.monto || 0)}
                · vence ${item.fechaVencimiento
                  ? escaparGRUK(new Date(item.fechaVencimiento).toLocaleDateString("es-CO"))
                  : "sin fecha"}
                · ${escaparGRUK(item.clasificacion || "")}
              </li>
            `).join("")}
          </ol>
          <p><strong>Total priorizado:</strong> ${formatoCOP(financiero.montoCobrosPriorizados || 0)}</p>
          <p><strong>Faltante después de estos cobros:</strong> ${formatoCOP(financiero.faltanteDespuesCobrosPriorizados || 0)}</p>
        `
        : "";

    const planPagoHTML = (titulo, items) => {
      const lista = Array.isArray(items) ? items : [];

      if (!lista.length) return "";

      return `
        <h4>${escaparGRUK(titulo)}</h4>
        <ol>
          ${lista.map((item) => `
            <li>
              ${escaparGRUK(item.descripcion || "Obligación")}
              ${item.categoria ? `[${escaparGRUK(item.categoria)}]` : ""}
              · ${formatoCOP(item.monto || 0)}
              · vence ${item.fechaVencimiento
                ? escaparGRUK(new Date(item.fechaVencimiento).toLocaleDateString("es-CO"))
                : "sin fecha"}
              · <strong>${escaparGRUK(item.estadoCobertura || "")}</strong>
            </li>
          `).join("")}
        </ol>
      `;
    };

    const etiquetasEstado = { CUBIERTO_CON_CAJA_ACTUAL: "Cubierto con caja actual", COMPLETO: "Información completa", SIN_DATO: "Sin información", SIN_SALDO_VERIFICABLE: "Saldo no verificable" };
    const estadoVisible = value => etiquetasEstado[value] || "Estado no clasificado";
    const contextoFinanciero = financiero
      ? `
        <div class="card">
          <h3>Contexto financiero de la decisión</h3>
          <dl class="gruk-financial-grid">
          <div><dt>Estado 7 días</dt><dd>${escaparGRUK(estadoVisible(financiero.estado7d || "SIN_DATO"))}</dd></div>
          <div><dt>Confiabilidad</dt><dd>${escaparGRUK(estadoVisible(financiero.confiabilidad || "SIN_DATO"))}</dd></div>
          <div><dt>Saldo bancario / tesorería</dt><dd>${financiero.saldoActual === null || financiero.saldoActual === undefined ? "No verificable" : formatoCOP(financiero.saldoActual)}</dd></div>
          <div><dt>Caja operativa libre</dt><dd>${financiero.saldoOperativo === null || financiero.saldoOperativo === undefined ? "No verificable" : formatoCOP(financiero.saldoOperativo)}</dd></div>
          <div><dt>Reservas activas</dt><dd>${formatoCOP(financiero.reservasActivasTotal || 0)}</dd></div>
          <div><dt>Ganancia del dueño separada</dt><dd>${formatoCOP(financiero.reservaUtilidadDueno || 0)}</dd></div>
          <div><dt>Obligaciones 7 días</dt><dd>${formatoCOP(financiero.obligaciones7d || 0)}</dd></div>
          <div><dt>Cobros esperados 7 días</dt><dd>${formatoCOP(financiero.cobros7d || 0)}</dd></div>
          <div><dt>Brecha con caja actual</dt><dd>${formatoCOP(financiero.faltanteConCajaActual || 0)}</dd></div>
          <div><dt>Brecha aun cobrando todo</dt><dd>${formatoCOP(financiero.faltanteAunCobrandoTodo || 0)}</dd></div>
          <div><dt>Fecha crítica</dt><dd>${financiero.fechaCritica ? escaparGRUK(new Date(financiero.fechaCritica).toLocaleDateString("es-CO")) : "Sin fecha"}</dd></div>
          </dl>
          ${politicaPagosHTML}
          ${excepcionesPagoHTML}
          ${carteraHTML}
          ${planPagoHTML(
            "Plan de pagos con caja actual",
            financiero.planPagosCajaActual
          )}
          ${planPagoHTML(
            "Plan de pagos considerando cobros priorizados",
            financiero.planPagosConCobros
          )}
        </div>
      `
      : "";

    const seccionesDecision = [
      ["Diagnóstico", d.decision_general?.situacion],
      ["Causa principal", d.decision_general?.causa_raiz],
      ["Perspectiva", d.decision_general?.prediccion],
      ["Evaluación de riesgos", d.riesgo_si_no_se_hace],
      ["Seguimiento en 7 días", d.como_medir_exito_en_7_dias]
    ];
    const resumen = `<section class="card gruk-intelligence"><p class="gruk-eyebrow">GRUK INTELLIGENCE</p><h2>Decisión ejecutiva</h2><dl class="gruk-decision-list">${seccionesDecision.map(([label,value])=>`<div><dt>${label}</dt><dd>${escaparGRUK(textoEjecutivoGRUK(value) || "Sin información disponible")}</dd></div>`).join("")}</dl></section>`;

    const tarjetas = ordenes.map((o) => {
      const acciones = o.estado === "PENDIENTE_APROBACION"
        ? `<button data-accion="aprobar" data-decision="${escaparGRUK(d._id)}" data-orden="${escaparGRUK(o._id)}">Aprobar</button> <button data-accion="rechazar" data-decision="${escaparGRUK(d._id)}" data-orden="${escaparGRUK(o._id)}">Rechazar</button>`
        : `<p><strong>Estado:</strong> ${escaparGRUK(o.estado)}</p>`;

      const deadline = o.deadline ? new Date(o.deadline).toLocaleDateString("es-CO") : "Sin fecha";
      return `<div class="card"><h3>${escaparGRUK(o.departamento)}</h3><p>${escaparGRUK(o.tarea)}</p><p><strong>Prioridad:</strong> ${escaparGRUK(o.prioridad)}</p><p><strong>KPI:</strong> ${escaparGRUK(o.kpi_a_medir)}</p><p><strong>Fecha límite:</strong> ${escaparGRUK(deadline)}</p>${acciones}</div>`;
    }).join("");

    const planesPagoHTML =
      renderizarPlanesPagoGRUK(
        planesPago
      );

    const iconos = ["M3 17l6-6 4 4 8-9M15 6h6v6","M3 6h18v12H3zM16 12h2","M5 3h14v18H5zM8 8h8M8 12h8","M4 12h16M14 6l6 6-6 6"];
    const icono = path => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    const metricas = [
      ["Tesorería", financiero?.saldoActual],
      ["Caja operativa", financiero?.saldoOperativo],
      ["Obligaciones · 7 días", financiero?.obligaciones7d],
      ["Cobros previstos · 7 días", financiero?.cobros7d]
    ];
    const monto = v => typeof v === "number" && Number.isFinite(v) ? formatoCOP(v) : "No disponible";
    const kpis = '<section class="gruk-kpis" aria-label="Indicadores históricos de la última decisión">' + metricas.map(([label,v],i) => '<article class="gruk-kpi"><span>'+icono(iconos[i])+escaparGRUK(label)+'</span><strong>'+escaparGRUK(monto(v))+'</strong><small>Última decisión registrada</small></article>').join("") + '</section>';
    const values = metricas.slice(1).filter(([,v])=>typeof v==="number"&&Number.isFinite(v)&&v>=0);
    const max = Math.max(1,...values.map(([,v])=>v));
    const chart = '<section class="card gruk-chart"><p class="gruk-eyebrow">TESORERÍA</p><h2>Panorama de liquidez</h2>'+ (values.length?values.map(([label,v])=>'<div class="gruk-bar-row"><span>'+escaparGRUK(label)+'</span><strong>'+escaparGRUK(monto(v))+'</strong><div class="gruk-bar-track"><div style="width:'+ (v/max*100) +'%"></div></div></div>').join(""):'<p>Sin datos verificables para graficar.</p>')+'</section>';
    const caja = financiero?.saldoOperativo, deuda = financiero?.obligaciones7d;
    const cobertura = typeof caja==="number"&&Number.isFinite(caja)&&typeof deuda==="number"&&Number.isFinite(deuda)&&deuda>0 ? Math.max(0,Math.min(100,caja/deuda*100)) : null;
    const ring = '<section class="card gruk-coverage"><h2>Cobertura de obligaciones</h2>'+(cobertura===null?'<p>Sin obligaciones positivas verificadas para calcular cobertura.</p>':'<div class="gruk-ring" style="--coverage:'+cobertura+'%"><strong>'+Math.round(cobertura)+'%</strong></div><p>Caja operativa frente a obligaciones de 7 días</p>')+'</section>';
    contenedor.innerHTML =
      '<div class="gruk-command-layout"><div>' + kpis + '<div class="gruk-analytics">'+chart+ring+'</div>' + '<nav class="gruk-shortcuts" aria-label="Accesos rápidos">' + [["inventario","Inventario"],["finanzas","Finanzas"],["reportes","Reportes"],["costos","Costos"],["junta-directiva","Junta Directiva"],["configuracion","Configuración"]].map(([id,label])=>'<button type="button" data-gruk-shortcut="'+id+'">'+label+'</button>').join("") + '</nav></div><aside>' + resumen + '<section class="card"><h3>Órdenes de la última decisión</h3><p>'+ordenes.length+' órdenes registradas</p></section></aside></div>' + contextoFinanciero +
      planesPagoHTML +
      tarjetas;
    contenedor.querySelectorAll("button[data-gruk-shortcut]").forEach(b=>b.addEventListener("click",()=>cargarModuloGRUK(b.dataset.grukShortcut)));
    contenedor.querySelectorAll("button[data-accion]").forEach((boton) => {
      boton.addEventListener("click", () => procesarOrdenCerebroGRUK(
        boton.dataset.decision,
        boton.dataset.orden,
        boton.dataset.accion
      ));
    });

    contenedor
      .querySelectorAll(
        "button[data-plan-confirmar]"
      )
      .forEach((boton) => {
        boton.addEventListener(
          "click",
          () =>
            confirmarItemPlanPagoGRUK(
              boton.dataset.plan,
              boton.dataset.item
            )
        );
      });
  } catch (error) {
    console.error("Cerebro no disponible:", error);
    contenedor.innerHTML = "<p>Error consultando la decisión empresarial.</p>";
  }
}

async function confirmarItemPlanPagoGRUK(
  planId,
  itemId
) {
  try {
    const res =
      await grukFetch(
        `/api/cerebro/planes-pago/${encodeURIComponent(
          planId
        )}/items/${encodeURIComponent(
          itemId
        )}/confirmar`,
        {
          method: "POST"
        }
      );

    const data =
      await res.json();

    if (!res.ok || !data.ok) {
      throw new Error(
        data.error ||
        "No fue posible verificar el pago."
      );
    }

    await cargarDecisionCerebroGRUK();
  } catch (error) {
    console.error(
      "GRUK verificar pago:",
      error
    );

    alert(
      error.message ||
      "No fue posible verificar el pago."
    );
  }
}

async function procesarOrdenCerebroGRUK(decisionId, ordenId, accion) {
  if (!["aprobar", "rechazar"].includes(accion)) return;
  const verbo = accion === "aprobar" ? "Aprobar" : "Rechazar";
  if (!confirm(`${verbo} esta orden del Cerebro?`)) return;

  try {
    const res = await grukFetch(
      `/api/cerebro/decisiones/${encodeURIComponent(decisionId)}/ordenes/${encodeURIComponent(ordenId)}/${accion}`,
      { method: "POST" }
    );
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || `No se pudo ${accion} la orden.`);
    await cargarDecisionCerebroGRUK();
  } catch (error) {
    console.error(`GRUK ${accion} orden:`, error);
    alert(error.message || `No se pudo ${accion} la orden.`);
  }
}
