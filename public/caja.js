const paramsCaja = new URLSearchParams(window.location.search);

let restaurantIdCaja = null;
let contextoCaja = null;
let claveCaja = null;
let tokenCaja = null;
function escaparCaja(valor) { return String(valor ?? "").replace(/[&<>"\']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","\'":"&#39;"}[c])); }
async function iniciarCajaGRUK() {
  try {
    const contexto = await cargarContextoEmpresaGRUK();
    if (paramsCaja.has("restaurantId") && paramsCaja.get("restaurantId") !== contexto.restaurantId) throw new Error("Contexto incorrecto");
    tokenCaja = localStorage.getItem("grukAuthToken");
    contextoCaja = contexto;
    restaurantIdCaja = contexto.restaurantId;
    claveCaja = restaurantIdCaja ? "pagos_caja_" + restaurantIdCaja : "pagos_caja_empresa_" + contexto.empresaId + "_sede_" + contexto.sedeId;
    if (!restaurantIdCaja) document.querySelector('#tipoVentaCaja option[value="qr"]').disabled = true;
    cargarHistorialCaja();
  } catch (error) {
    document.getElementById("resultadoCaja").textContent = "Caja requiere una sesión empresarial autorizada.";
  }
}
function cajaAutorizada() {
  if (claveCaja && contextoCaja && tokenCaja && tokenCaja === localStorage.getItem("grukAuthToken")) return true;
  alert("Caja requiere una sesión empresarial autorizada.");
  return false;
}

let ultimoPagoCaja = null;

function formatoCOPCaja(valor) {
return "$" + Math.round(Number(valor || 0)).toLocaleString("es-CO");
}

function calcularCaja() {
if (!cajaAutorizada()) return;
const total = Number(document.getElementById("totalCaja").value || 0);
const recibido = Number(document.getElementById("dineroRecibidoCaja").value || 0);
const metodo = document.getElementById("metodoPagoCaja").value;

if (!Number.isFinite(total) || total <= 0) { alert("Ingresa un total válido"); return; }
let cambio = 0;

if (metodo === "Efectivo") {
cambio = recibido - total;

if (!Number.isFinite(recibido) || recibido < total) {
alert("El dinero recibido es menor al total a pagar");
return;
}
}

document.getElementById("resultadoCaja").innerHTML = `
<div class="card">
<h3>Resultado de caja</h3>

<p><strong>Total a pagar:</strong> ${formatoCOPCaja(total)}</p>
<p><strong>Método de pago:</strong> ${metodo}</p>

${
metodo === "Efectivo"
? `
<p><strong>Dinero recibido:</strong> ${formatoCOPCaja(recibido)}</p>
<p><strong>Cambio / devuelta:</strong> ${formatoCOPCaja(cambio)}</p>
`
: `
<p><strong>Pago registrado:</strong> No requiere cálculo de cambio.</p>
`
}
</div>
`;
}

function guardarPagoCaja() {
  if (!cajaAutorizada()) return;
  const cliente = document.getElementById("clienteCaja").value.trim();
  const descripcion = document.getElementById("descripcionCaja").value.trim();
  const total = Number(document.getElementById("totalCaja").value || 0);
  const metodo = document.getElementById("metodoPagoCaja").value;
  const tipoVenta = document.getElementById("tipoVentaCaja").value;
  const recibido = Number(document.getElementById("dineroRecibidoCaja").value || 0);

  const documentoCliente =
  document.getElementById("documentoClienteCaja")?.value.trim() || "";

const correoCliente =
  document.getElementById("correoClienteCaja")?.value.trim() || "";

  if (!cliente || !descripcion || !Number.isFinite(total) || total <= 0 || (!restaurantIdCaja && tipoVenta !== "manual")) {
    alert("Completa cliente/mesa, descripción y total");
    return;
  }

  let cambio = 0;

  if (metodo === "Efectivo") {
    if (!Number.isFinite(recibido) || recibido < total) {
      alert("El dinero recibido es menor al total");
      return;
    }
    cambio = recibido - total;
  }

  const pago = {
    id: Date.now(),
    numeroInternoGruk: Date.now(),
    restaurantId: restaurantIdCaja,
    empresaId: contextoCaja.empresaId,
    sedeId: contextoCaja.sedeId,

    tipoVenta,

    cliente,
documentoCliente,
correoCliente,
descripcion,


    total,
    metodo,
    recibido,
    cambio,

    facturaElectronica: {
      enviadaDIAN: false,
      estado: "pendiente",
      numeroDIAN: null,
      cufe: null,
      pdfUrl: null,
      xmlUrl: null,
      mensaje: "Factura interna GRUK. Pendiente de validación DIAN."
    },

    fecha: new Date().toISOString()
  };

  const pagos =
    JSON.parse(localStorage.getItem(claveCaja)) || [];

  pagos.push(pago);

  localStorage.setItem(
    claveCaja,
    JSON.stringify(pagos)
  );

  ultimoPagoCaja = pago;
  if (restaurantIdCaja) facturarPagoCaja(pago);

  alert("Pago guardado en este dispositivo. No implica registro contable centralizado.");

  cargarHistorialCaja();
}
async function facturarPagoCaja(pago) {
  try {
    const res = await grukFetch("/api/facturacion/caja", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(pago),
    });

    const data = await res.json();

    console.log("Respuesta facturación:", data);

    if (data.ok && data.factura) {
      pago.facturaElectronica.estado = data.factura.estado || "simulada";
      pago.facturaElectronica.mensaje = data.factura.mensaje || "";
      pago.facturaElectronica.numeroDIAN = data.factura.reference_code || null;

      const pagos =
        JSON.parse(localStorage.getItem(claveCaja)) || [];

      const pagosActualizados = pagos.map((p) =>
        p.id === pago.id ? pago : p
      );

      localStorage.setItem(
        claveCaja,
        JSON.stringify(pagosActualizados)
      );

      ultimoPagoCaja = pago;
    }
  } catch (error) {
    console.error("Error enviando factura a backend:", error);
  }
}
function cargarHistorialCaja() {
const pagos =
JSON.parse(localStorage.getItem(claveCaja)) || [];

const contenedor =
document.getElementById("historialCaja");

contenedor.innerHTML = "";

pagos
.slice()
.reverse()
.forEach(pago => {
contenedor.innerHTML += `
<div class="card">
<h3>${escaparCaja(pago.cliente)}</h3>
<p><strong>Total:</strong> ${formatoCOPCaja(pago.total)}</p>
<p><strong>Método:</strong> ${escaparCaja(pago.metodo)}</p>
<p>
<strong>Origen:</strong>
${
pago.tipoVenta === "manual"
? "💵 Venta manual"
: "📲 Pedido QR"
}
</p>
<p><strong>Recibido:</strong> ${formatoCOPCaja(pago.recibido)}</p>
<p><strong>Cambio:</strong> ${formatoCOPCaja(pago.cambio)}</p>
<p><strong>Fecha:</strong> ${new Date(pago.fecha).toLocaleString("es-CO")}</p>
<p><strong>Pedido:</strong><br>${escaparCaja(pago.descripcion)}</p>
</div>
`;
});
}

