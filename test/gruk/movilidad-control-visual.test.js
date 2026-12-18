"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const fuente = fs.readFileSync(
  path.resolve(
    __dirname,
    "../../public/js/gruk-movilidad-finanzas.js"
  ),
  "utf8"
);

function extraer(inicio, fin) {
  const a = fuente.indexOf(inicio);
  const b = fuente.indexOf(fin, a + inicio.length);

  assert.ok(a >= 0 && b > a);

  return fuente.slice(a, b);
}

function nodo(tag = "div", texto = "") {
  return {
    tag,
    textContent: String(texto),
    children: [],
    append(...elementos) {
      this.children.push(...elementos);
    },
    replaceChildren() {
      this.children = [];
      this.textContent = "";
    }
  };
}

function texto(n) {
  return [
    n.textContent,
    ...n.children.map(texto)
  ].join(" ");
}

function entorno() {
  const nodos = new Map();

  const $ = selector => {
    if (!nodos.has(selector)) {
      nodos.set(selector, nodo());
    }

    return nodos.get(selector);
  };

  const elemento = (tag, clase, contenido = "") =>
    nodo(tag, contenido);

  const dinero = minor => {
    assert.ok(Number.isSafeInteger(minor));
    return `COP:${minor}`;
  };

  const tarjeta = (destino, titulo, valor, detalle = "") => {
    destino.append(
      nodo("div", `${titulo} ${valor} ${detalle}`)
    );
  };

  return { $, elemento, dinero, tarjeta };
}

function cuentaBase() {
  return {
    totalIngresosMinor: 10000000,
    totalGastosMinor: 9000000,
    saldos: {
      gananciaMinor: 1000000,
      compensacionDuenoMinor: 600000,
      impuestosMinor: 600000,
      operacionMinor: -1200000
    },
    explicacion: {
      resumen: "Distribucion financiera"
    },
    alertas: [],
    controlFinanciero: {
      naturaleza: "RESERVAS_VIRTUALES_NO_BANCARIAS",
      saldoVirtualNetoMinor: 1000000,
      reservasProtegidasMinor: 2200000,
      deficitOperativoMinor: 1200000,
      gananciaProtegidaMinor: 1000000,
      operacionDisponibleMinor: 0,
      estado: "DEFICIT_OPERATIVO"
    },
    recomendacionDistribucion: {
      estado: "INGRESOS_INSUFICIENTES",
      motivo: "Aumentar ingresos o reducir costos.",
      porcentajesActuales: {
        gananciaBps: 1000,
        compensacionDuenoBps: 600,
        impuestosBps: 600,
        operacionBps: 7800
      },
      porcentajesRecomendados: {
        gananciaBps: 1000,
        compensacionDuenoBps: 600,
        impuestosBps: 600,
        operacionBps: 7800
      }
    }
  };
}

async function pintarCuenta(cuenta) {
  const e = entorno();

  let proyecciones = 0;

  const contexto = vm.createContext({
    ...e,
    llamar: async () => ({ cuenta }),
    refrescarProyeccion: async () => {
      proyecciones++;
    }
  });

  const codigo = extraer(
    "    async function refrescarCuenta() {",
    '    $("#grukFinCuentaActualizar").addEventListener'
  );

  await vm.runInContext(
    codigo + "\nrefrescarCuenta();",
    contexto
  );

  return {
    contenido: texto(e.$("#grukFinCuenta")),
    alertas: texto(e.$("#grukFinCuentaAlertas")),
    explicacion: texto(e.$("#grukFinCuentaExplicacion")),
    proyecciones
  };
}

function pintarTarifa(opcion) {
  const e = entorno();

  const contexto = vm.createContext({
    ...e,
    datos: { opciones: [opcion] }
  });

  const codigo = extraer(
    "    function pintarCotizacion(datos) {",
    '    cotizarForm.addEventListener("submit"'
  );

  vm.runInContext(
    codigo + "\npintarCotizacion(datos);",
    contexto
  );

  return texto(e.$("#grukFinCotizacion"));
}

function tarifaBase() {
  return {
    etiqueta: "Recorrido directo",
    kmRecogida: 5,
    kmPaquete: 10,
    kmTotales: 15,
    cobroRecogidaMinor: 250000,
    cobroPaqueteMinor: 1000000,
    subtotalDistanciaMinor: 1250000,
    ajusteTotalMinor: 250000,
    ajusteCoberturaMinor: 250000,
    costoIntegralMinor: 1170000,
    pisoSostenibleMinor: 1500000,
    totalMinor: 1500000,
    reparto: {
      gananciaMinor: 150000,
      operacionMinor: 1170000
    },
    paradas: ["Recogida", "Destino"]
  };
}

test("01. Saldo virtual neto visible", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(
    r.contenido,
    /Saldo virtual neto COP:1000000/
  );
});

