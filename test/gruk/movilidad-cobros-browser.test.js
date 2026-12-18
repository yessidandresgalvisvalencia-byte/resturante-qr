"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const id = "a".repeat(24);

test("GRUK: controles de cobro en Chromium", async t => {
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage();

    await page.setContent(
      fs.readFileSync(
        path.join(root, "public/modulos/movilidad.html"),
        "utf8"
      )
    );

    await page.evaluate(id => {
      window.solicitudesCobro = [];

      window.grukFetch = async (url, opciones) => {
        let datos = { ok: false, error: "Sin datos de prueba" };
        let status = 404;

        if (url.endsWith("/ingresos?limit=100")) {
          status = 200;
          datos = {
            ok: true,
            ingresos: [
              {
                _id: id,
                tipo: "viaje",
                montoMinor: 1000000,
                descripcion: "Domicilio de prueba"
              },
              {
                _id: "b".repeat(24),
                tipo: "propina",
                montoMinor: 50000
              },
              {
                _id: "c".repeat(24),
                tipo: "viaje",
                montoMinor: 200000,
                vinculoContable: {
                  ventaId: "d".repeat(24)
                }
              }
            ]
          };
        }

        if (url.endsWith("/ingresos/confirmar-cobro")) {
          window.solicitudesCobro.push(
            JSON.parse(opciones.body)
          );

          status = 201;

          datos = {
            ok: true,
            naturaleza: "COBRO_CENTRAL_DECLARADO",
            replayed: false,
            cobro: {
              estado: "COBRO_REGISTRADO",
              ingresoId: id,
              montoMinor: 1000000,
              moneda: "COP",
              ventaId: "e".repeat(24),
              movimientoId: "f".repeat(24),
              asignacion: "SIN_ASIGNAR"
            }
          };
        }

        return new Response(JSON.stringify(datos), {
          status,
          headers: {
            "Content-Type": "application/json"
          }
        });
      };
    }, id);

    await page.addScriptTag({
      path: path.join(
        root,
        "public/js/gruk-movilidad-finanzas.js"
      )
    });

    await page.evaluate(() => {
      window.inicializarFinanzasMovilidadGRUK(document);
    });

    const form = page.locator("#grukFinCobroForm");
    const boton = page.locator("#grukFinCobroConfirmar");
    const estado = page.locator("#grukFinCobroEstado");

    const solicitudes = () =>
      page.evaluate(() => window.solicitudesCobro.length);

    const enviar = () =>
      form.evaluate(f => f.dispatchEvent(
        new Event("submit", {
          bubbles: true,
          cancelable: true
        })
      ));

    await t.test("01. Confirmación inicialmente bloqueada", async () => {
      assert.equal(await boton.isDisabled(), true);
    });

    await t.test("02. Consulta de ingresos", async () => {
      await page.locator("#grukFinCobrosActualizar").click();

      await form.locator(`option[value="${id}"]`)
        .waitFor({ state: "attached" });

      assert.equal(
        await form.locator('[name="ingresoId"] option').count(),
        2
      );
    });

    await t.test("03. Selección del ingreso", async () => {
      await form.locator('[name="ingresoId"]').selectOption(id);

      assert.match(
        await page.locator("#grukFinCobroImporte").innerText(),
        /Importe registrado/
      );
    });

    await t.test("04. Método efectivo", async () => {
      await form.locator('[name="metodo"]').selectOption("efectivo");

      assert.equal(
        await form.locator('[name="recibido"]').isEnabled(),
        true
      );
    });

    await t.test("05. Rechazo sin confirmación explícita", async () => {
      await form.locator('[name="recibido"]').fill("10000");
      await enviar();
      assert.equal(await solicitudes(), 0);
    });

    await t.test("06. Rechazo de efectivo insuficiente", async () => {
      await form.locator('[name="confirmacionCobro"]').check();
      await form.locator('[name="recibido"]').fill("9999");
      await enviar();
      assert.equal(await solicitudes(), 0);
      assert.match(await estado.innerText(), /no cubre/);
    });

    await t.test("07. Bloqueo sin conexión", async () => {
      await page.evaluate(() => {
        Object.defineProperty(navigator, "onLine", {
          configurable: true,
          value: false
        });
      });

      await enviar();

      assert.equal(await solicitudes(), 0);
      assert.match(await estado.innerText(), /sin conexión/);

      await page.evaluate(() => {
        delete navigator.onLine;
      });
    });

    await t.test("08. Confirmación válida y doble envío", async () => {
      await form.locator('[name="recibido"]').fill("10000");
      await form.locator('[name="confirmacionCobro"]').check();

      await form.evaluate(f => {
        for (let i = 0; i < 2; i++) {
          f.dispatchEvent(new Event("submit", {
            bubbles: true,
            cancelable: true
          }));
        }
      });

      await page.waitForFunction(() =>
        document.querySelector("#grukFinCobroEstado")
          .textContent.includes("contabilidad central")
      );

      assert.equal(await solicitudes(), 1);
    });

    await t.test("09. Contrato exacto enviado al servidor", async () => {
      const cuerpos = await page.evaluate(
        () => window.solicitudesCobro
      );

      assert.deepEqual(cuerpos[0], {
        ingresoId: id,
        metodo: "efectivo",
        confirmacionCobro: true,
        recibido: "10000"
      });
    });

    await t.test("10. Cuenta pendiente de asignación", async () => {
      assert.match(
        await estado.innerText(),
        /Pendiente de asignación/
      );
    });

    await t.test("11. Retiro del ingreso confirmado", async () => {
      assert.equal(
        await form.locator(`option[value="${id}"]`).count(),
        0
      );

      assert.equal(await boton.isDisabled(), true);
    });

  } finally {
    await browser.close();
  }
});
