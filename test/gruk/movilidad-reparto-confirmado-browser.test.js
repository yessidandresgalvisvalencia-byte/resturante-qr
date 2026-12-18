"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "../..");

const leer = archivo =>
  fs.readFileSync(path.join(ROOT, archivo), "utf8");

const HTML = leer("public/modulos/movilidad.html");

const scope = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

test("Reparto financiero confirmado en Chromium", async t => {
  const browser = await chromium.launch({
    headless: true
  });

  try {
    const entorno = await browser.newContext();

    await entorno.route(
      "https://gruk-reparto.test/**",
      route => route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<html><body><main id='prueba'></main></body></html>"
      })
    );

    const page = await entorno.newPage();

    await page.goto("https://gruk-reparto.test/");

    await page.evaluate(({ html, scope }) => {
      document.getElementById("prueba").innerHTML = html;

      window.scopePrueba = scope;
      window.sesionPrueba = true;
      window.modoServidor = "CORRECTO";
      window.registros = new Map();
      window.intentos = 0;
      window.erroresServidor = [];
      window.solicitudesSesion = 0;

      window.repartoPrueba = {
        gananciaMinor: 1000000,
        compensacionDuenoMinor: 600000,
        impuestosMinor: 600000,
        operacionMinor: 7800000
      };

      window.responder = (data, status = 200) =>
        new Response(JSON.stringify(data), {
          status,
          headers: {
            "Content-Type": "application/json"
          }
        });

      window.grukFetch = async () =>
        responder({
          ok: false,
          codigo: "CONSULTA_NO_SIMULADA"
        }, 503);

    }, { html: HTML, scope });

    for (const archivo of [
      "gruk-movilidad-outbox.js",
      "gruk-movilidad-finanzas-offline.js",
      "gruk-movilidad-finanzas-transport.js",
      "gruk-movilidad-finanzas-sync.js",
      "gruk-movilidad-finanzas.js"
    ]) {
      await page.addScriptTag({
        path: path.join(ROOT, "public/js", archivo)
      });
    }

    await page.evaluate(() => {
      window.apiInternaPrueba = async (url, opciones = {}) => {
        const ruta = new URL(url, location.origin).pathname;

        if (ruta === "/api/onboarding/me") {
          window.solicitudesSesion++;

          return responder({
            ok: true,
            empresaId: scopePrueba.empresaId,
            sedeId: scopePrueba.sedeId,
            usuarioId: scopePrueba.actorId,
            rol: "DUEÑO",
            tipoNegocio: "servicios",
            actividadEconomica: "mensajeria_movilidad"
          });
        }

        if (opciones.method !== "POST") {
          return responder({ ok: false }, 503);
        }

        window.intentos++;

        if (modoServidor === "NO_DISPONIBLE") {
          return responder({ ok: false }, 503);
        }

        const payload = JSON.parse(opciones.body);

        const eventId = new Headers(
          opciones.headers
        ).get("Idempotency-Key");

        const transport =
          GRUKMovilidadFinanzasTransport;

        const operationKey = await transport.sha256({
          ...scopePrueba,
          tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
          eventId
        }, window.crypto);

        const payloadHash =
          await transport.sha256(
            payload,
            window.crypto
          );

        const repetida = registros.has(eventId);

        if (!repetida) {
          registros.set(eventId, {
            _id: (registros.size + 1)
              .toString(16).padStart(24, "0"),

            empresaId: scopePrueba.empresaId,
            sedeId: scopePrueba.sedeId,
            usuarioId: scopePrueba.actorId,
            moneda: "COP",

            ...payload,

            operationKey,
            payloadHash,

            ...(ruta.endsWith("/ingresos") ? {
              distribucion: {
                ...repartoPrueba
              }
            } : {})
          });
        }

        const registro = structuredClone(
          registros.get(eventId)
        );

        if (modoServidor === "HASH_INVALIDO") {
          registro.payloadHash = "0".repeat(64);
        }

        if (
          modoServidor === "GANANCIA_INVALIDA" &&
          registro.distribucion
        ) {
          registro.distribucion.gananciaMinor -= 100000;
          registro.distribucion.operacionMinor += 100000;
        }

        if (modoServidor === "EMPRESA_INVALIDA") {
          registro.empresaId = "f".repeat(24);
        }

        return responder({
          ok: true,
          replayed: repetida,

          ...(ruta.endsWith("/ingresos") ? {
            naturaleza: "DISTRIBUCION_VIRTUAL",
            ingreso: registro
          } : {
            gasto: registro
          })
        }, repetida ? 200 : 201);
      };

      window.apiPrueba = async (...args) => {
        try {
          return await window.apiInternaPrueba(...args);
        } catch (error) {
          window.erroresServidor.push({
            nombre: error.name,
            mensaje: error.message
          });

          throw error;
        }
      };
    });

    await entorno.setOffline(true);

    await page.evaluate(() => {
      inicializarFinanzasMovilidadGRUK(
        document.getElementById("prueba"),
        {
          context: scopePrueba,
          isSessionCurrent: () => sesionPrueba,
          authenticatedFetch: apiPrueba
        }
      );
    });

    const reparto = page.locator(
      "#grukFinIngresoReparto"
    );

    const sync = page.locator(
      "#grukFinSyncActualizar"
    );

    async function pendientes() {
      return page.evaluate(() =>
        GRUKMovilidadFinanzasOffline.listPending({
          context: scopePrueba,
          isSessionCurrent: () => true
        })
      );
    }

    async function esperarPendientes(cantidad) {
      await page.waitForFunction(async cantidad => {
        const datos =
          await GRUKMovilidadFinanzasOffline.listPending({
            context: scopePrueba,
            isSessionCurrent: () => true
          });

        return datos.length === cantidad;
      }, cantidad, { timeout: 10000 });
    }

    async function capturarIngreso(descripcion) {
      const form = page.locator("#grukFinIngresoForm");

      await form.locator('[name="monto"]').fill("100000");

      await form.locator('[name="tipo"]').selectOption("viaje");

      await form.locator('[name="descripcion"]').fill(
        descripcion
      );

      await form.evaluate(f =>
        f.dispatchEvent(new Event("submit", {
          bubbles: true,
          cancelable: true
        }))
      );

      await esperarPendientes(1);
    }

    async function sincronizar({
      requiereEnvio = true
    } = {}) {
      const anterior = await page.evaluate(() => ({
        intentos: window.intentos,
        sesiones: window.solicitudesSesion
      }));

      await sync.click();

      if (requiereEnvio) {
        await page.waitForFunction(
          anterior => window.intentos > anterior,
          anterior.intentos,
          { timeout: 10000 }
        );
      }

      await page.waitForFunction(() =>
        !document.getElementById(
          "grukFinSyncActualizar"
        ).disabled
      );

      const diagnostico = await page.evaluate(() => ({
        errores: window.erroresServidor,
        intentos: window.intentos,
        registros: window.registros.size,
        estado: document.getElementById(
          "grukFinSyncEstado"
        ).textContent
      }));

      assert.deepEqual(
        diagnostico.errores,
        [],
        "ERROR INTERNO DEL SERVIDOR SIMULADO"
      );

      console.log(
        "EVIDENCIA_SYNC",
        JSON.stringify(diagnostico)
      );

      return diagnostico;
    }

    async function modo(valor) {
      await page.evaluate(valor => {
        window.modoServidor = valor;
      }, valor);
    }

    await t.test("01. Reparto inicial vacío", async () => {
      assert.equal(
        await reparto.locator(":scope > *").count(),
        0
      );
    });

    await t.test("02. Ingreso offline no genera reparto confirmado", async () => {
      await capturarIngreso("Ingreso sin conexion");

      assert.equal((await pendientes()).length, 1);

      assert.equal(
        await reparto.locator(":scope > *").count(),
        0
      );
    });

    await t.test("03. Servidor no disponible conserva el ingreso", async () => {
      await modo("NO_DISPONIBLE");

      const anterior = await page.evaluate(
        () => window.intentos
      );

      await entorno.setOffline(false);

      await page.waitForFunction(
        anterior => window.intentos > anterior,
        anterior,
        { timeout: 10000 }
      );

      await page.waitForFunction(() =>
        !document.getElementById(
          "grukFinSyncActualizar"
        ).disabled
      );

      await sincronizar();

      assert.equal((await pendientes()).length, 1);

      assert.equal(
        await reparto.locator(":scope > *").count(),
        0
      );
    });

    await t.test("04. Hash inválido no genera confirmación visual", async () => {
      await modo("HASH_INVALIDO");

      await sincronizar();

      assert.equal((await pendientes()).length, 1);

      assert.equal(
        await reparto.locator(":scope > *").count(),
        0
      );
    });

    await t.test("05. Ganancia inferior al 10% rechazada", async () => {
      await modo("GANANCIA_INVALIDA");

      await sincronizar();

      assert.equal((await pendientes()).length, 1);

      assert.equal(
        await reparto.locator(":scope > *").count(),
        0
      );
    });

    await t.test("06. Empresa incorrecta rechazada", async () => {
      await modo("EMPRESA_INVALIDA");

      await sincronizar();

      assert.equal((await pendientes()).length, 1);

      assert.equal(
        await reparto.locator(":scope > *").count(),
        0
      );
    });

    await t.test("07. Confirmación válida recupera el reparto", async () => {
      await modo("CORRECTO");

      await sincronizar();

      await esperarPendientes(0);

      assert.equal(
        await page.evaluate(() => registros.size),
        1,
        "COLA VACIA SIN REGISTRO EN EL SERVIDOR"
      );

      await reparto.getByText(
        "Ganancia protegida (prioridad 1)",
        { exact: true }
      ).waitFor();

      const texto = await reparto.innerText();

      for (const etiqueta of [
        "Ingreso confirmado",
        "Ganancia protegida",
        "Compensación al propietario",
        "Reserva para impuestos",
        "Gastos de operación"
      ]) {
        assert.ok(texto.includes(etiqueta), etiqueta);
      }

      assert.match(
        texto,
        /No representa transferencias bancarias/
      );
    });

    await t.test("08. Importes visuales exactos", async () => {
      const texto = await reparto.innerText();

      const normalizado = texto.replace(/\D/g, " ");

      for (const importe of [
        "100000",
        "10000",
        "6000",
        "78000"
      ]) {
        const patron = importe
          .split("")
          .join("\\s*");

        assert.match(
          normalizado,
          new RegExp("\\b" + patron + "\\b")
        );
      }
    });

    await t.test("09. Reintentos no duplican el ingreso", async () => {
      assert.equal(
        await page.evaluate(() => registros.size),
        1
      );

      await sincronizar({
        requiereEnvio: false
      });

      assert.equal(
        await page.evaluate(() => registros.size),
        1
      );

      assert.equal((await pendientes()).length, 0);
    });

    await t.test("10. Distribución histórica no se recalcula", async () => {
      const anterior = await reparto.innerText();

      await page.evaluate(() => {
        window.repartoPrueba = {
          gananciaMinor: 2000000,
          compensacionDuenoMinor: 400000,
          impuestosMinor: 600000,
          operacionMinor: 7000000
        };
      });

      assert.notEqual(
        anterior.trim(),
        "",
        "NO EXISTE REPARTO HISTORICO PARA COMPARAR"
      );

      await sincronizar({
        requiereEnvio: false
      });

      assert.equal(
        await reparto.innerText(),
        anterior
      );
    });

    await t.test("11. Nuevo ingreso admite reparto adaptativo", async () => {
      await entorno.setOffline(true);

      await capturarIngreso("Segundo ingreso");

      const anterior = await page.evaluate(
        () => window.intentos
      );

      await entorno.setOffline(false);

      await page.waitForFunction(
        anterior => window.intentos > anterior,
        anterior,
        { timeout: 10000 }
      );

      await esperarPendientes(0);

      await page.waitForFunction(() => {
        const texto = document.getElementById(
          "grukFinIngresoReparto"
        ).innerText;

        return /20[.\\s,]?000/.test(texto);
      }, null, { timeout: 10000 });

      const texto = await reparto.innerText();

      assert.match(texto, /20[.\s,]?000/);
      assert.match(texto, /70[.\s,]?000/);

      assert.equal(
        await page.evaluate(() => registros.size),
        2
      );
    });

    await t.test("12. Historial del primer ingreso permanece intacto", async () => {
      const datos = await page.evaluate(() =>
        Array.from(registros.values())
      );

      assert.equal(
        datos[0].distribucion.gananciaMinor,
        1000000
      );

      assert.equal(
        datos[1].distribucion.gananciaMinor,
        2000000
      );
    });

    await entorno.close();

  } finally {
    await browser.close();
  }
});