test("02. Reservas protegidas visibles", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(
    r.contenido,
    /Reservas protegidas COP:2200000/
  );
});

test("03. Deficit operativo exacto", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(
    r.contenido,
    /Déficit operativo COP:1200000/
  );

  assert.match(r.alertas, /Déficit operativo detectado/);
});

test("04. Ganancia protegida ante deficit", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(
    r.contenido,
    /Ganancia protegida COP:1000000/
  );

  assert.match(
    r.contenido,
    /ganancia mínima del 10%/
  );
});

test("05. Disponibilidad operativa no negativa", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(
    r.contenido,
    /Disponibilidad operativa virtual COP:0/
  );
});

test("06. No simula saldo bancario", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(r.alertas, /reservas son virtuales/);
  assert.match(r.alertas, /dinero realmente recibido/);
});

test("07. Porcentajes actuales y recomendados", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(
    r.contenido,
    /Ganancia: actual 10% \| recomendado 10%/
  );

  assert.match(
    r.contenido,
    /Operación: actual 78% \| recomendado 78%/
  );
});

test("08. No aplica recomendaciones sin autorizacion", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.match(r.contenido, /sin autorización/);
  assert.match(r.contenido, /obligaciones futuras/);
});

test("09. Compatibilidad con respuesta anterior", async () => {
  const c = cuentaBase();

  delete c.controlFinanciero;
  delete c.recomendacionDistribucion;

  const r = await pintarCuenta(c);

  assert.match(r.contenido, /Ingresos registrados/);
  assert.equal(r.proyecciones, 1);
});

test("10. No anuncia deficit cuando no existe", async () => {
  const c = cuentaBase();

  c.controlFinanciero.deficitOperativoMinor = 0;
  c.controlFinanciero.estado = "SIN_DEFICIT_OPERATIVO";

  const r = await pintarCuenta(c);

  assert.doesNotMatch(
    r.alertas,
    /Déficit operativo detectado/
  );
});

test("11. Conserva alertas existentes", async () => {
  const c = cuentaBase();

  c.alertas = ["Alerta empresarial existente"];

  const r = await pintarCuenta(c);

  assert.match(r.alertas, /Alerta empresarial existente/);
});

test("12. Cobra distancia de recogida y transporte", () => {
  const r = pintarTarifa(tarifaBase());

  assert.match(r, /Hasta la recogida: 5 km/);
  assert.match(r, /Con el pedido: 10 km/);
  assert.match(r, /Distancia total considerada: 15 km/);
});

test("13. Desglose exacto del precio", () => {
  const o = tarifaBase();

  assert.equal(
    o.subtotalDistanciaMinor + o.ajusteTotalMinor,
    o.totalMinor
  );

  const r = pintarTarifa(o);

  assert.match(r, /Subtotal por distancia: COP:1250000/);
  assert.match(r, /Ajuste total de tarifa: COP:250000/);
  assert.match(r, /Cobrar: COP:1500000/);
});

test("14. Cobertura operativa visible", () => {
  const r = pintarTarifa(tarifaBase());

  assert.match(
    r,
    /Costo operativo estimado del recorrido: COP:1170000/
  );

  assert.match(
    r,
    /Precio mínimo sostenible estimado: COP:1500000/
  );
});

test("15. Evita sumar nuevamente los ajustes", () => {
  const r = pintarTarifa(tarifaBase());

  assert.match(r, /no deben sumarse nuevamente/);
});

test("16. Diferencia estimacion de cobro confirmado", () => {
  const r = pintarTarifa(tarifaBase());

  assert.match(r, /Ganancia estimada: COP:150000/);
  assert.match(r, /No constituye un cobro confirmado/);
  assert.match(r, /ni garantiza la rentabilidad real/);
});

test("17. Conserva multiples destinos", () => {
  const o = tarifaBase();

  o.paradas = ["Recogida", "Destino A", "Destino B"];

  const r = pintarTarifa(o);

  assert.match(r, /Destino A → Destino B/);
});

test("18. Presentacion sin asignaciones HTML dinamicas", () => {
  const cuenta = extraer(
    "    async function refrescarCuenta() {",
    '    $("#grukFinCuentaActualizar").addEventListener'
  );

  const tarifa = extraer(
    "    function pintarCotizacion(datos) {",
    '    cotizarForm.addEventListener("submit"'
  );

  for (const codigo of [cuenta, tarifa]) {
    assert.doesNotMatch(
      codigo,
      /innerHTML\s*=|outerHTML\s*=|insertAdjacentHTML\s*\(|document\.write\s*\(/
    );
  }
});

test("19. Conserva actualizacion de proyecciones", async () => {
  const r = await pintarCuenta(cuentaBase());

  assert.equal(r.proyecciones, 1);
});

test("20. Compatibilidad de codigos HTTP", () => {
  assert.match(
    fuente,
    /error\.codigo = datos\?\.codigo \?\? datos\?\.code;/
  );
});
