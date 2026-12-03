let deudasGRUK = [];
function claveDeudasGRUK() {
  if (typeof contextoEmpresaGRUK !== "undefined" && contextoEmpresaGRUK) return "deudasGRUK_empresa_"+contextoEmpresaGRUK.empresaId+"_sede_"+contextoEmpresaGRUK.sedeId;
  return "deudasGRUK_restaurante_"+getRestaurantId();
}
function deudaMultisectorGRUK() { return typeof contextoEmpresaGRUK !== "undefined" && contextoEmpresaGRUK && !contextoEmpresaGRUK.restaurantId; }
function escaparDeudaGRUK(v) { return String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

async function inicializarDeudasGRUK() {
  cargarDeudasGRUK();
  mostrarDeudasGRUK();
  await sincronizarDeudasGRUK();

  const finanzas = deudaMultisectorGRUK() ? {} : await calcularFinanzasGRUK(getRestaurantId());

  const presupuesto =
    Number(finanzas.utilidadNeta || finanzas.utilidadOperacional || finanzas.saldoCaja || 0);

  const input = document.getElementById("deudaPresupuestoGRUK");

  if (input) {
    input.value = deudaMultisectorGRUK() ? "No conciliado" : formatoCOP(presupuesto);
  }
}

async function calcularDeudaGRUK() {
  const nombre = document.getElementById("deudaNombre").value.trim();
  const valor = Number(document.getElementById("deudaValor").value);
  const tasaMensual = Number(document.getElementById("deudaTasa").value) / 100;
  const meses = Number(document.getElementById("deudaMeses").value);
  const pagoMensual = Number(document.getElementById("deudaPago").value);
  const finanzas = deudaMultisectorGRUK() ? {} : await calcularFinanzasGRUK(getRestaurantId());

const utilidadMensual =
  Number(finanzas.utilidadNeta || finanzas.utilidadOperacional || finanzas.saldoCaja || 0);

  if (!nombre || ![valor, tasaMensual, meses, pagoMensual].every(Number.isFinite) || valor <= 0 || !Number.isInteger(meses) || meses <= 0 || tasaMensual < 0 || pagoMensual <= 0) {
    mostrarToast("Completa los datos principales de la deuda", "error");
    return;
  }

  const valorFuturo = valor * Math.pow(1 + tasaMensual, meses);
  const totalPagado = pagoMensual * meses;
  const intereses = totalPagado - valor;
  if (![valorFuturo, totalPagado, intereses].every(Number.isFinite) || totalPagado < valor) {
    mostrarToast("Revisa el plazo y la cuota: el total debe cubrir el capital.", "error");
    return;
  }
  const cargaMensual = utilidadMensual > 0 ? (pagoMensual / utilidadMensual) * 100 : null;

  let riesgo = cargaMensual === null ? "No determinado" : "Saludable";
  let recomendacion = cargaMensual === null ? "No se puede determinar capacidad de pago sin utilidad conciliada." : "La deuda parece manejable para la empresa.";

  if (cargaMensual > 30) {
    riesgo = "Alto";
    recomendacion = "La cuota compromete demasiado la utilidad mensual. GRUK recomienda negociar una cuota menor o ampliar el plazo.";
  } else if (cargaMensual > 20) {
    riesgo = "Moderado";
    recomendacion = "La deuda puede asumirse, pero debe vigilarse el flujo de caja mensual.";
  }

  const deuda = {
    id: Date.now(),
    nombre,
    valor,
    tasaMensual,
    meses,
    pagoMensual,
    utilidadMensual,
    valorFuturo,
    totalPagado,
    intereses,
    cargaMensual,
    riesgo,
    recomendacion,
    fecha: new Date().toISOString()
  };

  deudasGRUK.push(deuda);
  try { guardarDeudasGRUK(); } catch (error) {
    deudasGRUK.pop();
    mostrarToast("No se pudo guardar la simulación.", "error");
    return;
  }
  mostrarResultadoDeudaGRUK(deuda);
  mostrarDeudasGRUK();

  mostrarToast("Deuda analizada correctamente", "success");
}

function mostrarResultadoDeudaGRUK(d) {
  const contenedor = document.getElementById("resultadoDeudaGRUK");

  contenedor.innerHTML = `
    <div class="card">
      <h2>Diagnóstico Financiero GRUK</h2>

      <p><strong>${escaparDeudaGRUK(d.nombre)}</strong></p>

      <table>
        <tr><td>Valor solicitado</td><td>${formatoCOP(d.valor)}</td></tr>
        <tr><td>Tasa mensual</td><td>${(d.tasaMensual * 100).toFixed(2)}%</td></tr>
        <tr><td>Plazo</td><td>${d.meses} meses</td></tr>
        <tr><td>Pago mensual</td><td>${formatoCOP(d.pagoMensual)}</td></tr>
        <tr><td>Total pagado</td><td>${formatoCOP(d.totalPagado)}</td></tr>
        <tr><td>Intereses aproximados</td><td>${formatoCOP(d.intereses)}</td></tr>
        <tr><td>Valor futuro estimado</td><td>${formatoCOP(d.valorFuturo)}</td></tr>
        <tr><td>Carga sobre utilidad</td><td>${d.cargaMensual == null ? "No determinada" : d.cargaMensual.toFixed(2)+"%"}</td></tr>
        <tr><td>Nivel de riesgo</td><td><strong>${escaparDeudaGRUK(d.riesgo)}</strong></td></tr>
      </table>

      <br>

      <p>
        <strong>Recomendación GRUK:</strong><br>
        ${escaparDeudaGRUK(d.recomendacion)}
      </p>
    </div>
  `;
}

function mostrarDeudasGRUK() {
  const contenedor = document.getElementById("listaDeudasGRUK");
  if (!contenedor) return;

  if (deudasGRUK.length === 0) {
    contenedor.innerHTML = "<p>No hay simulaciones registradas.</p>";
    return;
  }

  contenedor.innerHTML = deudasGRUK.map(d => `
    <div class="card">
      <h3>${escaparDeudaGRUK(d.nombre)}</h3>
      <p><strong>Valor:</strong> ${formatoCOP(d.valor)}</p>
      <p><strong>Pago mensual:</strong> ${formatoCOP(d.pagoMensual)}</p>
      <p><strong>Total pagado:</strong> ${formatoCOP(d.totalPagado)}</p>
      <p><strong>Riesgo:</strong> ${escaparDeudaGRUK(d.riesgo)}</p>

      <button onclick="eliminarDeudaGRUK(${Number.isSafeInteger(d.id) ? d.id : -1})">
        Eliminar
      </button>
    </div>
  `).join("");
}

function eliminarDeudaGRUK(id) {
  const anteriores = deudasGRUK;
  deudasGRUK = deudasGRUK.filter(d => d.id !== id);
  try { guardarDeudasGRUK(); } catch (error) {
    deudasGRUK = anteriores;
    mostrarToast("No se pudo eliminar la simulación.", "error");
    return;
  }
  mostrarDeudasGRUK();
  mostrarToast("Simulación eliminada", "info");
}

function guardarDeudasGRUK() {
  localStorage.setItem(claveDeudasGRUK(), JSON.stringify(deudasGRUK));
  void sincronizarDeudasGRUK();
}

function cargarDeudasGRUK() {
  const datos = JSON.parse(localStorage.getItem(claveDeudasGRUK()) || "[]");
  if (!Array.isArray(datos)) throw new Error("Registro de deudas inválido");
  deudasGRUK = datos;
}
let sincronizandoDeudasGRUK = false;
async function sincronizarDeudasGRUK() {
  if (sincronizandoDeudasGRUK || !navigator.onLine || typeof contextoEmpresaGRUK === "undefined" || !contextoEmpresaGRUK?.sedeId) return;
  const clave = claveDeudasGRUK();
  const url = "/api/finanzas/planificacion/" + encodeURIComponent(contextoEmpresaGRUK.sedeId) + "/deudas";
  const marca = clave + "_sync";
  sincronizandoDeudasGRUK = true;
  try {
    const local = localStorage.getItem(clave);
    const meta = JSON.parse(localStorage.getItem(marca) || "null");
    const res = await grukFetch(url,{cache:"no-store"});
    if (!res.ok) throw new Error("Consulta no disponible");
    const remoto = await res.json();
    if (clave !== claveDeudasGRUK() || local !== localStorage.getItem(clave)) return;
    const actual = local || "[]";
    const servidor = JSON.stringify(remoto.datos || []);
    if (actual === servidor) {
      localStorage.setItem(marca,JSON.stringify({revision:remoto.revision,base:actual}));
      return;
    }
    if (local === null || (meta && actual === meta.base)) {
      localStorage.setItem(clave,servidor);
      localStorage.setItem(marca,JSON.stringify({revision:remoto.revision,base:servidor}));
      cargarDeudasGRUK(); mostrarDeudasGRUK(); return;
    }
    if (!(remoto.revision === 0 || (meta && meta.revision === remoto.revision))) {
      mostrarToast("Conflicto de deudas: se conservaron los datos locales.", "error"); return;
    }
    const put = await grukFetch(url,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:remoto.revision,datos:JSON.parse(actual)})});
    if (!put.ok) throw new Error("Sincronización no confirmada");
    const confirmacion = await put.json();
    localStorage.setItem(marca,JSON.stringify({revision:confirmacion.revision,base:actual}));
  } catch(error) { console.warn("Deudas pendientes de sincronización",error); }
  finally { sincronizandoDeudasGRUK = false; }
}
window.addEventListener("online", sincronizarDeudasGRUK);
