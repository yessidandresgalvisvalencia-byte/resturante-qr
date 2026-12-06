// Categories are suggestions, not restrictions. Existing categories are never renamed.
function categoriasInventarioGRUK(tipo) {
  const comunes = ["Insumos", "Herramientas", "Repuestos", "Equipos", "Consumibles", "Empaques", "Limpieza", "Otros"];
  const sector = {
    restaurante: ["Carnes","Lácteos","Verduras","Frutas","Bebidas","Salsas","Congelados","Abarrotes"],
    retail: ["Mercancía","Ferretería","Electricidad","Plomería","Tecnología","Ropa y accesorios","Hogar","Papelería","Alimentos y bebidas"],
    servicios: ["Materiales de servicio","Suministros de oficina","Materiales técnicos"],
    otro: ["Mercancía","Materias primas","Materiales","Productos terminados","Suministros"]
  };
  return [...new Set([...(sector[tipo] || sector.otro),...comunes])];
}
function configurarCategoriasInventarioGRUK() {
  const ctx = typeof contextoEmpresaGRUK !== "undefined" ? contextoEmpresaGRUK : null;
  const tipo = ctx?.tipoNegocio || (!ctx && restaurantInventarioGRUK() ? "restaurante" : "otro");
  const lista = document.getElementById("inventarioCategoriasSugeridas");
  if (lista) {
    lista.replaceChildren(...categoriasInventarioGRUK(tipo).map(valor => {
      const option = document.createElement("option"); option.value = valor; return option;
    }));
  }
}
function restaurantInventarioGRUK() {
  return typeof contextoEmpresaGRUK !== "undefined" && contextoEmpresaGRUK ? contextoEmpresaGRUK.restaurantId : getRestaurantId();
}
function rutaInventarioGRUK(restaurantId) {
  return restaurantId ? "/api/inventario/" + encodeURIComponent(restaurantId) : "/api/inventario";
}
async function guardarInventario() {
  try {
    const restaurantId =
      restaurantInventarioGRUK();

    const body = {
      restaurantId,
      nombre: document.getElementById("inventarioNombre").value,
      categoria: document.getElementById("inventarioCategoria").value.trim(),
      cantidad: Number(document.getElementById("inventarioCantidad").value),
      costo: Number(document.getElementById("inventarioCosto").value || 0),
      unidad: document.getElementById("inventarioUnidad").value,
      proveedor: document.getElementById("inventarioProveedor").value,
      fechaCompra: document.getElementById("inventarioCompra").value,
      fechaVencimiento: document.getElementById("inventarioVencimiento").value || null
    };

    if (!body.categoria || body.categoria.length > 80) { alert("Escribe o selecciona una categoría de hasta 80 caracteres."); return; }
    const res = await grukFetch("/api/inventario", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (!res.ok || !data.ok) {
      alert(data.error || "Error guardando");
      return;
    }

    alert("Inventario guardado");
    cargarInventario();

  } catch (error) {
    console.log(error);
  }
}

const estadoFiltrosInventarioGRUK = { page: 1, limit: 50 };

function escaparInventarioGRUK(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\x27/g, "&#039;");
}

function leerFiltrosInventarioGRUK() {
  return {
    q: document.getElementById("inventarioFiltroTexto")?.value.trim() || "",
    categoria: document.getElementById("inventarioFiltroCategoria")?.value || "",
    estado: document.getElementById("inventarioFiltroEstado")?.value || "",
    stock: document.getElementById("inventarioFiltroStock")?.value || "",
    proveedor: document.getElementById("inventarioFiltroProveedor")?.value.trim() || "",
    orden: document.getElementById("inventarioFiltroOrden")?.value || "vencimiento",
    page: estadoFiltrosInventarioGRUK.page,
    limit: estadoFiltrosInventarioGRUK.limit
  };
}

function construirQueryInventarioGRUK() {
  const params = new URLSearchParams();
  Object.entries(leerFiltrosInventarioGRUK()).forEach(([clave, valor]) => {
    if (valor !== "" && valor !== null && valor !== undefined) params.set(clave, String(valor));
  });
  return params.toString();
}

function aplicarFiltrosInventarioGRUK() {
  estadoFiltrosInventarioGRUK.page = 1;
  cargarInventario();
}

