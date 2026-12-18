"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "../..");

const scope = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

test("Coordinación financiera entre pestañas reales", async t => {
  const browser = await chromium.launch({
    headless: true
  });

  try {
    const contexto = await browser.newContext();

    await contexto.route(
      "https://gruk-finanzas.test/**",
      route => route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<html><body>GRUK TEST</body></html>"
      })
    );

    async function abrir() {
      const page = await contexto.newPage();

      await page.goto("https://gruk-finanzas.test/");

      for (const archivo of [
        "gruk-movilidad-outbox.js",
        "gruk-movilidad-finanzas-offline.js",
        "gruk-movilidad-finanzas-transport.js",
        "gruk-movilidad-finanzas-sync.js"
      ]) {
        await page.addScriptTag({
          path: path.join(ROOT, "public/js", archivo)
        });
      }

      return page;
    }

    const a = await abrir();
    const b = await abrir();

    async function preparar(page, scope) {
      await page.evaluate(context => {
        window.envios = 0;
        window.iniciado = false;
        window.sesion = true;

        window.sync = GRUKMovilidadFinanzasSync
          .crearSincronizador({
            context,
            isSessionCurrent: () => window.sesion,
            isOnline: () => true,
            authenticatedFetch: async () => {},
            storage: {
              async listPending() {
                return [{ eventId: "prueba" }];
              },
              async confirmarPendiente() {
                throw Error("NO_DEBE_ELIMINARSE");
              }
            },
            sender: async () => {
              window.envios++;
              window.iniciado = true;

              await new Promise(resolve => {
                window.liberar = resolve;
              });

              return {
                status: "PENDING_RETRY",
                serverConfirmed: false
              };
            }
          });
      }, scope);
    }

    async function iniciar(page) {
      await page.evaluate(() => {
        window.ejecucion = window.sync.sincronizar();
      });

      await page.waitForFunction(
        () => window.iniciado === true
      );
    }

    async function liberar(page) {
      return page.evaluate(async () => {
        window.liberar();
        return window.ejecucion;
      });
    }

    await t.test("01. Web Locks disponible", async () => {
      assert.equal(
        await a.evaluate(
          () => typeof navigator.locks?.request
        ),
        "function"
      );
    });

    await t.test("02. Exclusión entre pestañas", async () => {
      await preparar(a, scope);
      await preparar(b, scope);

      await iniciar(a);

      const r = await b.evaluate(
        () => window.sync.sincronizar()
      );

      assert.equal(r.estado, "SYNC_BUSY");

      assert.equal(
        await b.evaluate(() => window.envios),
        0
      );

      await liberar(a);
    });

    await t.test("03. Bloqueo liberado tras finalizar", async () => {
      await iniciar(b);

      const r = await liberar(b);

      assert.equal(r.estado, "PENDING_RETRY");

      assert.equal(
        await b.evaluate(() => window.envios),
        1
      );
    });

    await t.test("04. Empresas distintas no se bloquean", async () => {
      await preparar(a, scope);

      await preparar(b, {
        ...scope,
        empresaId: "d".repeat(24)
      });

      await iniciar(a);
      await iniciar(b);

      await Promise.all([
        liberar(a),
        liberar(b)
      ]);
    });

    await t.test("05. Sedes distintas no se bloquean", async () => {
      await preparar(a, scope);

      await preparar(b, {
        ...scope,
        sedeId: "d".repeat(24)
      });

      await iniciar(a);
      await iniciar(b);

      await Promise.all([
        liberar(a),
        liberar(b)
      ]);
    });

    await t.test("06. Usuarios distintos no se bloquean", async () => {
      await preparar(a, scope);

      await preparar(b, {
        ...scope,
        actorId: "d".repeat(24)
      });

      await iniciar(a);
      await iniciar(b);

      await Promise.all([
        liberar(a),
        liberar(b)
      ]);
    });

    await t.test("07. Revocación durante sincronización", async () => {
      await preparar(a, scope);

      await iniciar(a);

      await a.evaluate(() => {
        window.sesion = false;
      });

      const r = await liberar(a);

      assert.equal(r.estado, "SESSION_BLOCKED");
      assert.equal(r.confirmadas, 0);
    });

    await t.test("08. Cerrar pestaña libera bloqueo", async () => {
      await preparar(a, scope);
      await preparar(b, scope);

      await iniciar(a);

      await a.close();

      // Esperar la liberación real del bloqueo desde Node.
      // Evita evaluar una promesa como condición verdadera.
      const limite = Date.now() + 30000;
      let bloqueoLiberado = false;

      while (Date.now() < limite) {
        bloqueoLiberado = await b.evaluate(async () => {
          const estado = await navigator.locks.query();

          return !estado.held.some(
            lock => lock.name.startsWith(
              "gruk-finanzas-sync-v1:"
            )
          );
        });

        if (bloqueoLiberado === true) break;

        await new Promise(resolve => setTimeout(resolve, 50));
      }

      assert.equal(
        bloqueoLiberado,
        true,
        "El bloqueo debe liberarse al cerrar la pestaña"
      );

      await iniciar(b);

      const r = await liberar(b);

      assert.equal(r.estado, "PENDING_RETRY");
    });

    await contexto.close();

  } finally {
    await browser.close();
  }
});
