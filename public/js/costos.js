
/*
 * GRUK V2000-P0-01T.
 * Codificacion contextual para interfaz historica.
 */

function escaparHTMLCostosGRUK(value) {

  return String(value ?? "").replace(

    /[&<>"']/g,

    character => ({

      "&": "&amp;",

      "<": "&lt;",

      ">": "&gt;",

      '"': "&quot;",

      "'": "&#39;"

    })[character]

  );
}

function atributoCostoCalculadoGRUK(
  concepto,
  tipo,
  valor,
  departamento,
  metodo
) {

  const payload = JSON.stringify({

    concepto,

    tipo,

    valor,

    departamento,

    metodo

  });

  return escaparHTMLCostosGRUK(
    payload
  );
}

function interpretarCostoCalculadoGRUK(value) {

  if (
    typeof value !== "string" ||
    value.length > 4096
  ) {
    throw Error("COSTO_CALCULADO_INVALIDO");
  }

  const payload = JSON.parse(value);

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    throw Error("COSTO_CALCULADO_INVALIDO");
  }

  const keys = [

    "concepto",
    "tipo",
    "valor",
    "departamento",
    "metodo"

  ];

  if (

    Object.keys(payload).length !==
      keys.length ||

    !keys.every(
      key => Object.hasOwn(payload, key)
    )

  ) {
    throw Error("COSTO_CALCULADO_INVALIDO");
  }

  for (const key of [
    "concepto",
    "tipo",
    "departamento",
    "metodo"
  ]) {

    if (

      typeof payload[key] !== "string" ||

      payload[key].length > 1000

    ) {
      throw Error("COSTO_CALCULADO_INVALIDO");
    }
  }

  if (

    typeof payload.valor !== "number" ||

    !Number.isFinite(payload.valor) ||

    payload.valor < 0 ||

    payload.valor > Number.MAX_SAFE_INTEGER

  ) {
    throw Error("COSTO_CALCULADO_INVALIDO");
  }

  return payload;
}

if (

  typeof document !== "undefined" &&

  document !== null &&

  typeof document.addEventListener === "function"

) {

  document.addEventListener("click", event => {

    const button = event.target?.closest?.(
      "[data-gruk-costo-calculado]"
    );

    if (!button) {
      return;
    }

    try {

      const payload =
        interpretarCostoCalculadoGRUK(

          button.getAttribute(
            "data-gruk-costo-calculado"
          )
        );

      registrarCostoCalculadoGRUK(

        payload.concepto,

        payload.tipo,

        payload.valor,

        payload.departamento,

        payload.metodo

      );

    } catch {

      if (
        typeof mostrarToast === "function"
      ) {

        mostrarToast(

          "No fue posible registrar el costo calculado",

          "error"

        );
      }
    }
  });
}


let centrosCostoGRUK = [];
let costosGRUK = [];

// Keep legacy restaurant records intact; use isolated company/branch storage for other businesses.
function getRestaurantIdCostosGRUK() {
  const ctx = typeof contextoEmpresaGRUK !== "undefined" ? contextoEmpresaGRUK : null;
  if (ctx) {
    if (!ctx.empresaId || !ctx.sedeId) throw new Error("Costos requiere una sede autenticada");
    return ctx.tipoNegocio === "restaurante" && ctx.restaurantId
      ? ctx.restaurantId
      : "empresa_" + ctx.empresaId + "_sede_" + ctx.sedeId;
  }
  return getRestaurantId();
}
function identidadCostoGRUK() {
  const ctx = typeof contextoEmpresaGRUK !== "undefined" ? contextoEmpresaGRUK : null;
  return ctx ? {empresaId:ctx.empresaId,sedeId:ctx.sedeId,...(ctx.tipoNegocio==="restaurante"&&ctx.restaurantId?{restaurantId:ctx.restaurantId}:{})} : {restaurantId:getRestaurantIdCostosGRUK()};
}
function centrosInicialesCostosGRUK() {
  const ctx = typeof contextoEmpresaGRUK !== "undefined" ? contextoEmpresaGRUK : null;
  return ctx && ctx.tipoNegocio !== "restaurante" ? [
    {codigo:"10",nombre:"Operaciones"}, {codigo:"20",nombre:"Comercial"},
    {codigo:"30",nombre:"Comunicaciones"}, {codigo:"50",nombre:"Administración"},
    {codigo:"60",nombre:"Mantenimiento"}
  ] : [
    {codigo:"10",nombre:"Alimentos y bebidas"}, {codigo:"20",nombre:"Lavandería"},
    {codigo:"30",nombre:"Comunicaciones"}, {codigo:"50",nombre:"Administración"},
    {codigo:"60",nombre:"Mantenimiento"}
  ];
}

function formatoCOPCostos(valor) {
  return "$" + Math.round(Number(valor || 0)).toLocaleString("es-CO");
}

async function inicializarCostosGRUK() {
  const moduloCostos =
    typeof document.querySelector === "function"
      ? document.querySelector(".gruk-costos-module")
      : null;

  if (moduloCostos && !moduloCostos.dataset.cargaInicial) {
    moduloCostos.dataset.cargaInicial = "true";

    queueMicrotask(() => {
      if (!moduloCostos.isConnected) return;

      const contexto =
        typeof contextoEmpresaGRUK !== "undefined"
          ? contextoEmpresaGRUK
          : null;

      if (
        !contexto?.empresaId ||
        !contexto?.sedeId ||
        !["DUEÑO", "ADMIN_SEDE"].includes(contexto.rol)
      ) return;

      moduloCostos
        .querySelector('[data-gruk-costos-action="refresh"]')
        ?.click();

      moduloCostos
        .querySelector('[data-gruk-cost-admin="load"]')
        ?.click();
    });
  }

  cargarCentrosCostoGRUK();
  cargarCostosGRUK();
  pintarSelectsCostosGRUK();
  pintarCentrosCostoGRUK();
  pintarCostosGRUK();
}

function cargarCentrosCostoGRUK() {
  const restaurantId = getRestaurantIdCostosGRUK();

  centrosCostoGRUK =
    JSON.parse(sessionStorage.getItem(`centrosCosto_GRUK_${restaurantId}`)) || centrosInicialesCostosGRUK();
}

function guardarCentrosCostoGRUK() {
  const restaurantId = getRestaurantIdCostosGRUK();

  sessionStorage.setItem(
    `centrosCosto_GRUK_${restaurantId}`,
    JSON.stringify(centrosCostoGRUK)
  );
}

function cargarCostosGRUK() {
  const restaurantId = getRestaurantIdCostosGRUK();

  costosGRUK =
    JSON.parse(sessionStorage.getItem(`costos_GRUK_${restaurantId}`)) || [];
}

function guardarCostosLocalGRUK() {
  const restaurantId = getRestaurantIdCostosGRUK();

  sessionStorage.setItem(
    `costos_GRUK_${restaurantId}`,
    JSON.stringify(costosGRUK)
  );
}

function pintarSelectsCostosGRUK() {
  const selects = [
    "costoDepartamentoAplicado",
    "lavanderiaDepartamento",
    "activoDepartamento",
    "alimentacionDepartamento"
  ];

  selects.forEach(id => {
    const select = document.getElementById(id);
    if (!select) return;

    select.innerHTML = `
      <option value="">Selecciona departamento</option>
      ${centrosCostoGRUK.map(c => `
        <option value="${escaparHTMLCostosGRUK(c.codigo)}">
          ${escaparHTMLCostosGRUK(c.codigo)} · ${escaparHTMLCostosGRUK(c.nombre)}
        </option>
      `).join("")}
    `;
  });
}