function limpiarFiltrosInventarioGRUK() {
  ["inventarioFiltroTexto","inventarioFiltroCategoria","inventarioFiltroEstado","inventarioFiltroStock","inventarioFiltroProveedor"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  const orden = document.getElementById("inventarioFiltroOrden");
  if (orden) orden.value = "vencimiento";
  aplicarFiltrosInventarioGRUK();
}

function cambiarPaginaInventarioGRUK(page) {
  const numero = Number(page);
  if (!Number.isInteger(numero) || numero < 1) return;
  estadoFiltrosInventarioGRUK.page = numero;
  cargarInventario();
}

function renderizarPaginacionInventarioGRUK(paginacion) {
  const contenedor = document.getElementById("inventarioPaginacion");
  if (!contenedor) return;
  const page = Number(paginacion?.page || 1);
  const totalPaginas = Number(paginacion?.totalPaginas || 1);
  if (totalPaginas <= 1) { contenedor.innerHTML = ""; return; }
  contenedor.innerHTML = `<button ${page <= 1 ? "disabled" : ""} onclick="cambiarPaginaInventarioGRUK(${page - 1})">← Anterior</button><span>Página <strong>${page}</strong> de <strong>${totalPaginas}</strong></span><button ${page >= totalPaginas ? "disabled" : ""} onclick="cambiarPaginaInventarioGRUK(${page + 1})">Siguiente →</button>`;
}

let debounceInventarioGRUK = null;
function registrarFiltrosInventarioGRUK() {
  ["inventarioFiltroTexto","inventarioFiltroProveedor"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      clearTimeout(debounceInventarioGRUK);
      debounceInventarioGRUK = setTimeout(aplicarFiltrosInventarioGRUK, 300);
    });
  });
  ["inventarioFiltroCategoria","inventarioFiltroEstado","inventarioFiltroStock","inventarioFiltroOrden"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("change", aplicarFiltrosInventarioGRUK);
  });
}
async function cargarInventario() {
  try {
    const restaurantId =
      restaurantInventarioGRUK();

    const queryInventario = construirQueryInventarioGRUK();
    const res = await grukFetch(`${rutaInventarioGRUK(restaurantId)}?${queryInventario}`);
    const data = await res.json();

    if (!data.ok) return;

    const contenedor = document.getElementById("inventarioLista");
    const resumen = document.getElementById("inventarioResumen");

    if (!contenedor) return;

    contenedor.innerHTML = "";

    const productos = data.productos || [];

    const productosOrdenados = productos;

    if (resumen) {
      const r = data.resumen || {};

      resumen.innerHTML = `
        <div class="card">
          <h3>Resumen de inventario filtrado</h3>
          <p>Productos encontrados: <strong>${Number(r.totalProductos || 0)}</strong></p>
          <p>Stock bajo: <strong>${Number(r.stockBajo || 0)}</strong></p>
          <p>Agotados: <strong>${Number(r.agotados || 0)}</strong></p>
          <p>Próximos a vencer: <strong>${Number(r.proximos || 0)}</strong></p>
          <p>Vencidos: <strong>${Number(r.vencidos || 0)}</strong></p>
          <p>Valor filtrado: <strong>${formatoCOP(Number(r.valorInventario || 0))}</strong></p>
        </div>
      `;
    }

    const meta = document.getElementById("inventarioResultadosMeta");
    if (meta) {
      meta.innerHTML = `Mostrando <strong>${productos.length}</strong> de <strong>${Number(data.paginacion?.total || 0)}</strong> resultado(s)`;
    }

    contenedor.innerHTML = `
      <table style="
        width:100%;
        border-collapse:collapse;
        background:rgba(15,23,42,85);
        color:white;
        border-radius:12px;
        overflow:hidden;
      ">
        <thead>
          <tr style="background:#0f172a;color:white;">
            <th style="padding:12px;">Producto</th>
            <th style="padding:12px;">Categoría</th>
            <th style="padding:12px;">Cantidad</th>
            <th style="padding:12px;">Unidad</th>
            <th style="padding:12px;">Costo</th>
            <th style="padding:12px;">Total</th>
            <th style="padding:12px;">Proveedor</th>
            <th style="padding:12px;">Vence</th>
            <th style="padding:12px;">Estado</th>
            <th style="padding:12px;">Días</th>
            <th style="padding:12px;">Acción</th>
          </tr>
        </thead>

        <tbody>
          ${productosOrdenados.map(producto => {
            const costoUnitario = Number(
              producto.costo ||
              producto.precioCompra ||
              0
            );

            const valorTotalProducto =
              Number(producto.cantidad || 0) * costoUnitario;

            return `
              <tr style="border-bottom:1px solid rgba(255,255,255,15);">
                <td>${escaparInventarioGRUK(producto.nombre)}</td>
                <td>${escaparInventarioGRUK(producto.categoria)}</td>
                <td>${producto.cantidad}</td>
                <td>${escaparInventarioGRUK(producto.unidad)}</td>
                <td>${formatoCOP(costoUnitario)}</td>
                <td>${formatoCOP(valorTotalProducto)}</td>
                <td>${escaparInventarioGRUK(producto.proveedor || "-")}</td>
                <td>
                  ${
                    producto.fechaVencimiento
                      ? producto.fechaVencimiento.split("T")[0]
                      : "No aplica"
                  }
                </td>
                <td>
                  ${
                    producto.estado === "vigente"
                      ? "Vigente"
                      : producto.estado === "proximo"
                        ? "Próximo"
                        : producto.estado === "agotado"
                          ? "Agotado"
                          : "Vencido"
                  }
                </td>
                <td>${producto.diasRestantes === null || producto.diasRestantes === undefined ? "-" : escaparInventarioGRUK(producto.diasRestantes)}</td>
                <td>
                  <button onclick="anularInventario('${producto._id}')">
                    Anular
                  </button>
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    `;

    renderizarPaginacionInventarioGRUK(data.paginacion || {});

  } catch (error) {
    console.log(error);
  }
}

function mostrarCarpetaInventario() {
  const carpeta = document.getElementById("carpetaInventario");

  if (!carpeta) return;

  carpeta.style.display =
    carpeta.style.display === "none"
      ? "block"
      : "none";
}

async function anularInventario(id) {
  const motivo = prompt("Escribe el motivo de anulación:");

  if (!motivo) {
    alert("Debes escribir un motivo");
    return;
  }

  const usuario =
    localStorage.getItem("adminUsuario") || "admin";

  const res = await grukFetch(`/api/inventario/anular/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      motivo,
      usuario
    })
  });

  const data = await res.json();

  if (!data.ok) {
    alert(data.error || "No se pudo anular");
    return;
  }

  alert("Producto anulado con trazabilidad");
  cargarInventario();
}

