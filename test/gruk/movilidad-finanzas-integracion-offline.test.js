"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../..");

const leer = archivo =>
  fs.readFileSync(path.join(ROOT, archivo), "utf8");

const finanzas = leer(
  "public/js/gruk-movilidad-finanzas.js"
);

const admin = leer("public/admin.js");
const html = leer("public/admin.html");

const modulo = leer(
  "public/modulos/movilidad.html"
);

function bloque(texto, inicio, final) {
  const a = texto.indexOf(inicio);

  assert.ok(a >= 0, "Inicio no encontrado: " + inicio);

  const b = texto.indexOf(final, a + inicio.length);

  assert.ok(b > a, "Final no encontrado: " + final);

  return texto.slice(a, b);
}

const ingresos = bloque(
  finanzas,
  "ingresoForm.addEventListener",
  "// GRUK_V2000_COBROS_UI_12M"
);

const gastos = bloque(
  finanzas,
  "gastoForm.addEventListener",
  "/* ----------------------- UBICACIÓN"
);

const captura = bloque(
  finanzas,
  "async function capturarFinanzas",
  "/* ------------------------------- PERFIL"
);

test("01. Dependencias financieras en orden correcto", () => {
  const archivos = [
    "gruk-movilidad-outbox.js",
    "gruk-movilidad-finanzas-offline.js",
    "gruk-movilidad-finanzas-transport.js",
    "gruk-movilidad-finanzas-sync.js",
    "gruk-movilidad-finanzas.js"
  ];

  let anterior = -1;

  for (const archivo of archivos) {
    const posicion = html.indexOf(
      `src="/js/${archivo}"`
    );

    assert.ok(posicion > anterior, archivo);

    anterior = posicion;
  }
});

test("02. Ingresos utilizan captura persistente", () => {
  assert.match(ingresos, /await capturarFinanzas/);
  assert.match(ingresos, /tipo:\s*"INGRESO"/);
  assert.doesNotMatch(ingresos, /await llamar\(/);
});

test("03. Gastos utilizan captura persistente", () => {
  assert.match(gastos, /await capturarFinanzas/);
  assert.match(gastos, /tipo:\s*"GASTO"/);
  assert.doesNotMatch(gastos, /await llamar\(/);
});

test("04. Captura exige identidad empresarial", () => {
  assert.match(captura, /capturaDisponible\(\)/);
  assert.match(
    captura,
    /context:\s*integracion\.context/
  );
});

test("05. Captura exige persistencia antes de reiniciar formulario", () => {
  const guardar = captura.indexOf(
    "await almacenamiento.enqueue"
  );

  const reset = captura.indexOf("formulario.reset()");

  assert.ok(guardar >= 0);
  assert.ok(reset > guardar);
});

test("06. Operación pendiente no se declara confirmada", () => {
  assert.match(
    captura,
    /operacion\?\.syncStatus !== "pending"/
  );

  assert.match(
    captura,
    /operacion\?\.serverConfirmed !== false/
  );

  assert.match(
    captura,
    /Pendiente de confirmación del servidor/
  );
});

test("07. Protección contra doble envío", () => {
  assert.match(
    captura,
    /formulariosEnCurso\.has\(formulario\)/
  );

  assert.match(
    captura,
    /formulariosEnCurso\.add\(formulario\)/
  );

  assert.match(
    captura,
    /formulariosEnCurso\.delete\(formulario\)/
  );
});

test("08. Token vinculado a la sesión original", () => {
  assert.match(
    admin,
    /tokenFinanzas === localStorage\.getItem/
  );

  assert.match(
    admin,
    /contextoEmpresaGRUK === scopeFinanzas/
  );
});

test("09. Identidad de usuario no inferida", () => {
  assert.match(
    admin,
    /actorId:\s*scopeFinanzas\.usuarioId/
  );

  assert.match(
    finanzas,
    /datos\.usuarioId === esperado\.actorId/
  );
});

test("10. Revalidación de empresa y sede", () => {
  assert.match(
    finanzas,
    /datos\.empresaId === esperado\.empresaId/
  );

  assert.match(
    finanzas,
    /datos\.sedeId === esperado\.sedeId/
  );
});

test("11. Transporte restringido al origen autorizado", () => {
  assert.match(
    admin,
    /destino\.origin !== location\.origin/
  );

  assert.match(
    admin,
    /headers\.set\("Authorization", `Bearer \$\{tokenFinanzas\}`\)/
  );
});

test("12. Revalidación antes de sincronizar", () => {
  const flujo = bloque(
    finanzas,
    "async function ejecutarSincronizacion",
    "function solicitarSincronizacion"
  );

  const verificar = flujo.indexOf(
    "await verificarSesionServidor()"
  );

  const enviar = flujo.indexOf(
    "await sincronizador.sincronizar()"
  );

  assert.ok(verificar >= 0);
  assert.ok(enviar > verificar);
});

test("13. Reconexión y desconexión controladas", () => {
  assert.match(
    finanzas,
    /addEventListener\("online", alReconectar\)/
  );

  assert.match(
    finanzas,
    /addEventListener\("offline", alDesconectar\)/
  );
});

test("14. Revocación de sesión entre pestañas", () => {
  assert.match(
    finanzas,
    /addEventListener\("storage", alCambiarSesion\)/
  );

  assert.match(
    finanzas,
    /removeEventListener\("storage", alCambiarSesion\)/
  );
});

test("15. Actualización financiera tras confirmaciones", () => {
  assert.match(
    finanzas,
    /if \(total > 0\)/
  );

  assert.match(
    finanzas,
    /await Promise\.allSettled\(\[\s*refrescarCuenta\(\),\s*refrescarTarifa\(\)/
  );
});

test("16. Sincronización manual disponible", () => {
  assert.match(
    modulo,
    /id="grukFinSyncActualizar"/
  );

  assert.match(
    modulo,
    /id="grukFinSyncEstado"/
  );
});

test("17. Captura no modifica saldo confirmado", () => {
  assert.doesNotMatch(
    captura,
    /refrescarCuenta\(|pintarCuenta\(/
  );
});

test("18. Cobros no ingresan a la cola offline", () => {
  const cobros = bloque(
    finanzas,
    "// GRUK_V2000_COBROS_UI_12M",
    "/* -------------------------------- GASTOS"
  );

  assert.doesNotMatch(
    cobros,
    /capturarFinanzas|almacenamiento\.enqueue/
  );

  assert.match(cobros, /navigator\.onLine/);
});

test("19. Descripciones homologadas", () => {
  assert.match(
    finanzas,
    /ingresoForm\.elements\.descripcion\.maxLength = 300/
  );

  assert.match(
    finanzas,
    /gastoForm\.elements\.descripcion\.maxLength = 300/
  );
});

test("20. Cierre del módulo libera observadores", () => {
  assert.match(
    finanzas,
    /observador\.disconnect\(\)/
  );

  assert.match(
    finanzas,
    /removeEventListener\("online", alReconectar\)/
  );

  assert.match(
    finanzas,
    /removeEventListener\("offline", alDesconectar\)/
  );
});