function agregarCentroCostoGRUK() {
  const nombre = document.getElementById("costoDepartamento")?.value.trim();
  const codigo = document.getElementById("costoCodigoDepartamento")?.value.trim();

  if (!nombre || !codigo) {
    alert("Completa departamento y código.");
    return;
  }

  const existe = centrosCostoGRUK.some(c => String(c.codigo) === String(codigo));

  if (existe) {
    alert("Ya existe un centro de costo con ese código.");
    return;
  }

  centrosCostoGRUK.push({ codigo, nombre });

  guardarCentrosCostoGRUK();
  pintarCentrosCostoGRUK();
  pintarSelectsCostosGRUK();

  document.getElementById("costoDepartamento").value = "";
  document.getElementById("costoCodigoDepartamento").value = "";

  mostrarToast("Centro de costo agregado.", "success");
}

function pintarCentrosCostoGRUK() {
  const contenedor = document.getElementById("listaCentrosCostoGRUK");
  if (!contenedor) return;

  contenedor.innerHTML = `
    <br>
    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr>
          <th>Código</th>
          <th>Departamento</th>
          <th>Acción</th>
        </tr>
      </thead>
      <tbody>
        ${centrosCostoGRUK.map((c, index) => `
          <tr>
            <td>${escaparHTMLCostosGRUK(c.codigo)}</td>
            <td>${escaparHTMLCostosGRUK(c.nombre)}</td>
            <td>
              <button onclick="eliminarCentroCostoGRUK(${index})">
                Eliminar
              </button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function eliminarCentroCostoGRUK(index) {
  centrosCostoGRUK.splice(index, 1);
  guardarCentrosCostoGRUK();
  pintarCentrosCostoGRUK();
  pintarSelectsCostosGRUK();
}

function obtenerNombreCentroCostoGRUK(codigo) {
  const centro = centrosCostoGRUK.find(c => String(c.codigo) === String(codigo));
  return centro ? centro.nombre : "Sin departamento";
}

function guardarCostoGRUK() {
  const concepto = document.getElementById("costoConcepto")?.value.trim();
  const tipo = document.getElementById("costoTipo")?.value;
  const valor = Number(document.getElementById("costoValor")?.value || 0);
  const departamento = document.getElementById("costoDepartamentoAplicado")?.value;
  const metodo = document.getElementById("costoMetodoDistribucion")?.value;
  const observacion = document.getElementById("costoObservacion")?.value.trim();

  if (!concepto || !tipo || valor <= 0 || !departamento) {
    alert("Completa concepto, tipo, valor y departamento.");
    return;
  }

  const costo = {
    id: Date.now(),
    ...identidadCostoGRUK(),
    concepto,
    tipo,
    valor,
    departamento,
    departamentoNombre: obtenerNombreCentroCostoGRUK(departamento),
    metodo,
    observacion,
    fecha: new Date().toISOString()
  };

  costosGRUK.push(costo);
  guardarCostosLocalGRUK();

  limpiarFormularioCostoGRUK();
  pintarCostosGRUK();

  mostrarToast("Costo guardado en el registro local.", "success");
}

function limpiarFormularioCostoGRUK() {
  [
    "costoConcepto",
    "costoValor",
    "costoObservacion"
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

function pintarCostosGRUK() {
  const contenedor = document.getElementById("listaCostosGRUK");
  const resumen = document.getElementById("resumenCostosGRUK");

  if (!contenedor && !resumen) return;

  const total = costosGRUK.reduce((acc, c) => acc + Number(c.valor || 0), 0);

  const porDepartamento = centrosCostoGRUK.map(dep => {
    const totalDep = costosGRUK
      .filter(c => String(c.departamento) === String(dep.codigo))
      .reduce((acc, c) => acc + Number(c.valor || 0), 0);

    return {
      ...dep,
      total: totalDep
    };
  }).filter(d => d.total > 0);

  if (resumen) {
    resumen.innerHTML = `
      <div class="card">
        <h3>Resumen de costos</h3>
        <p><strong>Total registrado:</strong> ${formatoCOPCostos(total)}</p>
        <p><strong>Centros afectados:</strong> ${porDepartamento.length}</p>
        <p><strong>Registros:</strong> ${costosGRUK.length}</p>
      </div>
    `;
  }

  if (contenedor) {
    if (!costosGRUK.length) {
      contenedor.innerHTML = "<p>No hay costos registrados.</p>";
      return;
    }

    contenedor.innerHTML = `
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th>Concepto</th>
            <th>Tipo</th>
            <th>Valor</th>
            <th>Departamento</th>
            <th>Método</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody>
          ${costosGRUK.map(c => `
            <tr>
              <td>${escaparHTMLCostosGRUK(c.concepto)}</td>
              <td>${escaparHTMLCostosGRUK(traducirTipoCostoGRUK(c.tipo))}</td>
              <td>${formatoCOPCostos(c.valor)}</td>
              <td>${escaparHTMLCostosGRUK(c.departamentoNombre)}</td>
              <td>${escaparHTMLCostosGRUK(traducirMetodoCostoGRUK(c.metodo))}</td>
              <td>${new Date(c.fecha).toLocaleDateString("es-CO")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }
}

function traducirTipoCostoGRUK(tipo) {
  const tipos = {
    materia_prima: "Materia prima",
    mano_obra: "Mano de obra",
    servicio_publico: "Servicio público",
    lavanderia: "Lavandería",
    depreciacion: "Depreciación",
    gasto_anticipado: "Gasto anticipado",
    cargo_diferido: "Cargo diferido",
    alimentacion_empleados: "Alimentación empleados",
    mantenimiento: "Mantenimiento",
    otro: "Otro"
  };

  return tipos[tipo] || tipo;
}

function traducirMetodoCostoGRUK(metodo) {
  const metodos = {
    directo: "Directo",
    porcentaje: "Porcentaje manual",
    empleados: "Número de empleados",
    area: "Área ocupada",
    consumo: "Consumo real",
    prendas: "Prendas procesadas"
  };

  return metodos[metodo] || metodo;
}

function analizarServicioPublicoGRUK() {
  const tipo = document.getElementById("servicioPublicoTipo")?.value;
  const valor = Number(document.getElementById("servicioPublicoValor")?.value || 0);
  const consumo = Number(document.getElementById("servicioPublicoConsumo")?.value || 0);
  const unidad = document.getElementById("servicioPublicoUnidad")?.value.trim();

  if (!valor || !consumo || !unidad) {
    alert("Completa valor, consumo y unidad.");
    return;
  }

  const costoUnidad = valor / consumo;

  const contenedor = document.getElementById("resultadoServiciosGRUK");

  contenedor.innerHTML = `
    <div class="card">
      <h3>Análisis de servicio público</h3>
      <p><strong>Servicio:</strong> ${tipo}</p>
      <p><strong>Valor factura:</strong> ${formatoCOPCostos(valor)}</p>
      <p><strong>Consumo:</strong> ${consumo} ${escaparHTMLCostosGRUK(unidad)}</p>
      <p><strong>Costo por unidad:</strong> ${formatoCOPCostos(costoUnidad)} por ${escaparHTMLCostosGRUK(unidad)}</p>

      <p>
        GRUK recomienda distribuir este costo por consumo real cuando sea posible.
        Si no hay medidores por departamento, puede usarse área ocupada,
        número de equipos o criterio técnico definido por administración.
      </p>
    </div>
  `;
}

function calcularLavanderiaGRUK() {
  const totalCargos = Number(document.getElementById("lavanderiaTotalCargos")?.value || 0);
  const totalPrendas = Number(document.getElementById("lavanderiaTotalPrendas")?.value || 0);
  const departamento = document.getElementById("lavanderiaDepartamento")?.value;
  const prendasDepto = Number(document.getElementById("lavanderiaPrendasDepartamento")?.value || 0);

  if (!totalCargos || !totalPrendas || !departamento || !prendasDepto) {
    alert("Completa los datos de lavandería.");
    return;
  }

  const costoPrenda = totalCargos / totalPrendas;
  const costoDepartamento = costoPrenda * prendasDepto;

  const contenedor = document.getElementById("resultadoLavanderiaGRUK");

  contenedor.innerHTML = `
    <div class="card">
      <h3>Aplicación de gastos de lavandería</h3>

      <p><strong>Total cargos lavandería:</strong> ${formatoCOPCostos(totalCargos)}</p>
      <p><strong>Total prendas procesadas:</strong> ${totalPrendas}</p>
      <p><strong>Costo por prenda:</strong> ${formatoCOPCostos(costoPrenda)}</p>

      <hr>

      <p><strong>Departamento:</strong> ${escaparHTMLCostosGRUK(obtenerNombreCentroCostoGRUK(departamento))}</p>
      <p><strong>Prendas del departamento:</strong> ${prendasDepto}</p>
      <p><strong>Costo aplicado:</strong> ${formatoCOPCostos(costoDepartamento)}</p>

      <button data-gruk-costo-calculado="${atributoCostoCalculadoGRUK(`Lavandería`, "lavanderia", costoDepartamento, `${departamento}`, "prendas")}">
        Registrar como costo
      </button>
    </div>
  `;
}

function calcularDepreciacionGRUK() {
  const activo = document.getElementById("activoNombre")?.value.trim();
  const departamento = document.getElementById("activoDepartamento")?.value;
  const costo = Number(document.getElementById("activoCosto")?.value || 0);
  const vidaUtil = Number(document.getElementById("activoVidaUtil")?.value || 0);
  const adiciones = Number(document.getElementById("activoAdiciones")?.value || 0);

  if (!activo || !departamento || !costo || !vidaUtil) {
    alert("Completa activo, departamento, costo y vida útil.");
    return;
  }

  const baseDepreciable = costo + adiciones;
  const depreciacionMensual = baseDepreciable / vidaUtil;
  const depreciacionDiaria = depreciacionMensual / 30;

  const contenedor = document.getElementById("resultadoDepreciacionGRUK");

  contenedor.innerHTML = `
    <div class="card">
      <h3>Depreciación del activo</h3>

      <p><strong>Activo:</strong> ${escaparHTMLCostosGRUK(activo)}</p>
      <p><strong>Departamento:</strong> ${escaparHTMLCostosGRUK(obtenerNombreCentroCostoGRUK(departamento))}</p>
      <p><strong>Base depreciable:</strong> ${formatoCOPCostos(baseDepreciable)}</p>
      <p><strong>Vida útil:</strong> ${vidaUtil} meses</p>

      <hr>

      <p><strong>Depreciación mensual:</strong> ${formatoCOPCostos(depreciacionMensual)}</p>
      <p><strong>Depreciación diaria:</strong> ${formatoCOPCostos(depreciacionDiaria)}</p>

      <button data-gruk-costo-calculado="${atributoCostoCalculadoGRUK(`Depreciación ${activo}`, "depreciacion", depreciacionMensual, `${departamento}`, "directo")}">
        Registrar depreciación mensual
      </button>
    </div>
  `;
}

function calcularAlimentacionEmpleadosGRUK() {
  const valor = Number(document.getElementById("alimentacionValor")?.value || 0);
  const empleados = Number(document.getElementById("alimentacionEmpleados")?.value || 0);
  const dias = Number(document.getElementById("alimentacionDias")?.value || 0);
  const departamento = document.getElementById("alimentacionDepartamento")?.value;

  if (!valor || !empleados || !dias || !departamento) {
    alert("Completa alimentación, empleados, días y departamento.");
    return;
  }

  const costoEmpleadoDia = valor / (empleados * dias);

  const contenedor = document.getElementById("resultadoAlimentacionGRUK");

  contenedor.innerHTML = `
    <div class="card">
      <h3>Alimentación de empleados</h3>

      <p><strong>Valor total:</strong> ${formatoCOPCostos(valor)}</p>
      <p><strong>Empleados:</strong> ${empleados}</p>
      <p><strong>Días:</strong> ${dias}</p>
      <p><strong>Costo por empleado/día:</strong> ${formatoCOPCostos(costoEmpleadoDia)}</p>
      <p><strong>Departamento:</strong> ${escaparHTMLCostosGRUK(obtenerNombreCentroCostoGRUK(departamento))}</p>

      <button data-gruk-costo-calculado="${atributoCostoCalculadoGRUK(`Alimentación empleados`, "alimentacion_empleados", valor, `${departamento}`, "empleados")}">
        Registrar alimentación
      </button>
    </div>
  `;
}

function registrarCostoCalculadoGRUK(concepto, tipo, valor, departamento, metodo) {
  costosGRUK.push({
    id: Date.now(),
    ...identidadCostoGRUK(),
    concepto,
    tipo,
    valor: Number(valor || 0),
    departamento,
    departamentoNombre: obtenerNombreCentroCostoGRUK(departamento),
    metodo,
    observacion: "Costo calculado automáticamente por GRUK.",
    fecha: new Date().toISOString()
  });

  guardarCostosLocalGRUK();
  pintarCostosGRUK();

  mostrarToast("Cálculo guardado en el registro local.", "success");
}

function diagnosticoCostosGRUK() {
  const contenedor = document.getElementById("resultadoDiagnosticoCostosGRUK");

  if (!contenedor) return;

  const total = costosGRUK.reduce((acc, c) => acc + Number(c.valor || 0), 0);

  const porDepartamento = centrosCostoGRUK.map(dep => {
    const totalDep = costosGRUK
      .filter(c => String(c.departamento) === String(dep.codigo))
      .reduce((acc, c) => acc + Number(c.valor || 0), 0);

    return {
      ...dep,
      total: totalDep,
      porcentaje: total > 0 ? (totalDep / total) * 100 : 0
    };
  }).filter(d => d.total > 0)
    .sort((a, b) => b.total - a.total);

  const mayor = porDepartamento[0];

  let mensaje = "El comportamiento de costos es estable.";

  if (mayor && mayor.porcentaje >= 50) {
    mensaje = `El centro de costo ${escaparHTMLCostosGRUK(mayor.nombre)} concentra más del 50% de los costos registrados. GRUK recomienda revisar si esta concentración corresponde a consumo real o si existen costos mal distribuidos.`;
  }

  if (!costosGRUK.length) {
    mensaje = "Aún no hay suficientes costos registrados para emitir un diagnóstico completo.";
  }

  contenedor.innerHTML = `
    <div class="card">
      <h2>Asesor Empresarial de Costos GRUK</h2>

      <p><strong>${obtenerSaludoCostosGRUK()}.</strong></p>

      <p>
        He analizado los costos registrados por departamento, tipo de gasto
        y método de distribución para identificar riesgos, concentraciones
        y oportunidades de mejora.
      </p>

      <h3>Resumen</h3>

      <p><strong>Total de costos registrados:</strong> ${formatoCOPCostos(total)}</p>
      <p><strong>Registros analizados:</strong> ${costosGRUK.length}</p>

      ${
        mayor
          ? `<p><strong>Mayor centro de costo:</strong> ${escaparHTMLCostosGRUK(mayor.nombre)} con ${formatoCOPCostos(mayor.total)} (${mayor.porcentaje.toFixed(2)}%)</p>`
          : ""
      }

      <h3>Recomendación GRUK</h3>
      <p>${escaparHTMLCostosGRUK(mensaje)}</p>

      <h3>Distribución por departamento</h3>

      ${
        porDepartamento.length
          ? `<ul>${porDepartamento.map(d => `
              <li>${escaparHTMLCostosGRUK(d.nombre)}: ${formatoCOPCostos(d.total)} — ${d.porcentaje.toFixed(2)}%</li>
            `).join("")}</ul>`
          : `<p>No hay distribución disponible.</p>`
      }
    </div>
  `;
}

function obtenerSaludoCostosGRUK() {
  const hora = new Date().getHours();

  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 18) return "Buenas tardes";
  return "Buenas noches";
}




// GRUK V2000-P0-01W-R4
/*
 * GRUK V2000-P0-01U.
 */

(function () {

  "use strict";

  const operations = Object.freeze({

    createCenter: {
      method: "POST",
      path: "/centros"
    },

    updateCenter: {
      method: "PATCH",
      path: "/centros"
    },

    archiveCenter: {
      method: "POST",
      path: "/centros/archivo"
    },

    createDistribution: {
      method: "POST",
      path: "/distribuciones"
    },

    redistribute: {
      method: "PATCH",
      path: "/distribuciones"
    },

    reverse: {
      method: "POST",
      path: "/distribuciones/reversion"
    }

  });

  const types = [

    "materia_prima",
    "mano_obra",
    "servicio_publico",
    "lavanderia",
    "depreciacion",
    "gasto_anticipado",
    "cargo_diferido",
    "alimentacion_empleados",
    "mantenimiento",
    "otro"

  ];

  const methods = [

    "directo",
    "porcentaje",
    "empleados",
    "area",
    "consumo",
    "prendas"

  ];

  const labels = {

    createCenter: "Crear centro de costos",

    updateCenter: "Editar centro de costos",

    archiveCenter: "Archivar centro de costos",

    createDistribution: "Asignar gasto a un centro",

    redistribute: "Modificar distribución de costos",

    reverse: "Revertir distribución",

    history: "Consultar historial"

  };

  const states = new WeakMap();

  let formGeneration = 0;

  function id(value) {

    if (
      typeof value !== "string" ||
      !/^[a-f0-9]{24}$/i.test(value)
    ) {

      throw Error("Identificador inválido");

    }

    return value;
  }

  function revision(value) {

    if (
      !Number.isSafeInteger(value) ||
      value < 0
    ) {

      throw Error("Revisión inválida");

    }

    return value;
  }

  function money(value) {

    if (
      typeof value !== "string" ||
      !/^(0|[1-9][0-9]{0,13})(\.[0-9]{1,2})?$/
        .test(value)
    ) {

      throw Error(
        "Escribe el importe sin separadores de miles y con máximo dos decimales"
      );

    }

    const [whole, fraction = ""] =
      value.split(".");

    const cents =
      BigInt(whole) * 100n +
      BigInt(fraction.padEnd(2, "0"));

    if (
      cents <= 0n ||
      cents > BigInt(Number.MAX_SAFE_INTEGER)
    ) {

      throw Error("Importe fuera de rango");

    }

    return whole + "." +
      fraction.padEnd(2, "0");
  }

  function text(value, min, max) {

    if (typeof value !== "string") {

      throw Error("Texto inválido");

    }

    const normalized = value.trim();

    if (

      normalized.length < min ||

      normalized.length > max ||

      /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u
        .test(normalized)

    ) {

      throw Error("Texto fuera de los límites permitidos");

    }

    return normalized;
  }

  function code(value) {

    const normalized =
      text(value, 1, 32).toUpperCase();

    if (!/^[A-Z0-9_-]+$/.test(normalized)) {

      throw Error("Código de centro inválido");

    }

    return normalized;
  }

  function choice(value, allowed) {

    if (!allowed.includes(value)) {

      throw Error("Opción inválida");

    }

    return value;
  }

  function operationId(value) {

    if (

      typeof value !== "string" ||

      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
        .test(value)

    ) {

      throw Error("Operación no identificada");

    }

    return value;
  }

  function makeOperation(action, input, uuid) {

    if (!Object.hasOwn(operations, action)) {

      throw Error("Operación desconocida");

    }

    const payload = {
      operationId: operationId(uuid)
    };

    switch (action) {

      case "createCenter":

        payload.codigo = code(input.codigo);

        payload.nombre =
          text(input.nombre, 1, 120);

        break;

      case "updateCenter":

        payload.centroId =
          id(input.centroId);

        payload.revisionEsperada =
          revision(input.revisionEsperada);

        payload.nombre =
          text(input.nombre, 1, 120);

        break;

      case "archiveCenter":

        payload.centroId =
          id(input.centroId);

        payload.revisionEsperada =
          revision(input.revisionEsperada);

        payload.motivo =
          text(input.motivo, 5, 1000);

        break;

      case "createDistribution":

        payload.gastoId =
          id(input.gastoId);

        payload.concepto =
          text(input.concepto, 1, 200);

        payload.tipo =
          choice(input.tipo, types);

        payload.valor =
          money(input.valor);

        payload.departamento =
          code(input.departamento);

        payload.metodo =
          choice(input.metodo, methods);

        payload.observacion =
          text(input.observacion ?? "", 0, 1000);

        if (
          !/^\d{4}-(0[1-9]|1[0-2])$/
            .test(input.periodo ?? "")
        ) {

          throw Error("Periodo inválido");

        }

        payload.periodo = input.periodo;

        break;

      case "redistribute":

        payload.distribucionId =
          id(input.distribucionId);

        payload.revisionEsperada =
          revision(input.revisionEsperada);

        payload.motivo =
          text(input.motivo, 5, 1000);

        if (

          !Array.isArray(input.lineas) ||

          input.lineas.length < 1 ||

          input.lineas.length > 100

        ) {

          throw Error("Asignaciones inválidas");

        }

        payload.lineas = input.lineas.map(

          line => ({

            codigo: code(line.codigo),

            valor: money(line.valor),

            observacion:
              text(line.observacion ?? "", 0, 1000)

          })

        );

        if (

          new Set(
            payload.lineas.map(line => line.codigo)
          ).size !== payload.lineas.length

        ) {

          throw Error("Centro duplicado");

        }

        break;

      case "reverse":

        payload.distribucionId =
          id(input.distribucionId);

        payload.revisionEsperada =
          revision(input.revisionEsperada);

        payload.motivo =
          text(input.motivo, 5, 1000);

        break;
    }

    return Object.freeze({

      method: operations[action].method,

      path: operations[action].path,

      body: JSON.stringify(payload),

      operationId: payload.operationId

    });
  }

  function capture() {

    const context =
      typeof contextoEmpresaGRUK !== "undefined"
        ? contextoEmpresaGRUK
        : null;

    const token =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("grukAuthToken")
        : null;

    if (

      !context ||

      !token ||

      !["DUEÑO", "ADMIN_SEDE"]
        .includes(context.rol)

    ) {

      throw Error("Sesión no autorizada");

    }

    return Object.freeze({

      context,

      token,

      empresaId: id(context.empresaId),

      sedeId: id(context.sedeId),

      rol: context.rol

    });
  }

  function current(session) {

    try {

      const now = capture();

      return (

        now.token === session.token &&

        now.context === session.context &&

        now.empresaId === session.empresaId &&

        now.sedeId === session.sedeId &&

        now.rol === session.rol

      );

    } catch {

      return false;

    }
  }

  async function verify(session) {

    if (!current(session)) {

      throw Error("La sesión cambió");

    }

    const remote =
      await cargarContextoEmpresaGRUK();

    if (

      !current(session) ||

      !remote ||

      remote.empresaId !== session.empresaId ||

      remote.sedeId !== session.sedeId ||

      remote.rol !== session.rol

    ) {

      throw Error("Contexto empresarial no acreditado");

    }
  }

  async function send(session, path, options = {}) {

    if (!current(session)) {

      throw Error("La sesión cambió");

    }

    const response = await grukFetch(

      "/api/costos" + path,

      {

        ...options,

        cache: "no-store",



        redirect: "error",

        headers: {

          "Content-Type": "application/json",

          "Cache-Control": "no-cache",

          Authorization:
            "Bearer " + session.token

        }

      }
    );

    if (!current(session)) {

      throw Error("La sesión cambió");

    }

    const body = await response.json();

    if (!current(session)) {

      throw Error("La sesión cambió");

    }

    if (!response.ok || body.ok !== true) {

      const error = Error(

        typeof body.codigo === "string" &&

        /^COSTOS_[A-Z0-9_]+$/
          .test(body.codigo)

          ? body.codigo

          : "Operación no confirmada"

      );

      error.status = response.status;

      throw error;

    }

    return body;
  }

  function confirmed(body, operation) {

    return Boolean(

      body &&

      body.ok === true &&

      body.confirmado === true &&

      body.operationId === operation.operationId &&

      typeof body.resourceId === "string" &&

      /^[a-f0-9]{24}$/i.test(body.resourceId) &&

      Number.isSafeInteger(body.revision) &&

      body.revision >= 0

    );
  }

  async function readPages(session, path) {

    const records = [];

    const seen = new Set();

    let cursor = null;

    for (let page = 0; page < 20; page++) {

      const separator =
        path.includes("?") ? "&" : "?";

      const body = await send(

        session,

        path + separator + "limite=50" +

        (cursor
          ? "&cursor=" + encodeURIComponent(cursor)
          : "")

      );

      if (!Array.isArray(body.datos)) {

        throw Error("Consulta inválida");

      }

      for (const row of body.datos) {

        const key = id(row.id);

        if (seen.has(key)) {

          throw Error("Paginación inconsistente");

        }

        seen.add(key);

        records.push(row);
      }

      // GRUK V2000-P0-01W-R6

      const nested = body.paginacion;

      let nextCursor;

      if (nested !== undefined) {

        if (

          !nested ||

          typeof nested !== "object" ||

          typeof nested.hayMas !== "boolean" ||

          !Object.hasOwn(
            nested, "siguienteCursor"
          )

        ) {

          throw Error(
            "Contrato de paginación inválido"
          );
        }

        nextCursor = nested.siguienteCursor;

        if (

          nested.hayMas !==
            (nextCursor !== null)

        ) {

          throw Error(
            "Paginación empresarial inconsistente"
          );
        }

        if (

          Object.hasOwn(
            body, "siguienteCursor"
          ) &&

          body.siguienteCursor !== nextCursor

        ) {

          throw Error(
            "Cursores contradictorios"
          );
        }

      } else {

        if (!Object.hasOwn(
          body, "siguienteCursor"
        )) {

          throw Error(
            "Respuesta sin contrato de paginación"
          );
        }

        nextCursor = body.siguienteCursor;

      }

      if (nextCursor === null) {

        return records;

      }

      const next = id(nextCursor);

      if (

        next === cursor ||

        (cursor !== null && next <= cursor) ||

        body.datos.length === 0 ||

        body.datos.at(-1).id !== next

      ) {

        throw Error(
          "Cursor empresarial inválido o repetido"
        );
      }

      cursor = next;
    }

    throw Error(
      "La consulta supera el límite temporal de 1.000 registros"
    );
  }

  function el(tag, content) {

    const node = document.createElement(tag);

    if (content !== undefined) {

      node.textContent = String(content);

    }

    return node;
  }

  function status(panel, value) {

    panel.querySelector(

      "[data-gruk-cost-admin-status]"

    ).textContent = value;
  }

  function body(panel) {

    return panel.querySelector(

      "[data-gruk-cost-admin-body]"

    );
  }

  function clear(panel) {

    body(panel).replaceChildren();

    panel.querySelector(

      "[data-gruk-cost-admin-history]"

    ).replaceChildren();
  }

  function button(label, callback) {

    const node = el("button", label);

    node.type = "button";

    node.style.margin = "6px";

    node.addEventListener("click", callback);

    return node;
  }

  function field(parent, label, type = "text") {

    const wrapper = el("label");

    wrapper.style.display = "block";
    wrapper.style.margin = "12px 0";

    const title = el("span", label);

    title.style.display = "block";

    const input = el("input");

    input.type = type;

    input.style.width = "100%";
    input.style.padding = "9px";
    input.style.boxSizing = "border-box";

    if (type === "text") {

      input.maxLength = 1000;

    }

    wrapper.append(title, input);

    parent.appendChild(wrapper);

    return input;
  }

  function selectField(parent, label, options) {

    const wrapper = el("label");

    wrapper.style.display = "block";
    wrapper.style.margin = "12px 0";

    const title = el("span", label);

    title.style.display = "block";

    const select = el("select");

    select.style.width = "100%";
    select.style.padding = "9px";

    const placeholder =
      el("option", "Selecciona una opción");

    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;

    select.appendChild(placeholder);

    for (const [value, description] of options) {

      const option =
        el("option", description);

      option.value = String(value);

      select.appendChild(option);

    }

    wrapper.append(title, select);

    parent.appendChild(wrapper);

    return select;
  }

  function findRow(rows, value) {

    const row = rows.find(

      item => String(item.id) === value

    );

    if (!row) {

      throw Error("Selecciona un registro válido");

    }

    return row;
  }

  function activeCenters(state) {

    return state.centers.filter(

      row => row.estado === "ACTIVO"

    );
  }

  function activeDistributions(state) {

    return state.distributions.filter(

      row => ["PARCIAL", "COMPLETA"]
        .includes(row.estado)

    );
  }

  function selection(parent, label, rows, describe) {

    return selectField(

      parent,

      label,

      rows.map(row => [

        row.id,

        describe(row)

      ])

    );
  }

  function amountLabel(cents) {

    if (

      typeof cents !== "string" ||

      !/^(0|[1-9][0-9]{0,15})$/.test(cents)

    ) {

      return "No acreditado";

    }

    const value = BigInt(cents);

    if (value > BigInt(Number.MAX_SAFE_INTEGER)) {

      return "No acreditado";

    }

    return "$ " +

      (value / 100n)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ".") +

      "," +

      (value % 100n)
        .toString()
        .padStart(2, "0");
  }

  async function showHistory(panel, state, distributionId) {

    const target = panel.querySelector(

      "[data-gruk-cost-admin-history]"

    );

    target.replaceChildren();

    await verify(state.session);

    const records = await readPages(

      state.session,

      "/historial?distribucionId=" +
        encodeURIComponent(id(distributionId))

    );

    await verify(state.session);

    if (

      !panel.isConnected ||

      states.get(panel) !== state

    ) {

      return;

    }

    const section = el("div");

    section.appendChild(
      el("h3", "Historial de redistribuciones")
    );

    if (!records.length) {

      section.appendChild(

        el("p", "No hay redistribuciones registradas.")

      );
    }

    for (const record of records) {

      const entry = el("section");

      entry.style.border =
        "1px solid #b8ccd8";

      entry.style.padding = "14px";
      entry.style.margin = "12px 0";

      entry.append(

        el("h4", "Revisión " + record.posterior.revision),

        el("p", "Motivo: " + record.motivo),

        el("p", "Responsable: " + record.responsableId),

        el("p", "Fecha: " + record.creadoAt),

        el("p", "Anterior: " +

          amountLabel(
            record.anterior.montoDistribuidoCentavos
          )

        ),

        el("p", "Posterior: " +

          amountLabel(
            record.posterior.montoDistribuidoCentavos
          )

        )

      );

      for (const [title, snapshot] of [

        ["Asignaciones anteriores", record.anterior],

        ["Asignaciones posteriores", record.posterior]

      ]) {

        entry.appendChild(el("h5", title));

        for (const line of snapshot.lineas ?? []) {

          entry.appendChild(

            el("p",

              line.nombreCentro + ": " +

              amountLabel(line.montoCentavos)

            )

          );
        }
      }

      section.appendChild(entry);
    }

    target.appendChild(section);

    status(panel, "Historial consultado correctamente.");
  }

  function createForm(panel, state) {

    panel.dataset.grukCostGeneration =
      String(++formGeneration);

    const container = body(panel);

    container.replaceChildren();

    const action = selectField(

      container,

      "Selecciona la operación que deseas realizar",

      Object.entries(labels)

    );

    const fields = el("div");

    container.appendChild(fields);

    action.addEventListener("change", () => {

      if (

        state.busy ||

        state.pending ||

        !current(state.session)

      ) {

        return;

      }

      fields.replaceChildren();

      let readInput;

      const selected = action.value;

      const centers = activeCenters(state);

      const distributions =
        activeDistributions(state);

      const centerDescription =
        row => row.codigo + " — " + row.nombre;

      const distributionDescription =
        row => row.concepto + " — " + row.estado;

      if (selected === "createCenter") {

        const codigo =
          field(fields, "Código del centro");

        const nombre =
          field(fields, "Nombre del centro");

        readInput = () => ({

          codigo: codigo.value,

          nombre: nombre.value

        });

      } else if (

        selected === "updateCenter" ||

        selected === "archiveCenter"

      ) {

        const center = selection(

          fields,

          "Centro activo",

          centers,

          centerDescription

        );

        const detail = field(

          fields,

          selected === "updateCenter"
            ? "Nuevo nombre"
            : "Motivo del archivado"

        );

        readInput = () => {

          const row = findRow(
            centers, center.value
          );

          return {

            centroId: row.id,

            revisionEsperada: row.revision,

            ...(selected === "updateCenter"

              ? { nombre: detail.value }

              : { motivo: detail.value })

          };
        };

      } else if (selected === "createDistribution") {

        const expenses = state.expenses.filter(

          row =>

            row.disponibleParaNuevaDistribucion === true &&

            row.precisionAcreditada === true

        );

        const expense = selection(

          fields,

          "Gasto financiero registrado",

          expenses,

          row => row.concepto + " — COP " + row.monto

        );

        const concept =
          field(fields, "Concepto de distribución");

        expense.addEventListener("change", () => {

          const row =
            findRow(expenses, expense.value);

          concept.value = row.concepto;

          value.value = String(row.monto);

        });

        const type = selectField(

          fields,

          "Tipo de costo",

          types.map(value => [

            value,

            value.replace(/_/g, " ")

          ])

        );

        const center = selectField(

          fields,

          "Centro de costo",

          centers.map(row => [

            row.codigo,

            centerDescription(row)

          ])

        );

        const value =
          field(fields, "Importe exacto (COP)");

        const method = selectField(

          fields,

          "Método",

          methods.map(value => [value, value])

        );

        const period =
          field(fields, "Periodo", "month");

        const observation =
          field(fields, "Observación");

        readInput = () => ({

          gastoId:
            findRow(expenses, expense.value).id,

          concepto: concept.value,

          tipo: type.value,

          departamento: center.value,

          valor: value.value,

          metodo: method.value,

          periodo: period.value,

          observacion: observation.value

        });

      } else if (

        selected === "redistribute" ||

        selected === "reverse"

      ) {

        const distribution = selection(

          fields,

          "Distribución vigente",

          distributions,

          distributionDescription

        );

        const reason =
          field(fields, "Motivo de la modificación");

        const lines = [];

        if (selected === "redistribute") {

          const area = el("div");

          fields.appendChild(area);

          function addLine() {

            if (lines.length >= 100) {

              return;

            }

            const row = el("div");

            const center = selectField(

              row,

              "Centro de costo",

              centers.map(item => [

                item.codigo,

                centerDescription(item)

              ])

            );

            const value =
              field(row, "Importe exacto (COP)");

            const observation =
              field(row, "Observación");

            const item = {

              row,

              center,

              value,

              observation

            };

            lines.push(item);

            row.appendChild(

              button("Quitar asignación", () => {

                if (state.busy || state.pending) {

                  return;

                }

                const index =
                  lines.indexOf(item);

                if (index >= 0) {

                  lines.splice(index, 1);

                  row.remove();

                }
              })

            );

            area.appendChild(row);
          }

          fields.appendChild(

            button("Añadir asignación", addLine)

          );

          addLine();

        }

        readInput = () => {

          const row = findRow(

            distributions,

            distribution.value

          );

          return {

            distribucionId: row.id,

            revisionEsperada: row.revision,

            motivo: reason.value,

            ...(selected === "redistribute"

              ? {

                  lineas: lines.map(line => ({

                    codigo: line.center.value,

                    valor: line.value.value,

                    observacion:
                      line.observation.value

                  }))

                }

              : {})

          };
        };

      } else if (selected === "history") {

        const distribution = selection(

          fields,

          "Distribución empresarial",

          state.distributions,

          distributionDescription

        );

        const consult = button(

          "Consultar historial",

          async () => {

            if (state.busy) return;

            state.busy = true;

            try {

              await showHistory(

                panel,

                state,

                distribution.value

              );

            } catch {

              status(

                panel,

                "No fue posible acreditar el historial."

              );

            } finally {

              state.busy = false;

            }
          }

        );

        fields.appendChild(consult);

        return;
      }

      const submit = button(

        "Guardar y confirmar operación",

        async () => {

          if (

            state.busy ||

            states.get(panel) !== state

          ) {

            return;

          }

          try {

            if (!current(state.session)) {

              throw Error("La sesión cambió");

            }

            if (!state.pending) {

              const operation = makeOperation(

                selected,

                readInput(),

                crypto.randomUUID()

              );

              if (

                typeof window.confirm === "function" &&

                !window.confirm(

                  "¿Confirmas esta operación empresarial?"

                )

              ) {

                return;

              }

              state.pending = operation;

            }

            state.busy = true;

            action.disabled = true;

            submit.disabled = true;

            for (const input of fields.querySelectorAll(

              "input, select"

            )) {

              input.disabled = true;

            }

            await verify(state.session);

            const operation = state.pending;

            const response = await send(

              state.session,

              operation.path,

              {

                method: operation.method,

                body: operation.body

              }
            );

            if (!confirmed(response, operation)) {

              throw Error(
                "Resultado todavía no acreditado"
              );

            }

            await verify(state.session);

            state.pending = null;

            state.busy = false;

            clear(panel);

            status(

              panel,

              "Operación confirmada por el servidor. Actualiza los registros."

            );

            const refreshButton = document.querySelector(
              '[data-gruk-costos-action="refresh"]'
            );

            if (refreshButton && !refreshButton.disabled) {
              refreshButton.click();
            }

            await load(panel, {

              resourceId: response.resourceId,

              revision: response.revision,

              resourceType:
                operation.path.startsWith("/centros")
                  ? "center"
                  : "distribution"

            });

          } catch (error) {

            if (

              states.get(panel) !== state ||

              !current(state.session)

            ) {

              clear(panel);

              status(

                panel,

                "Sesión modificada. No se puede acreditar el resultado aquí."

              );

              return;
            }

            if (state.pending) {

              submit.textContent =
                "Reintentar la misma operación";

              status(

                panel,

                "Resultado no confirmado. No se creará una operación nueva. " +

                String(error.message)

              );

            } else {

              action.disabled = false;

              status(

                panel,

                String(error.message)

              );
            }

          } finally {

            state.busy = false;

            submit.disabled = false;

          }
        }

      );

      fields.appendChild(submit);

    });
  }

  async function load(panel, expected = null) {

    const previous = states.get(panel);

    if (previous?.busy) {

      return;

    }

    if (

      previous?.pending &&

      current(previous.session)

    ) {

      status(

        panel,

        "Existe una operación sin confirmar. Reintenta esa misma operación."

      );

      return;
    }

    const state = {

      session: null,

      centers: [],

      expenses: [],

      distributions: [],

      pending: null,

      busy: true

    };

    states.set(panel, state);

    clear(panel);

    status(panel, "Actualizando información de costos…");

    try {

      state.session = capture();

      await verify(state.session);

      const [

        centers,

        expenses,

        distributions

      ] = await Promise.all([

        readPages(state.session, "/centros"),

        readPages(state.session, "/gastos-elegibles"),

        readPages(state.session, "/distribuciones")

      ]);

      await verify(state.session);

      if (

        !panel.isConnected ||

        states.get(panel) !== state

      ) {

        return;

      }

      if (expected) {

        const records =
          expected.resourceType === "center"
            ? centers
            : distributions;

        const record = records.find(
          item =>
            String(item.id) ===
            String(expected.resourceId)
        );

        if (

          !record ||

          record.revision !== expected.revision

        ) {

          throw Error(
            "RECURSO_CONFIRMADO_NO_VISIBLE"
          );

        }
      }

      Object.assign(state, {
        centers,
        expenses,
        distributions
      });

      state.busy = false;

      createForm(panel, state);

      status(

        panel,

        "Información actualizada. Selecciona la operación que deseas realizar."

      );

    } catch {

      if (states.get(panel) === state) {

        clear(panel);

        status(

          panel,

          "El servicio central de costos no está disponible. No se habilitarán operaciones financieras. Verifica tu conexión o consulta nuevamente. Las herramientas locales permanecen independientes."

        );
      }

    } finally {

      state.busy = false;

    }
  }

  function clearExpired() {

    if (

      typeof document === "undefined" ||

      typeof document.querySelectorAll !== "function"

    ) {

      return;

    }

    for (const panel of document.querySelectorAll(

      "#grukCostosAdminActions"

    )) {

      const state = states.get(panel);

      if (

        state?.session &&

        !current(state.session)

      ) {

        states.delete(panel);

        clear(panel);

        status(

          panel,

          "Sesión modificada. Consulta nuevamente."

        );

      }
    }
  }

  if (

    typeof document !== "undefined" &&

    typeof document.addEventListener === "function"

  ) {

    document.addEventListener("click", event => {

      const loadButton = event.target?.closest?.(

        '[data-gruk-cost-admin="load"]'

      );

      if (!loadButton) {

        return;

      }

      const panel = loadButton.closest(

        "#grukCostosAdminActions"

      );

      if (panel) {

        void load(panel);

      }
    });

    if (

      typeof window !== "undefined" &&

      typeof window.addEventListener === "function"

    ) {

      window.addEventListener(

        "storage", clearExpired

      );

      window.addEventListener(

        "focus", clearExpired

      );

    }
  }

  if (

    typeof module !== "undefined" &&

    module.exports

  ) {

    module.exports.grukCostosAdminWrite =
      Object.freeze({

        money,

        makeOperation,

        confirmed,

        operations

      });
  }

})();


/*
 * GRUK V2000-P0-01R
 *
 * Integracion centralizada de solo lectura.
 * No modifica registros historicos locales.
 */

(function () {

  "use strict";

  function moneyFromCents(value) {

    if (
      typeof value !== "string" ||
      !/^(0|[1-9][0-9]{0,15})$/.test(value)
    ) {
      return "No acreditado";
    }

    const cents = BigInt(value);

    if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
      return "No acreditado";
    }

    const pesos = (cents / 100n)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

    const fraction = (cents % 100n)
      .toString()
      .padStart(2, "0");

    return "$ " + pesos + "," + fraction;
  }

  function textValue(value) {

    if (
      typeof value === "string" ||
      typeof value === "number"
    ) {
      return String(value);
    }

    return "—";
  }

  function element(tag, text) {

    const node = document.createElement(tag);

    if (text !== undefined) {

      node.textContent = textValue(text);

    }

    return node;
  }

  function setText(panel, id, value) {

    const node = panel.querySelector(
      "#" + id
    );

    if (node) {

      node.textContent = textValue(value);

    }
  }

  function clearPanel(panel) {

    for (const id of [

      "grukCostosEnterpriseCenters",

      "grukCostosEnterpriseEligible",

      "grukCostosEnterpriseDistributions"

    ]) {

      const node = panel.querySelector(
        "#" + id
      );

      if (node) {

        node.replaceChildren();

      }
    }

    for (const id of [

      "grukCostosEnterpriseCentersCount",

      "grukCostosEnterpriseEligibleCount",

      "grukCostosEnterpriseReconciledCount"

    ]) {

      setText(panel, id, "—");

    }
  }

  function createTable(container, headings, rows) {

    container.replaceChildren();

    if (rows.length === 0) {

      container.appendChild(

        element(

          "p",

          "No hay registros en esta consulta."

        )

      );

      return;
    }

    const table = element("table");

    table.style.width = "100%";
    table.style.borderCollapse = "collapse";

    const head = element("thead");
    const header = element("tr");

    for (const heading of headings) {

      const th = element("th", heading);

      th.scope = "col";
      th.style.padding = "11px";
      th.style.textAlign = "left";
      th.style.borderBottom =
        "1px solid #b8ccd8";

      header.appendChild(th);
    }

    head.appendChild(header);
    table.appendChild(head);

    const body = element("tbody");

    for (const row of rows) {

      const tr = element("tr");

      for (const value of row) {

        const td = element("td", value);

        td.style.padding = "11px";

        td.style.borderBottom =
          "1px solid #29404b";

        tr.appendChild(td);
      }

      body.appendChild(tr);
    }

    table.appendChild(body);

    container.appendChild(table);
  }



  function captureSession() {

    const context =
      typeof contextoEmpresaGRUK !== "undefined"
        ? contextoEmpresaGRUK
        : null;

    const token =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("grukAuthToken")
        : null;

    if (

      !context ||

      typeof token !== "string" ||

      !token ||

      !/^[a-f0-9]{24}$/i.test(
        context.empresaId ?? ""
      ) ||

      !/^[a-f0-9]{24}$/i.test(
        context.sedeId ?? ""
      ) ||

      !["DUEÑO", "ADMIN_SEDE"].includes(
        context.rol
      )

    ) {

      throw Error("COSTOS_SESION_NO_ACREDITADA");

    }

    return Object.freeze({

      context,

      token,

      empresaId: context.empresaId,

      sedeId: context.sedeId,

      rol: context.rol

    });
  }

  function sessionCurrent(session) {

    try {

      const current = captureSession();

      return (

        current.context === session.context &&

        current.token === session.token &&

        current.empresaId === session.empresaId &&

        current.sedeId === session.sedeId &&

        current.rol === session.rol

      );

    } catch {

      return false;

    }
  }

  function requireCurrentSession(session) {

    if (!sessionCurrent(session)) {

      throw Error("COSTOS_SESION_MODIFICADA");

    }
  }

  async function verifyRemoteSession(session) {

    requireCurrentSession(session);

    if (
      typeof cargarContextoEmpresaGRUK !== "function"
    ) {

      throw Error(
        "COSTOS_CONTEXTO_NO_DISPONIBLE"
      );
    }

    const remote =
      await cargarContextoEmpresaGRUK();

    requireCurrentSession(session);

    if (

      !remote ||

      remote.empresaId !== session.empresaId ||

      remote.sedeId !== session.sedeId ||

      remote.rol !== session.rol

    ) {

      throw Error("COSTOS_CONTEXTO_INCORRECTO");

    }

    return true;
  }



  async function request(path, session) {

    requireCurrentSession(session);


    if (typeof grukFetch !== "function") {

      throw Error(
        "Sesion empresarial no disponible"
      );
    }

    const result = await grukFetch(path, {

      method: "GET",

      cache: "no-store",

      redirect: "error",

      headers: {

        Authorization: "Bearer " + session.token

      }

    });

    requireCurrentSession(session);

    let body = result;

    if (
      result &&
      typeof result.json === "function"
    ) {

      if (!result.ok) {

        throw Error(
          "COSTOS_HTTP_" + result.status
        );

      }

      body = await result.json();

    }

    if (
      !body ||
      body.ok !== true ||
      !Array.isArray(body.datos)
    ) {

      throw Error(
        "Respuesta central no acreditada"
      );
    }

    requireCurrentSession(session);

    return body;
  }

  function render(panel, centers, expenses, distributions) {

    const eligible = expenses.datos.filter(

      row =>
        row.disponibleParaNuevaDistribucion
          === true

    );

    const reconciled = distributions.datos.filter(

      row =>
        row.conciliacion?.acreditado === true

    );

    setText(

      panel,

      "grukCostosEnterpriseCentersCount",

      centers.datos.filter(
        row => row.estado === "ACTIVO"
      ).length
    );

    setText(

      panel,

      "grukCostosEnterpriseEligibleCount",

      eligible.length
    );

    setText(

      panel,

      "grukCostosEnterpriseReconciledCount",

      reconciled.length
    );

    createTable(

      panel.querySelector(
        "#grukCostosEnterpriseCenters"
      ),

      [
        "Código",
        "Centro",
        "Estado"
      ],

      centers.datos.map(row => [

        row.codigo,

        row.nombre,

        row.estado

      ])
    );

    createTable(

      panel.querySelector(
        "#grukCostosEnterpriseEligible"
      ),

      [
        "Concepto",
        "Importe COP"
      ],

      eligible.map(row => [

        row.concepto,

        row.precisionAcreditada === true
          ? row.monto
          : "No acreditado"

      ])
    );

    createTable(

      panel.querySelector(
        "#grukCostosEnterpriseDistributions"
      ),

      [

        "Concepto",

        "Centro de costo",

        "Asignación",

        "Conciliación"

      ],

      distributions.datos.flatMap(row =>

        Array.isArray(row.lineas)

          ? row.lineas.map(line => [

              row.concepto,

              line.nombreCentro,

              moneyFromCents(
                line.montoCentavos
              ),

              row.conciliacion
                ?.estadoConciliacion
                ?? "NO ACREDITADO"

            ])

          : []

      )
    );
  }

  const requests = new WeakMap();

  const visibleSessions = new WeakMap();

  function invalidatePanel(panel) {

    requests.delete(panel);

    visibleSessions.delete(panel);

    clearPanel(panel);

    const button = panel.querySelector(
      '[data-gruk-costos-action="refresh"]'
    );

    if (button) {
      button.disabled = false;
    }

    setText(

      panel,

      "grukCostosEnterpriseStatus",

      "Sesion modificada. Consulta nuevamente con una sesion autorizada."

    );
  }

  function clearExpiredPanels() {

    if (

      typeof document === "undefined" ||

      typeof document.querySelectorAll !== "function"

    ) {
      return;
    }

    for (const panel of document.querySelectorAll(
      "#grukCostosEnterprisePanel"
    )) {

      const session = visibleSessions.get(panel);

      if (
        session &&
        !sessionCurrent(session)
      ) {

        invalidatePanel(panel);

      }
    }
  }

  async function refresh(panel, button) {

    const generation = Symbol("consulta");

    requests.set(panel, generation);

    visibleSessions.delete(panel);

    clearPanel(panel);

    button.disabled = true;

    setText(

      panel,

      "grukCostosEnterpriseStatus",

      "Actualizando indicadores de costos…"

    );

    try {

      const session = captureSession();

      visibleSessions.set(panel, session);

      await verifyRemoteSession(session);

      const [centers, expenses, distributions] =
        await Promise.all([

          request(
            "/api/costos/centros?limite=50", session
          ),

          request(
            "/api/costos/gastos-elegibles?limite=50", session
          ),

          request(
            "/api/costos/distribuciones?limite=50", session
          )

        ]);

      await verifyRemoteSession(session);

      if (

        !panel.isConnected ||

        requests.get(panel) !== generation

      ) {
        return;
      }

      requireCurrentSession(session);

      render(
        panel,
        centers,
        expenses,
        distributions
      );

      setText(

        panel,

        "grukCostosEnterpriseStatus",

        "Información verificada. Se muestran hasta 50 registros por categoría."

      );

    } catch (error) {

      if (
        requests.get(panel) === generation
      ) {

        visibleSessions.delete(panel);

        clearPanel(panel);

        setText(

          panel,

          "grukCostosEnterpriseStatus",

          "Servicio central no disponible. No se han acreditado datos ni realizado cambios. " +
          (
            /^COSTOS_[A-Z0-9_]+$/.test(error?.message || "")
              ? error.message
              : "Consulta empresarial no confirmada."
          )

        );
      }

    } finally {

      if (
        requests.get(panel) === generation
      ) {

        button.disabled = false;

      }
    }
  }

  if (

    typeof document !== "undefined" &&

    document !== null &&

    typeof document.addEventListener === "function"

  ) {

    if (

      typeof window !== "undefined" &&

      typeof window.addEventListener === "function"

    ) {

      window.addEventListener(
        "storage",
        event => {

          if (

            event.key === "grukAuthToken" ||

            event.key === null

          ) {

            clearExpiredPanels();

          }
        }
      );

      window.addEventListener(
        "focus",
        clearExpiredPanels
      );

    }

    document.addEventListener(
      "click",

      event => {

        const button = event.target
          ?.closest?.(

            '[data-gruk-costos-action="refresh"]'

          );

        if (!button) {
          return;
        }

        const panel = button.closest(
          "#grukCostosEnterprisePanel"
        );

        if (!panel || button.disabled) {
          return;
        }

        void refresh(panel, button);

      }
    );
  }

  if (
    typeof module !== "undefined" &&
    module.exports
  ) {

    module.exports.grukCostosEnterpriseUI =
      Object.freeze({

        moneyFromCents,

        textValue,

        captureSession,

        sessionCurrent,

        verifyRemoteSession

      });
  }

})();
