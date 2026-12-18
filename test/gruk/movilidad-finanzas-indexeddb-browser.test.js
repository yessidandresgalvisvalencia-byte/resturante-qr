"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "../..");

const context = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

test("Persistencia financiera real en Chromium", async t => {
  const browser = await chromium.launch({
    headless: true
  });

  try {
    const browserContext = await browser.newContext();

    await browserContext.route(
      "https://gruk-finanzas.test/**",
      route => route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<html><body>GRUK TEST</body></html>"
      })
    );

    async function abrirPagina() {
      const page = await browserContext.newPage();

      await page.goto("https://gruk-finanzas.test/");

      for (const archivo of [
        "gruk-movilidad-outbox.js",
        "gruk-movilidad-finanzas-offline.js"
      ]) {
        await page.addScriptTag({
          path: path.join(ROOT, "public/js", archivo)
        });
      }

      return page;
    }

    let page = await abrirPagina();

    async function listar(scope = context) {
      return page.evaluate(context => {
        return GRUKMovilidadFinanzasOffline.listPending({
          context,
          isSessionCurrent: () => true
        });
      }, scope);
    }

    async function registrar(tipo, payload) {
      return page.evaluate(
        ({ context, tipo, payload }) =>
          GRUKMovilidadFinanzasOffline.enqueue({
            context,
            tipo,
            payload,
            isSessionCurrent: () => true
          }),
        { context, tipo, payload }
      );
    }

    let ingreso;
    let gasto;

    await t.test("01. Ingreso persistido realmente", async () => {
      ingreso = await registrar("INGRESO", {
        montoMinor: 10000000,
        tipo: "viaje",
        descripcion: "Servicio"
      });

      const registros = await listar();

      assert.equal(registros.length, 1);
      assert.equal(registros[0].eventId, ingreso.eventId);
      assert.equal(registros[0].serverConfirmed, false);
    });

    await t.test("02. Gasto persistido realmente", async () => {
      gasto = await registrar("GASTO", {
        valorMinor: 500000,
        categoria: "combustible",
        descripcion: "Gasolina"
      });

      const registros = await listar();

      assert.equal(registros.length, 2);
      assert.ok(registros.some(
        r => r.eventId === gasto.eventId
      ));
    });

    await t.test("03. Persiste tras cerrar la página", async () => {
      await page.close();

      page = await abrirPagina();

      const registros = await listar();

      assert.equal(registros.length, 2);

      const recuperado = registros.find(
        r => r.eventId === ingreso.eventId
      );

      assert.deepEqual(
        recuperado.payload,
        ingreso.payload
      );
    });

    await t.test("04. Aislamiento entre empresas", async () => {
      const registros = await listar({
        ...context,
        empresaId: "d".repeat(24)
      });

      assert.equal(registros.length, 0);
    });

    await t.test("05. Aislamiento entre sedes", async () => {
      const registros = await listar({
        ...context,
        sedeId: "d".repeat(24)
      });

      assert.equal(registros.length, 0);
    });

    await t.test("06. Aislamiento entre usuarios", async () => {
      const registros = await listar({
        ...context,
        actorId: "d".repeat(24)
      });

      assert.equal(registros.length, 0);
    });

    await t.test("07. Reintento local sin duplicación", async () => {
      const resultado = await page.evaluate(
        ({ context, operation }) =>
          GRUKMovilidadFinanzasOffline.guardarPendiente({
            context,
            operation,
            isSessionCurrent: () => true
          }),
        { context, operation: ingreso }
      );

      assert.equal(resultado.localCommitted, true);
      assert.equal((await listar()).length, 2);
    });

    await t.test("08. Conflicto de importe rechazado", async () => {
      await assert.rejects(
        page.evaluate(
          ({ context, operation }) =>
            GRUKMovilidadFinanzasOffline.guardarPendiente({
              context,
              operation: {
                ...operation,
                payload: {
                  ...operation.payload,
                  montoMinor: 99999999
                }
              },
              isSessionCurrent: () => true
            }),
          { context, operation: ingreso }
        )
      );

      const registros = await listar();

      assert.equal(
        registros.find(
          r => r.eventId === ingreso.eventId
        ).payload.montoMinor,
        ingreso.payload.montoMinor
      );
    });

    await t.test("09. Sesión cerrada bloquea lectura", async () => {
      await assert.rejects(
        page.evaluate(context =>
          GRUKMovilidadFinanzasOffline.listPending({
            context,
            isSessionCurrent: () => false
          }),
          context
        )
      );
    });

    await t.test("10. Sesión cerrada bloquea escritura", async () => {
      await assert.rejects(
        page.evaluate(
          ({ context, operation }) =>
            GRUKMovilidadFinanzasOffline.guardarPendiente({
              context,
              operation,
              isSessionCurrent: () => false
            }),
          { context, operation: ingreso }
        )
      );

      assert.equal((await listar()).length, 2);
    });

    await t.test("11. Reintentos concurrentes", async () => {
      await page.evaluate(
        ({ context, operation }) =>
          Promise.all(
            Array.from({ length: 20 }, () =>
              GRUKMovilidadFinanzasOffline.guardarPendiente({
                context,
                operation,
                isSessionCurrent: () => true
              })
            )
          ),
        { context, operation: ingreso }
      );

      assert.equal((await listar()).length, 2);
    });

    await t.test("12. Captura real sin conexión", async () => {
      await browserContext.setOffline(true);

      try {
        const nuevo = await registrar("INGRESO", {
          montoMinor: 250000,
          tipo: "viaje",
          descripcion: "Captura offline"
        });

        assert.equal(nuevo.serverConfirmed, false);

        assert.ok(
          (await listar()).some(
            r => r.eventId === nuevo.eventId
          )
        );
      } finally {
        await browserContext.setOffline(false);
      }
    });

    await t.test("13. Límite de lectura controlado", async () => {
      const registros = await page.evaluate(context =>
        GRUKMovilidadFinanzasOffline.listPending({
          context,
          limit: 1,
          isSessionCurrent: () => true
        }),
        context
      );

      assert.equal(registros.length, 1);
    });

    await t.test("14. No permite almacenar cobros", async () => {
      await assert.rejects(
        registrar("COBRO", {
          montoMinor: 100000,
          tipo: "viaje",
          descripcion: ""
        })
      );

      assert.equal((await listar()).length, 3);
    });

    await t.test("15. Almacén vehicular intacto", async () => {
      const nombres = await page.evaluate(async () => {
        return (await indexedDB.databases())
          .map(db => db.name);
      });

      assert.ok(
        nombres.includes(
          "gruk-movilidad-finanzas-offline-v1"
        )
      );

      assert.ok(
        !nombres.includes(
          "gruk-movilidad-offline-v1"
        )
      );
    });

    await browserContext.close();

  } finally {
    await browser.close();
  }
});
