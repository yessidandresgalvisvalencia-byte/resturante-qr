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

const context = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

test("Captura financiera integrada en Chromium", async t => {
  const browser = await chromium.launch({
    headless: true
  });

  try {
    const entorno = await browser.newContext();

    await entorno.route(
      "https://gruk-captura.test/**",
      route => route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<html><body><main id='prueba'></main></body></html>"
      })
    );

    const page = await entorno.newPage();

    await page.goto("https://gruk-captura.test/");

    await page.evaluate(html => {
      document.getElementById("prueba").innerHTML = html;

      window.sesionPrueba = true;
      window.solicitudesFinancieras = 0;

      window.grukFetch = async (url, opciones = {}) => {
        if (opciones.method === "POST") {
          window.solicitudesFinancieras++;
        }

        return new Response(
          JSON.stringify({
            ok: false,
            codigo: "ENTORNO_PRUEBA"
          }),
          {
            status: 503,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );
      };
    }, HTML);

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

    await entorno.setOffline(true);

    await page.evaluate(context => {
      window.inicializarFinanzasMovilidadGRUK(
        document.getElementById("prueba"),
        {
          context,
          isSessionCurrent: () =>
            window.sesionPrueba === true,

          authenticatedFetch: async () => {
            window.solicitudesFinancieras++;

            throw Error("NO_DEBE_ENVIARSE_OFFLINE");
          }
        }
      );
    }, context);

    async function listar(scope = context) {
      return page.evaluate(context =>
        GRUKMovilidadFinanzasOffline.listPending({
          context,
          isSessionCurrent: () => true
        }),
        scope
      );
    }

    async function enviar(tipo, valor, descripcion, doble = false) {
      await page.evaluate(
        ({ tipo, valor, descripcion, doble }) => {
          const campo = tipo === "INGRESO"
            ? "monto"
            : "valor";

          const selector = tipo === "INGRESO"
            ? "tipo"
            : "categoria";

          const form = Array.from(
            document.querySelectorAll("form")
          ).find(f =>
            f.elements.namedItem(campo) &&
            f.elements.namedItem(selector) &&
            f.elements.namedItem("descripcion")
          );

          if (!form) {
            throw Error("FORMULARIO_NO_ENCONTRADO_" + tipo);
          }

          form.elements[campo].value = String(valor);

          form.elements[selector].value =
            tipo === "INGRESO"
              ? "viaje"
              : "combustible";

          form.elements.descripcion.value = descripcion;

          form.dispatchEvent(new Event("submit", {
            bubbles: true,
            cancelable: true
          }));

          if (doble) {
            form.dispatchEvent(new Event("submit", {
              bubbles: true,
              cancelable: true
            }));
          }
        },
        { tipo, valor, descripcion, doble }
      );
    }

    async function esperarCantidad(cantidad) {
      await page.waitForFunction(
        async ({ context, cantidad }) => {
          const pendientes =
            await GRUKMovilidadFinanzasOffline.listPending({
              context,
              isSessionCurrent: () => true
            });

          return pendientes.length === cantidad;
        },
        { context, cantidad },
        { timeout: 10000 }
      );
    }

    async function esperarFormularioLibre(tipo) {
      await page.waitForFunction(tipo => {
        const campo = tipo === "INGRESO"
          ? "monto"
          : "valor";

        const selector = tipo === "INGRESO"
          ? "tipo"
          : "categoria";

        const form = Array.from(
          document.querySelectorAll("form")
        ).find(f =>
          f.elements.namedItem(campo) &&
          f.elements.namedItem(selector) &&
          f.elements.namedItem("descripcion")
        );

        return Boolean(
          form && !form.elements[campo].disabled
        );
      }, tipo);
    }

    await t.test("01. Cola inicial vacía", async () => {
      assert.equal((await listar()).length, 0);
    });

    await t.test("02. Ingreso real sin internet", async () => {
      await enviar(
        "INGRESO",
        50000,
        "Servicio de mensajeria"
      );

      await esperarCantidad(1);
      await esperarFormularioLibre("INGRESO");

      const [op] = await listar();

      assert.equal(op.tipo, "INGRESO");
      assert.equal(op.payload.montoMinor, 5000000);
      assert.equal(op.payload.tipo, "viaje");
      assert.equal(op.syncStatus, "pending");
      assert.equal(op.serverConfirmed, false);
    });

    await t.test("03. Gasto real sin internet", async () => {
      await enviar(
        "GASTO",
        15000,
        "Combustible"
      );

      await esperarCantidad(2);
      await esperarFormularioLibre("GASTO");

      const op = (await listar()).find(
        x => x.tipo === "GASTO"
      );

      assert.ok(op);
      assert.equal(op.payload.valorMinor, 1500000);
      assert.equal(op.payload.categoria, "combustible");
      assert.equal(op.serverConfirmed, false);
    });

    await t.test("04. Identidad empresarial conservada", async () => {
      for (const op of await listar()) {
        assert.equal(op.empresaId, context.empresaId);
        assert.equal(op.sedeId, context.sedeId);
        assert.equal(op.actorId, context.actorId);
      }
    });

    await t.test("05. Ninguna petición financiera offline", async () => {
      assert.equal(
        await page.evaluate(
          () => window.solicitudesFinancieras
        ),
        0
      );
    });

    await t.test("06. Doble envío no duplica ingresos", async () => {
      await enviar(
        "INGRESO",
        30000,
        "Control doble envio",
        true
      );

      await esperarCantidad(3);
      await esperarFormularioLibre("INGRESO");

      const operaciones = await listar();

      assert.equal(
        operaciones.filter(op =>
          op.payload.descripcion === "Control doble envio"
        ).length,
        1
      );
    });

    await t.test("07. Descripción de 300 caracteres", async () => {
      const descripcion = "a".repeat(300);

      await enviar("GASTO", 5000, descripcion);

      await esperarCantidad(4);
      await esperarFormularioLibre("GASTO");

      assert.ok(
        (await listar()).some(
          op => op.payload.descripcion === descripcion
        )
      );
    });

    await t.test("08. Importe cero rechazado", async () => {
      await enviar("INGRESO", 0, "Importe invalido");

      await esperarFormularioLibre("INGRESO");

      assert.equal((await listar()).length, 4);
    });

    await t.test("09. Importe negativo rechazado", async () => {
      await enviar("GASTO", -1000, "Importe invalido");

      await esperarFormularioLibre("GASTO");

      assert.equal((await listar()).length, 4);
    });

    await t.test("10. Aislamiento entre empresas", async () => {
      assert.equal((await listar({
        ...context,
        empresaId: "d".repeat(24)
      })).length, 0);
    });

    await t.test("11. Aislamiento entre sedes", async () => {
      assert.equal((await listar({
        ...context,
        sedeId: "d".repeat(24)
      })).length, 0);
    });

    await t.test("12. Aislamiento entre usuarios", async () => {
      assert.equal((await listar({
        ...context,
        actorId: "d".repeat(24)
      })).length, 0);
    });

    await t.test("13. Referencias únicas", async () => {
      const operaciones = await listar();

      assert.equal(
        new Set(
          operaciones.map(op => op.eventId)
        ).size,
        operaciones.length
      );
    });

    await t.test("14. Sesión revocada impide nuevas capturas", async () => {
      await page.evaluate(() => {
        window.sesionPrueba = false;
      });

      await enviar(
        "INGRESO",
        20000,
        "Sesion revocada"
      );

      await esperarFormularioLibre("INGRESO");

      assert.equal((await listar()).length, 4);
    });

    await t.test("15. Registros anteriores permanecen pendientes", async () => {
      const operaciones = await listar();

      assert.equal(operaciones.length, 4);

      for (const op of operaciones) {
        assert.equal(op.syncStatus, "pending");
        assert.equal(op.serverConfirmed, false);
      }
    });

    await entorno.close();

  } finally {
    await browser.close();
  }
});
