"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");

const {
  buildOperationIdentity
} = require("../../core/offline/offlineMovilidadIdentity.contract");

let chromium;

try {
  ({ chromium } = require("playwright"));
} catch {
  chromium = null;
}

const ROOT = path.resolve(__dirname, "../..");

const scope = Object.freeze({
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  usuarioId: "c".repeat(24),
  tipoNegocio: "servicios",
  actividadEconomica: "mensajeria_movilidad"
});

const context = {
  empresaId: scope.empresaId,
  sedeId: scope.sedeId,
  actorId: scope.usuarioId
};

test(
  "Movilidad: formulario real Chromium y sincronizacion HTTP",
  {
    timeout: 120000,
    skip: !chromium && !process.env.CI
      ? "Playwright no disponible localmente"
      : false
  },
  async t => {
    assert.ok(chromium, "Playwright obligatorio en CI");

    const read = name =>
      fs.readFile(path.join(ROOT, name), "utf8");

    const admin = await read("public/admin.js");

    const start = admin.indexOf(
      "async function inicializarVehiculosMovilidadGRUK("
    );

    const end = admin.indexOf(
      "async function inicializarModuloGRUK(",
      start
    );

    assert.ok(start >= 0 && end > start);

    const initializer = admin.slice(start, end);

    const html = await read(
      "public/modulos/movilidad.html"
    );

    const scripts = new Map();

    for (const name of [
      "outbox",
      "transport",
      "sync"
    ]) {
      scripts.set(
        `/${name}.js`,
        await read(
          `public/js/gruk-movilidad-${name}.js`
        )
      );
    }

    const bootstrap = `
      localStorage.setItem(
        "grukAuthToken",
        "isolated-test-token"
      );

      let adminReadyGRUK = true;

      const contextoEmpresaGRUK =
        Object.freeze(${JSON.stringify(scope)});

      const GRUKModuleRegistry = {
        enabled(name, value) {
          return name === "movilidad" &&
            value === contextoEmpresaGRUK;
        }
      };

      async function grukFetch(url, options = {}) {
        const headers = new Headers(options.headers);

        headers.set(
          "Authorization",
          "Bearer " +
          localStorage.getItem("grukAuthToken")
        );

        return fetch(url, {
          ...options,
          headers
        });
      }

      ${initializer}

      window.initializeTest = () =>
        inicializarVehiculosMovilidadGRUK(
          document.getElementById(
            "grukMovilidadWorkspace"
          ),
          contextoEmpresaGRUK
        );
    `;

    scripts.set("/bootstrap.js", bootstrap);

    const vehicles = new Map();
    const requests = [];

    let failureMode = null;

    function json(res, status, body) {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      });

      res.end(JSON.stringify(body));
    }

    const server = http.createServer(
      async (req, res) => {
        try {
          if (scripts.has(req.url)) {
            res.writeHead(200, {
              "Content-Type": "application/javascript"
            });

            res.end(scripts.get(req.url));
            return;
          }

          if (req.url === "/") {
            res.writeHead(200, {
              "Content-Type":
                "text/html; charset=utf-8"
            });

            res.end(
              "<!doctype html><html><body>" +
              html +
              '<script src="/outbox.js"></script>' +
              '<script src="/transport.js"></script>' +
              '<script src="/sync.js"></script>' +
              '<script src="/bootstrap.js"></script>' +
              "</body></html>"
            );

            return;
          }

          if (
            req.url !== "/api/movilidad/vehiculos"
          ) {
            return json(res, 404, { ok: false });
          }

          if (
            req.headers.authorization !==
            "Bearer isolated-test-token"
          ) {
            return json(res, 401, { ok: false });
          }

          if (req.method === "GET") {
            return json(res, 200, {
              ok: true,
              vehiculos: [...vehicles.values()]
            });
          }

          if (req.method !== "POST") {
            return json(res, 405, { ok: false });
          }

          let raw = "";

          for await (const chunk of req) {
            raw += chunk.toString();

            if (raw.length > 16384) {
              return json(res, 413, { ok: false });
            }
          }

          const payload = JSON.parse(raw);
          const eventId = req.headers["idempotency-key"];

          const hashes = buildOperationIdentity({
            context,
            eventId,
            payload
          });

          requests.push({
            eventId,
            payload
          });

          if (failureMode === "unavailable") {
            return json(res, 503, { ok: false });
          }

          if (failureMode === "conflict") {
            return json(res, 409, { ok: false });
          }

          const previous = vehicles.get(
            hashes.operationKey
          );

          if (previous) {
            if (
              previous.payloadHash !==
              hashes.payloadHash
            ) {
              return json(res, 409, { ok: false });
            }

            // Mantener la interrupcion durante toda la simulacion,
            // incluso si Chromium retransmite la solicitud HTTP.
            if (failureMode === "lost-response") {
              res.destroy();
              return;
            }

            return json(res, 200, {
              ok: true,
              replayed: true,
              vehiculo: previous
            });
          }

          const vehicle = {
            ...payload,
            _id: (vehicles.size + 1)
              .toString(16)
              .padStart(24, "0"),
            moneda: "COP",
            estado: "activo",
            creadoPor: context.actorId,
            operationKey: hashes.operationKey,
            payloadHash: hashes.payloadHash
          };

          vehicles.set(
            hashes.operationKey,
            vehicle
          );

          if (failureMode === "lost-response") {
            res.destroy();
            return;
          }

          return json(res, 201, {
            ok: true,
            vehiculo: vehicle
          });

        } catch {
          if (!res.headersSent) {
            json(res, 500, { ok: false });
          } else {
            res.destroy();
          }
        }
      }
    );

    let browser;
    let browserContext;
    let page;

    try {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });

      const origin =
        `http://127.0.0.1:${server.address().port}`;

      browser = await chromium.launch({
        headless: true
      });

      browserContext = await browser.newContext();

      page = await browserContext.newPage();

      await page.goto(origin);

      await page.evaluate(
        () => window.initializeTest()
      );

      const submit = page.locator(
        '#grukMovilidadForm [type="submit"]'
      );

      const refresh = page.locator(
        "#grukMovilidadActualizar"
      );

      const status = page.locator(
        "#grukMovilidadEstado"
      );

      const list = page.locator(
        "#grukMovilidadListado"
      );

      async function waitStatus(text) {
        await page.waitForFunction(
          text => document.querySelector(
            "#grukMovilidadEstado"
          ).textContent.includes(text),
          text
        );
      }

      async function waitReady() {
        await page.waitForFunction(
          () => !document.querySelector(
            '#grukMovilidadForm [type="submit"]'
          ).disabled
        );
      }

      async function pending() {
        return page.evaluate(
          context =>
            window.GRUKMovilidadOutbox.listPending({
              context,
              isSessionCurrent: () => true
            }),
          context
        );
      }

      async function fill(plate) {
        const form = page.locator(
          "#grukMovilidadForm"
        );

        await form.locator(
          '[name="tipo"]'
        ).selectOption("motocicleta");

        await form.locator(
          '[name="marca"]'
        ).fill("Marca prueba");

        await form.locator(
          '[name="modelo"]'
        ).fill("Modelo prueba");

        await form.locator(
          '[name="placa"]'
        ).fill(plate);

        await form.locator(
          '[name="anio"]'
        ).fill("2025");

        await form.locator(
          '[name="combustible"]'
        ).selectOption("gasolina");

        await form.locator(
          '[name="cilindrajeCC"]'
        ).fill("150");

        await form.locator(
          '[name="propiedad"]'
        ).selectOption("propio");

        await form.locator(
          '[name="kilometrajeInicial"]'
        ).fill("1000");

        await form.locator(
          '[name="kilometrajeActual"]'
        ).fill("1200");

        await form.locator(
          '[name="valorComercialMinor"]'
        ).fill("700000000");
      }

      await t.test(
        "01. Formulario habilitado y cola vacia",
        async () => {
          await waitReady();

          assert.equal(
            await submit.isEnabled(),
            true
          );

          assert.deepEqual(await pending(), []);
        }
      );

      await t.test(
        "02. Registro online desde formulario real",
        async () => {
          await fill("ONL12A");
          await submit.click();

          await waitStatus(
            "Registro confirmado por el servidor"
          );

          await waitReady();

          assert.equal(vehicles.size, 1);
          assert.equal(requests.length, 1);
          assert.equal((await pending()).length, 0);

          assert.match(
            await list.textContent(),
            /ONL12A/
          );

          assert.equal(
            await page.locator(
              '[name="placa"]'
            ).inputValue(),
            ""
          );
        }
      );

      await t.test(
        "03. Captura offline sin falso registro central",
        async () => {
          await browserContext.setOffline(true);

          await fill("OFF12A");
          await submit.click();

          await waitStatus(
            "Pendiente de sincronización"
          );

          await waitReady();

          const rows = await pending();

          assert.equal(rows.length, 1);
          assert.equal(rows[0].payload.placa, "OFF12A");

          assert.equal(vehicles.size, 1);
          assert.equal(requests.length, 1);

          assert.doesNotMatch(
            await status.textContent(),
            /confirmado por el servidor/
          );
        }
      );

      await t.test(
        "04. Reconexión sincroniza el evento original",
        async () => {
          const [operation] = await pending();

          await browserContext.setOffline(false);

          await waitStatus(
            "Registro confirmado por el servidor"
          );

          await waitReady();

          assert.equal(vehicles.size, 2);
          assert.equal(requests.length, 2);

          assert.equal(
            requests[1].eventId,
            operation.eventId
          );

          assert.equal((await pending()).length, 0);

          assert.match(
            await list.textContent(),
            /OFF12A/
          );
        }
      );

      await t.test(
        "05. Error HTTP conserva el registro",
        async () => {
          failureMode = "unavailable";

          await fill("ERR12A");
          await submit.click();

          await waitStatus(
            "Sincronización pendiente"
          );

          await waitReady();

          assert.equal(vehicles.size, 2);

          const rows = await pending();

          assert.equal(rows.length, 1);
          assert.equal(rows[0].payload.placa, "ERR12A");
        }
      );

      await t.test(
        "06. Actualizar recupera registro pendiente",
        async () => {
          const [operation] = await pending();

          failureMode = null;

          await refresh.click();

          await waitStatus(
            "Registro confirmado por el servidor"
          );

          await waitReady();

          assert.equal(vehicles.size, 3);

          assert.equal(
            requests.at(-1).eventId,
            operation.eventId
          );

          assert.equal((await pending()).length, 0);
        }
      );

      await t.test(
        "07. Respuesta perdida no duplica vehiculo",
        async () => {
          failureMode = "lost-response";

          await fill("LST12A");
          await submit.click();

          await waitStatus(
            "Sincronización pendiente"
          );

          await waitReady();

          assert.equal(vehicles.size, 4);

          const rows = await pending();

          assert.equal(rows.length, 1);

          const eventId = rows[0].eventId;

          assert.equal(rows[0].payload.placa, "LST12A");

          const attempts = requests.filter(
            request => request.eventId === eventId
          );

          assert.ok(attempts.length >= 1);

          assert.ok(attempts.every(
            request => request.payload.placa === "LST12A"
          ));

          assert.equal(
            [...vehicles.values()].filter(
              vehicle => vehicle.placa === "LST12A"
            ).length,
            1
          );

          failureMode = null;

          await refresh.click();

          await waitStatus(
            "Registro confirmado por el servidor"
          );

          await waitReady();

          assert.equal(vehicles.size, 4);

          assert.equal(
            requests.at(-1).eventId,
            eventId
          );

          assert.ok(
            requests.filter(
              request => request.eventId === eventId
            ).length > attempts.length
          );

          assert.equal(
            [...vehicles.values()].filter(
              vehicle => vehicle.placa === "LST12A"
            ).length,
            1
          );

          assert.match(
            await list.textContent(),
            /LST12A/
          );

          assert.equal((await pending()).length, 0);
        }
      );

      await t.test(
        "08. Conflicto conserva datos para revision",
        async () => {
          failureMode = "conflict";

          await fill("CNF12A");
          await submit.click();

          await waitStatus(
            "requiere revisión"
          );

          await waitReady();

          assert.equal(vehicles.size, 4);

          const rows = await pending();

          assert.equal(rows.length, 1);
          assert.equal(rows[0].payload.placa, "CNF12A");
        }
      );

      await t.test(
        "09. Cambio de sesion bloquea operaciones",
        async () => {
          failureMode = null;

          const previous = requests.length;

          await page.evaluate(() => {
            localStorage.removeItem("grukAuthToken");

            window.dispatchEvent(
              new StorageEvent("storage", {
                key: "grukAuthToken",
                newValue: null
              })
            );
          });

          assert.equal(
            await submit.isDisabled(),
            true
          );

          assert.equal(
            await refresh.isDisabled(),
            true
          );

          await page.evaluate(() => {
            document.querySelector(
              "#grukMovilidadForm"
            ).dispatchEvent(
              new Event("submit", {
                cancelable: true
              })
            );
          });

          assert.equal(requests.length, previous);
          assert.equal(vehicles.size, 4);
        }
      );

    } finally {
      try {
        if (browserContext) {
          await browserContext.close();
        }

        if (browser) {
          await browser.close();
        }
      } finally {
        await new Promise(
          resolve => server.close(resolve)
        );
      }
    }
  }
);