function imprimirFacturaCaja() {
  if (!cajaAutorizada()) return;
  if (!ultimoPagoCaja) {
    const pagos =
      JSON.parse(localStorage.getItem(claveCaja)) || [];

    ultimoPagoCaja = pagos[pagos.length - 1];
  }

  if (!ultimoPagoCaja) {
    alert("Primero guarda un pago");
    return;
  }

  const pago = ultimoPagoCaja;

  const factura = `
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Factura interna GRUK</title>

<style>
body{
font-family:Arial, sans-serif;
padding:30px;
color:#111;
}

.factura{
max-width:380px;
margin:auto;
border:1px solid #ddd;
padding:20px;
border-radius:12px;
}

h1,h2{
text-align:center;
margin:6px 0;
}

hr{
border:none;
border-top:1px dashed #999;
margin:14px 0;
}

p{
font-size:14px;
margin:6px 0;
}

.total{
font-size:20px;
font-weight:bold;
}

.estado-dian{
background:#f3f3f3;
padding:8px;
border-radius:8px;
margin:10px 0;
}
</style>
</head>

<body>

<div class="factura">
<h1>GRUK</h1>
<h2>Factura interna de venta</h2>

<hr>

<p><strong>Empresa / Restaurante ID:</strong> ${escaparCaja(pago.restaurantId || pago.empresaId)}</p>
<p><strong>Cliente / Mesa:</strong> ${escaparCaja(pago.cliente)}</p>
<p><strong>Fecha:</strong> ${new Date(pago.fecha).toLocaleString("es-CO")}</p>
<p><strong>N° interno GRUK:</strong> ${pago.numeroInternoGruk || pago.id}</p>

<div class="estado-dian">
<p><strong>Estado DIAN:</strong> ${pago.facturaElectronica?.estado || "pendiente"}</p>
<p><strong>N° DIAN:</strong> ${pago.facturaElectronica?.numeroDIAN || "Pendiente"}</p>
<p><strong>CUFE:</strong> ${pago.facturaElectronica?.cufe || "Pendiente"}</p>
</div>

<hr>

<p><strong>Pedido:</strong></p>
<p>${escaparCaja(pago.descripcion)}</p>

<hr>

<p class="total">Total: ${formatoCOPCaja(pago.total)}</p>
<p><strong>Método:</strong> ${escaparCaja(pago.metodo)}</p>
<p>
<strong>Origen:</strong>
${
  pago.tipoVenta === "manual"
    ? "💵 Venta manual"
    : "📲 Pedido QR"
}
</p>
<p><strong>Recibido:</strong> ${formatoCOPCaja(pago.recibido)}</p>
<p><strong>Cambio:</strong> ${formatoCOPCaja(pago.cambio)}</p>

<hr>

<p style="text-align:center;">
Gracias por tu compra.
</p>
</div>

<script>
window.print();
</script>

</body>
</html>
`;

  const ventana = window.open("", "_blank");

  ventana.document.open();
  ventana.document.write(factura);
  ventana.document.close();
}

iniciarCajaGRUK();