async function inicializarInventarioGRUK() {
  configurarCategoriasInventarioGRUK();
  registrarFiltrosInventarioGRUK();
  await cargarInventario();
}
async function generarPlanInventarioMensualGRUK() {
  const restaurantId =
    restaurantInventarioGRUK();

  const res = await grukFetch(rutaInventarioGRUK(restaurantId));
  const data = await res.json();

  if (!data.ok) {
    alert("No se pudo analizar el inventario.");
    return;
  }

  const productos = data.productos || [];

  const hoy = new Date();

  const mesProximo = new Date(
    hoy.getFullYear(),
    hoy.getMonth() + 1,
    1
  );

  const mesNombre = mesProximo.toLocaleDateString("es-CO", {
    month: "long",
    year: "numeric"
  });

  const eventos = detectarEventosInventarioGRUK(mesProximo);

  const analisis = productos.map(p => {
    const cantidad = Number(p.cantidad || 0);
    const dias = p.diasRestantes == null ? null : Number(p.diasRestantes);

    let recomendacion = "Mantener compra normal";
    let prioridad = "Normal";
    let accion = "Revisar rotación antes de comprar más.";

    if (p.estado === "vencido") {
      prioridad = "Crítico";
      recomendacion = "No comprar más";
      accion = "Retirar o revisar inmediatamente. No debe usarse sin validación.";
    } else if (p.estado === "proximo" || (dias !== null && dias <= 7)) {
      prioridad = "Alta";
      recomendacion = "Usar primero";
      accion = "Priorizar este producto en ventas, combos o producción antes de comprar más.";
    } else if (dias !== null && dias <= 20) {
      prioridad = "Media";
      recomendacion = "Comprar con cuidado";
      accion = "Evitar sobrecompra. Consumir inventario actual antes de reponer.";
    }

    if (restaurantId && eventos.factorDemanda > 1 && p.categoria) {
      const categoria = String(p.categoria).toLowerCase();

      if (
        categoria.includes("bebida") ||
        categoria.includes("carne") ||
        categoria.includes("comida") ||
        categoria.includes("insumo")
      ) {
        recomendacion = "Aumentar compra controlada";
        accion += ` Evento próximo detectado: ${eventos.descripcion}. Aumentar compra entre 10% y 25% si el producto rota bien.`;
      }
    }

    if (cantidad <= 0) {
      prioridad = "Crítico";
      recomendacion = "Reponer";
      accion = "Producto sin existencia. Reponer si es necesario para operación.";
    }

    return {
      nombre: p.nombre,
      categoria: p.categoria,
      cantidad,
      unidad: p.unidad,
      diasRestantes: dias,
      estado: p.estado,
      prioridad,
      recomendacion,
      accion
    };
  });

  const contenedor = document.getElementById("planInventarioMensual");

  if (!contenedor) {
    alert("Falta el contenedor planInventarioMensual en inventario.html");
    return;
  }

  contenedor.innerHTML = `
    <div class="card">
      <h3>Planificador mensual de inventario GRUK</h3>
      <p><strong>Mes analizado:</strong> ${mesNombre}</p>
      <p><strong>Contexto detectado:</strong> ${eventos.descripcion}</p>
      <p><strong>Factor de demanda:</strong> ${eventos.factorDemanda}x</p>

      <table style="width:100%;border-collapse:collapse;margin-top:15px;">
        <thead>
          <tr>
            <th>Producto</th>
            <th>Categoría</th>
            <th>Cantidad</th>
            <th>Vence en</th>
            <th>Prioridad</th>
            <th>Recomendación</th>
            <th>Acción GRUK</th>
          </tr>
        </thead>

        <tbody>
          ${analisis.map(item => `
            <tr>
              <td>${escaparInventarioGRUK(item.nombre)}</td>
              <td>${escaparInventarioGRUK(item.categoria || "-")}</td>
              <td>${item.cantidad} ${escaparInventarioGRUK(item.unidad || "")}</td>
              <td>${item.diasRestantes == null ? "No aplica" : item.diasRestantes + " días"}</td>
              <td>${item.prioridad}</td>
              <td>${item.recomendacion}</td>
              <td>${item.accion}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function detectarEventosInventarioGRUK(fechaMes) {
  const mes = fechaMes.getMonth() + 1;

  let descripcion = "Mes normal sin eventos fuertes detectados.";
  let factorDemanda = 1;

  if (mes === 12) {
    descripcion = "Temporada navideña y fin de año. Puede aumentar demanda de comidas, bebidas y celebraciones.";
    factorDemanda = 1.25;
  }

  if (mes === 1) {
    descripcion = "Enero puede tener demanda irregular por vacaciones y menor flujo en algunos sectores.";
    factorDemanda = 0.9;
  }

  if (mes === 5) {
    descripcion = "Mes con celebraciones familiares como Día de la Madre. Puede subir demanda de comidas especiales y bebidas.";
    factorDemanda = 1.15;
  }

  if (mes === 6 || mes === 7) {
    descripcion = "Temporada de vacaciones y posibles eventos deportivos. Vigilar demanda de comidas rápidas, carnes y bebidas.";
    factorDemanda = 1.12;
  }

  if (mes === 9 || mes === 10) {
    descripcion = "Mes comercial relativamente normal. Mantener compras controladas según rotación.";
    factorDemanda = 1;
  }

  return {
    descripcion,
    factorDemanda
  };
}
async function diagnosticoInventarioGRUK() {
  const restaurantId =
    restaurantInventarioGRUK();

  const res = await grukFetch(`/api/inventario/${restaurantId}`);
  const data = await res.json();

  if (!data.ok) {
    alert("No se pudo cargar el inventario.");
    return;
  }

  const productos = data.productos || [];
  const contenedor = document.getElementById("resultadoDiagnosticoGRUK") || document.getElementById("planInventarioMensual");

  if (!contenedor) {
    alert("Falta el contenedor de diagnóstico.");
    return;
  }

  const totalProductos = productos.length;

  const vencidos = productos.filter(p => p.estado === "vencido");
  const proximos = productos.filter(p => p.estado === "proximo" || (p.diasRestantes != null && Number(p.diasRestantes) <= 7));
  const sinStock = productos.filter(p => Number(p.cantidad || 0) <= 0);

  const valorInventario = productos.reduce((acc, p) => {
    return acc + Number(p.cantidad || 0) * Number(p.costo || 0);
  }, 0);

  const capitalRiesgo = proximos.reduce((acc, p) => {
    return acc + Number(p.cantidad || 0) * Number(p.costo || 0);
  }, 0);

  let salud = 100;

  salud -= vencidos.length * 15;
  salud -= proximos.length * 7;
  salud -= sinStock.length * 10;

  salud = Math.max(0, Math.min(100, salud));

  const comprar = productos
    .filter(p => Number(p.cantidad || 0) <= 5 && p.estado !== "vencido")
    .slice(0, 5);

  const noComprar = productos
    .filter(p => p.estado === "vencido" || p.estado === "proximo" || (p.diasRestantes != null && Number(p.diasRestantes) <= 10))
    .slice(0, 5);

  const usarPrimero = productos
    .filter(p => p.estado === "proximo" || (p.diasRestantes != null && Number(p.diasRestantes) <= 7))
    .slice(0, 5);

  const saludo = obtenerSaludoInventarioGRUK();

  contenedor.innerHTML = `
    <div class="card">
      <h2>Asesor Empresarial GRUK</h2>

<p><strong>${saludo}.</strong></p>

<p>
  He analizado el estado actual de tu inventario y preparé las siguientes
  recomendaciones para ayudarte a reducir pérdidas, optimizar tus compras
  y mejorar la rentabilidad de tu empresa.
</p>

      <h3>Inventario saludable: ${salud}%</h3>

      <p>
        GRUK detectó <strong>${totalProductos}</strong> productos registrados,
        con un valor total aproximado de
        <strong>${formatoCOP(valorInventario)}</strong>.
      </p>

      <p>
        Hay <strong>${proximos.length}</strong> producto(s) próximos a vencer,
        <strong>${vencidos.length}</strong> vencido(s) y
        <strong>${sinStock.length}</strong> sin stock.
      </p>

      <p>
        Capital en riesgo por vencimiento:
        <strong>${formatoCOP(capitalRiesgo)}</strong>.
      </p>

      <h3>Usa primero</h3>
      ${
        usarPrimero.length
          ? `<ul>${usarPrimero.map(p => `<li>${p.nombre} — vence en ${p.diasRestantes} días</li>`).join("")}</ul>`
          : `<p>No hay productos urgentes para usar primero.</p>`
      }

      <h3>Para el próximo mes compra</h3>
      ${
        comprar.length
          ? `<ul>${comprar.map(p => `<li>${p.nombre} — reponer stock (${p.cantidad} ${p.unidad || ""})</li>`).join("")}</ul>`
          : `<p>No hay compras urgentes detectadas.</p>`
      }

      <h3>No compres por ahora</h3>
      ${
        noComprar.length
          ? `<ul>${noComprar.map(p => `<li>${p.nombre} — primero consume o revisa el inventario actual</li>`).join("")}</ul>`
          : `<p>No hay productos bloqueados para compra.</p>`
      }

      <h3>Recomendación GRUK</h3>
      <p>
        Prioriza productos próximos a vencer, evita comprar más de los productos con baja salida
        y revisa las compras del próximo mes con base en stock real y vencimientos.
        El consumo real debe verificarse con los movimientos de inventario y ventas.
      </p>
    </div>
  `;
}

function obtenerSaludoInventarioGRUK() {
  const hora = new Date().getHours();

  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 18) return "Buenas tardes";
  return "Buenas noches";
}

function analizarVencimientosGRUK() {
  generarPlanInventarioMensualGRUK();
}

function analizarSobreProduccionGRUK() {
  diagnosticoInventarioGRUK();
}

function analizarTemporadasGRUK() {
  generarPlanInventarioMensualGRUK();
}

function analizarCapitalInventarioGRUK() {
  diagnosticoInventarioGRUK();
}
window.aplicarFiltrosInventarioGRUK = aplicarFiltrosInventarioGRUK;
window.limpiarFiltrosInventarioGRUK = limpiarFiltrosInventarioGRUK;
window.cambiarPaginaInventarioGRUK = cambiarPaginaInventarioGRUK;
