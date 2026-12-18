"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const os = require("node:os");
const { chromium } = require("playwright");

const {
  buildOperationIdentity
} = require(
  "../../core/offline/offlineMovilidadIdentity.contract"
);

const ROOT = path.resolve(__dirname, "../..");

const context = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

test("Ciclo financiero offline real en Chromium", async t => {
  const directorio = await fs.mkdtemp(
    path.join(os.tmpdir(), "gruk-finanzas-browser-")
  );

  const servidor = new Map();

  let navegador;
  let pagina;
  let modo = "NORMAL";
  let solicitudes = 0;
  let persistencias = 0;

  async function abrir() {
    navegador = await chromium.launchPersistentContext(
      directorio,
      { headless: true }
    );

    await navegador.route(
      "https://gruk-finanzas.test/**",
      async route => {
        const request = route.request();

        if (request.method() === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "text/html",
            body: "<html><body>GRUK TEST</body></html>"
          });
        }

        solicitudes++;

        const url = new URL(request.url());

        const ingreso =
          url.pathname === "/api/movilidad/finanzas/ingresos";

        const gasto =
          url.pathname === "/api/movilidad/finanzas/gastos";

        if (!ingreso && !gasto) {
          return route.fulfill({
            status: 404,
            body: "{}"
          });
        }

        if (modo === "NO_AUTORIZADO") {
          return route.fulfill({
            status: 403,
            body: "{}"
          });
        }

        if (modo === "SERVIDOR_CAIDO") {
          return route.fulfill({
            status: 503,
            body: "{}"
          });
        }

        if (modo === "CONFLICTO") {
          return route.fulfill({
            status: 409,
            body: "{}"
          });
        }

        const eventId =
          request.headers()["idempotency-key"];

        const payload = request.postDataJSON();

        const identidad = buildOperationIdentity({
          context,
          eventId,
          payload
        });

        const clave =
          url.pathname + ":" + identidad.operationKey;

        let registro = servidor.get(clave);

        const replayed = Boolean(registro);

        if (
          registro &&
          registro.payloadHash !== identidad.payloadHash
        ) {
          return route.fulfill({
            status: 409,
            body: "{}"
          });
        }

        if (!registro) {
          registro = {
            _id: identidad.operationKey.slice(0, 24),
            empresaId: context.empresaId,
            sedeId: context.sedeId,
            usuarioId: context.actorId,
            moneda: "COP",
            ...payload,
            operationKey: identidad.operationKey,
            payloadHash: identidad.payloadHash
          };

          if (ingreso) {
            const total = payload.montoMinor;

            const ganancia = Math.ceil(total * 0.10);
            const dueno = Math.round(total * 0.06);
            const impuestos = Math.round(total * 0.06);

            registro.distribucion = {
              gananciaMinor: ganancia,
              compensacionDuenoMinor: dueno,
              impuestosMinor: impuestos,
              operacionMinor:
                total - ganancia - dueno - impuestos
            };
          }

          servidor.set(clave, registro);
          persistencias++;
        }

        if (modo === "RESPUESTA_PERDIDA") {
          return route.abort("failed");
        }

        const respuesta = structuredClone(registro);

        if (modo === "HASH_ALTERADO") {
          respuesta.operationKey = "f".repeat(64);
        }

        if (modo === "IMPORTE_ALTERADO") {
          const campo = ingreso
            ? "montoMinor"
            : "valorMinor";

          respuesta[campo]++;
        }

        return route.fulfill({
          status: replayed ? 200 : 201,
          contentType: "application/json",
          body: JSON.stringify({
            ok: true,
            replayed,
            [ingreso ? "ingreso" : "gasto"]: respuesta
          })
        });
      }
    );

    pagina = navegador.pages()[0] ||
      await navegador.newPage();

    await pagina.goto("https://gruk-finanzas.test/");

    for (const archivo of [
      "gruk-movilidad-outbox.js",
      "gruk-movilidad-finanzas-offline.js",
      "gruk-movilidad-finanzas-transport.js",
      "gruk-movilidad-finanzas-sync.js"
    ]) {
      await pagina.addScriptTag({
        path: path.join(ROOT, "public/js", archivo)
      });
    }

    await pagina.evaluate(context => {
      window.grukSesionPrueba = true;

      window.grukSyncPrueba =
        GRUKMovilidadFinanzasSync.crearSincronizador({
          context,
          isSessionCurrent: () =>
            window.grukSesionPrueba === true,
          isOnline: () => navigator.onLine,
          authenticatedFetch: (...args) =>
            fetch(...args)
        });
    }, context);
  }

  async function registrar(tipo = "INGRESO") {
    return pagina.evaluate(
      ({ context, tipo }) =>
        GRUKMovilidadFinanzasOffline.enqueue({
          context,
          tipo,
          payload: tipo === "INGRESO"
            ? {
                montoMinor: 10000000,
                tipo: "viaje",
                descripcion: "Servicio de prueba"
              }
            : {
                valorMinor: 500000,
                categoria: "combustible",
                descripcion: "Gasolina"
              },
          isSessionCurrent: () => true
        }),
      { context, tipo }
    );
  }

  async function listar(scope = context) {
    return pagina.evaluate(context =>
      GRUKMovilidadFinanzasOffline.listPending({
        context,
        isSessionCurrent: () => true
      }),
      scope
    );
  }

  async function sincronizar() {
    return pagina.evaluate(() =>
      window.grukSyncPrueba.sincronizar()
    );
  }

  try {
    await abrir();

    await t.test("01. Ingreso confirmado y eliminado", async () => {
      await registrar();

      assert.equal((await listar()).length, 1);

      const r = await sincronizar();

      assert.equal(r.confirmadas, 1);
      assert.equal((await listar()).length, 0);
      assert.equal(persistencias, 1);
    });

    await t.test("02. Gasto confirmado y eliminado", async () => {
      await registrar("GASTO");

      const r = await sincronizar();

      assert.equal(r.confirmadas, 1);
      assert.equal((await listar()).length, 0);
      assert.equal(persistencias, 2);
    });

    await t.test("03. Respuesta perdida conserva operación", async () => {
      const o = await registrar();

      modo = "RESPUESTA_PERDIDA";

      const r = await sincronizar();

      assert.equal(r.confirmadas, 0);
      assert.equal(persistencias, 3);

      const pendientes = await listar();

      assert.equal(pendientes.length, 1);
      assert.equal(pendientes[0].eventId, o.eventId);
    });

    await t.test("04. Reinicio completo del navegador", async () => {
      const antes = await listar();

      await navegador.close();
      navegador = null;

      await abrir();

      const despues = await listar();

      assert.deepEqual(despues, antes);
    });

    await t.test("05. Recuperación sin duplicar registro", async () => {
      modo = "NORMAL";

      const r = await sincronizar();

      assert.equal(r.confirmadas, 1);
      assert.equal(persistencias, 3);
      assert.equal((await listar()).length, 0);
    });

    await t.test("06. Captura sin conexión", async () => {
      await navegador.setOffline(true);

      try {
        const antes = solicitudes;

        await registrar();

        const r = await sincronizar();

        assert.equal(r.estado, "OFFLINE");
        assert.equal(solicitudes, antes);
        assert.equal((await listar()).length, 1);
      } finally {
        await navegador.setOffline(false);
      }
    });

    await t.test("07. Reconexión sincroniza pendiente", async () => {
      const r = await sincronizar();

      assert.equal(r.confirmadas, 1);
      assert.equal((await listar()).length, 0);
    });

    await t.test("08. Hash alterado no elimina registro", async () => {
      await registrar();

      modo = "HASH_ALTERADO";

      const r = await sincronizar();

      assert.equal(r.confirmadas, 0);
      assert.equal(r.revision, 1);
      assert.equal((await listar()).length, 1);
    });

    await t.test("09. Importe alterado no elimina registro", async () => {
      modo = "IMPORTE_ALTERADO";

      const r = await sincronizar();

      assert.equal(r.confirmadas, 0);
      assert.equal((await listar()).length, 1);
    });

    await t.test("10. Recibo correcto permite recuperación", async () => {
      modo = "NORMAL";

      const antes = persistencias;

      const r = await sincronizar();

      assert.equal(r.confirmadas, 1);
      assert.equal(persistencias, antes);
      assert.equal((await listar()).length, 0);
    });

    await t.test("11. HTTP 403 conserva pendiente", async () => {
      await registrar();

      modo = "NO_AUTORIZADO";

      const r = await sincronizar();

      assert.equal(r.estado, "SESSION_BLOCKED");
      assert.equal((await listar()).length, 1);
    });

    await t.test("12. HTTP 503 conserva pendiente", async () => {
      modo = "SERVIDOR_CAIDO";

      const r = await sincronizar();

      assert.equal(r.estado, "PENDING_RETRY");
      assert.equal((await listar()).length, 1);
    });

    await t.test("13. HTTP 409 exige revisión", async () => {
      modo = "CONFLICTO";

      const r = await sincronizar();

      assert.equal(r.revision, 1);
      assert.equal(r.confirmadas, 0);
      assert.equal((await listar()).length, 1);
    });

    await t.test("14. Sesión revocada impide envío", async () => {
      modo = "NORMAL";

      const antes = solicitudes;

      await pagina.evaluate(() => {
        window.grukSesionPrueba = false;
      });

      const r = await sincronizar();

      assert.equal(r.estado, "SESSION_BLOCKED");
      assert.equal(solicitudes, antes);
      assert.equal((await listar()).length, 1);

      await pagina.evaluate(() => {
        window.grukSesionPrueba = true;
      });
    });

    await t.test("15. Aislamiento real de empresa", async () => {
      assert.equal((await listar({
        ...context,
        empresaId: "d".repeat(24)
      })).length, 0);
    });

    await t.test("16. Aislamiento real de sede", async () => {
      assert.equal((await listar({
        ...context,
        sedeId: "d".repeat(24)
      })).length, 0);
    });

    await t.test("17. Aislamiento real de usuario", async () => {
      assert.equal((await listar({
        ...context,
        actorId: "d".repeat(24)
      })).length, 0);
    });

    await t.test("18. Confirmación falsa no elimina", async () => {
      const operation = (await listar())[0];

      await assert.rejects(
        pagina.evaluate(
          ({ context, operation }) =>
            GRUKMovilidadFinanzasOffline.confirmarPendiente({
              context,
              operation,
              receipt: {
                status: "SERVER_CONFIRMED",
                serverConfirmed: true,
                eventId: operation.eventId,
                registroId: "d".repeat(24),
                operationKey: "f".repeat(64),
                payloadHash: "f".repeat(64)
              },
              isSessionCurrent: () => true
            }),
          { context, operation }
        )
      );

      assert.equal((await listar()).length, 1);
    });

    await t.test("19. Veinte sincronizaciones concurrentes", async () => {
      const antes = solicitudes;

      const resultados = await pagina.evaluate(() =>
        Promise.all(
          Array.from({ length: 20 }, () =>
            window.grukSyncPrueba.sincronizar()
          )
        )
      );

      assert.equal(solicitudes - antes, 1);

      assert.ok(
        resultados.every(r => r.confirmadas === 1)
      );

      assert.equal((await listar()).length, 0);
    });

    await t.test("20. Cola vacía no genera solicitudes", async () => {
      const antes = solicitudes;

      const r = await sincronizar();

      assert.equal(r.examinadas, 0);
      assert.equal(solicitudes, antes);
    });

  } finally {
    if (navegador) {
      await navegador.close();
    }

    await fs.rm(directorio, {
      recursive: true,
      force: true
    });
  }
});
