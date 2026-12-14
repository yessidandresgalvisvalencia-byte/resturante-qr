"use strict";

// GRUK Movilidad: certificación real y aislada.
// Prohibido conectar esta prueba a Atlas o producción.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../..");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const Empresa = require("../../models/Empresa");
const Usuario = require("../../models/usuario");
const Sede = require("../../models/sede");

const SuscripcionEmpresa =
  require("../../models/SuscripcionEmpresa");

const onboarding = require("../../routes/onboarding");
const movilidad = require("../../routes/movilidad");

const URI =
  "mongodb://127.0.0.1:27017/?replicaSet=rs0";

const enabled = process.env.TEST_MONGO_URI === URI;

test("Movilidad E2E: Chromium, API autentica y MongoDB real", {
  skip: !enabled && "Requiere MongoDB aislado de GRUK CI",
  timeout: 180000
}, async t => {

  const oldFlag = process.env.GRUK_ENTERPRISE_FREE_ACCESS;
  const oldJwt = process.env.JWT_SECRET;

  const secret = crypto.randomBytes(48).toString("hex");

  process.env.GRUK_ENTERPRISE_FREE_ACCESS = "true";
  process.env.JWT_SECRET = secret;

  const dbName =
    "gruk_movilidad_test_" +
    crypto.randomBytes(12).toString("hex");

  let connected = false;
  let server;
  let browserInstance;
  let browserContext;

  function datos(extra = {}) {
    return {
      tipo: "motocicleta",
      marca: "Marca certificacion",
      modelo: "Modelo certificacion",
      placa: "ABC12D",
      anio: 2025,
      combustible: "gasolina",
      cilindrajeCC: 150,
      propiedad: "propio",
      kilometrajeInicial: 1000,
      kilometrajeActual: 1200,
      valorComercialMinor: 700000000,
      valorAdquisicionMinor: 750000000,
      fechaAdquisicion: "2025-01-01",
      ...extra
    };
  }

  try {

    await mongoose.connect(URI, {
      dbName,
      serverSelectionTimeoutMS: 10000
    });

    connected = true;

    assert.equal(mongoose.connection.name, dbName);

    const hello = await mongoose.connection.db
      .admin().command({ hello: 1 });

    assert.equal(hello.setName, "rs0");
    assert.equal(hello.isWritablePrimary, true);

    await Promise.all([
      Empresa.init(),
      Usuario.init(),
      Sede.init(),
      SuscripcionEmpresa.init()
    ]);

    const app = express();

    app.use(express.json());
    app.use("/api/onboarding", onboarding);
    app.use("/api/movilidad", movilidad);

    server = await new Promise((resolve, reject) => {
      const instance = app.listen(
        0, "127.0.0.1",
        () => resolve(instance)
      );
      instance.once("error", reject);
    });

    const base =
      "http://127.0.0.1:" + server.address().port;

    async function request(path, {
      token,
      method = "GET",
      body,
      idempotencyKey
    } = {}) {

      const headers = {};

      if (idempotencyKey !== undefined) {
        headers["Idempotency-Key"] = idempotencyKey;
      }

      if (token) {
        headers.Authorization = "Bearer " + token;
      }

      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
      }

      const response = await fetch(base + path, {
        method,
        headers,
        body: body === undefined
          ? undefined
          : JSON.stringify(body),
        signal: AbortSignal.timeout(15000)
      });

      return {
        status: response.status,
        data: await response.json()
      };
    }

    async function empresaPrueba(activity) {

      const username =
        "mov" + crypto.randomBytes(8).toString("hex");

      const password =
        crypto.randomBytes(18).toString("hex");

      const registration = await request(
        "/api/onboarding/empresa", {
          method: "POST",
          body: {
            nombreEmpresa: "GRUK Movilidad Test " + username,
            tipoNegocio: "servicios",
            actividadEconomica: activity,
            correo: username + "@example.com",
            nombreDueno: "Usuario de certificacion",
            usuario: username,
            password,
            nombreSede: "Principal",
            empleadosActuales: 0
          }
        }
      );

      assert.equal(
        registration.status,
        201,
        JSON.stringify(registration.data)
      );

      const empresa = await Empresa.findOne({
        empresaId: registration.data.onboarding.empresaId
      }).lean();

      assert.ok(empresa?._id);
      assert.equal(
        empresa.actividadEconomica ?? null,
        activity
      );

      const owner = await Usuario.findOne({
        usuario: username
      }).lean();

      assert.ok(owner?._id);

      const login = await request(
        "/api/onboarding/login", {
          method: "POST",
          body: { usuario: username, password }
        }
      );

      assert.equal(login.status, 200);
      assert.ok(login.data.token);

      const me = await request(
        "/api/onboarding/me", {
          token: login.data.token
        }
      );

      assert.equal(me.status, 200);
      assert.equal(
        me.data.actividadEconomica ?? null,
        activity
      );

      return {
        empresaId: empresa._id,
        sedeId: owner.sedeId,
        usuarioId: owner._id,
        token: login.data.token
      };
    }

    const A = await empresaPrueba("mensajeria_movilidad");
    const B = await empresaPrueba("mensajeria_movilidad");
    const C = await empresaPrueba(null);


    const { chromium } = require("playwright");

    const scope = Object.freeze({
      empresaId: String(A.empresaId),
      sedeId: String(A.sedeId),
      usuarioId: String(A.usuarioId),
      tipoNegocio: "servicios",
      actividadEconomica: "mensajeria_movilidad"
    });

    const context = {
      empresaId: scope.empresaId,
      sedeId: scope.sedeId,
      actorId: scope.usuarioId
    };

    const endpoint = "/api/movilidad/vehiculos";

    async function storedVehicles(company) {
      const site = await Sede.findOne({
        _id: company.sedeId,
        empresaId: company.empresaId
      }).lean();

      assert.ok(site);

      return site.movilidad?.vehiculos || [];
    }

    async function assertIsolation() {
      assert.equal((await storedVehicles(B)).length, 0);
      assert.equal((await storedVehicles(C)).length, 0);

      const other = await request(endpoint, {
        token: B.token
      });

      assert.equal(other.status, 200);
      assert.deepEqual(other.data.vehiculos, []);

      const denied = await request(endpoint, {
        token: C.token
      });

      assert.equal(denied.status, 403);
    }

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
        ${JSON.stringify(A.token)}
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


    // Servir exclusivamente el formulario y scripts reales.
    // Las solicitudes API conservan los routers originales.

    for (const [url, source] of scripts) {
      app.get(url, (req, res) => {
        res.set("Cache-Control", "no-store");
        res.type("application/javascript").send(source);
      });
    }

    app.get("/", (req, res) => {
      res.set("Cache-Control", "no-store");

      res.type("html").send(
        "<!doctype html><html><body>" +
        html +
        '<script src="/outbox.js"></script>' +
        '<script src="/transport.js"></script>' +
        '<script src="/sync.js"></script>' +
        '<script src="/bootstrap.js"></script>' +
        "</body></html>"
      );
    });

    browserInstance = await chromium.launch({
      headless: true
    });

    browserContext = await browserInstance.newContext();

    const page = await browserContext.newPage();

    const requests = [];
    const responses = [];

    page.on("request", req => {
      if (
        req.url() === base + endpoint &&
        req.method() === "POST"
      ) {
        requests.push({
          eventId: req.headers()["idempotency-key"],
          payload: req.postDataJSON()
        });
      }
    });

    page.on("response", response => {
      if (
        response.url() === base + endpoint &&
        response.request().method() === "POST"
      ) {
        responses.push(response.status());
      }
    });

    await page.goto(base);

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
      "01. Contexto autenticado y formulario habilitado",
      async () => {
        const me = await request("/api/onboarding/me", {
          token: A.token
        });

        assert.equal(me.status, 200);
        assert.equal(String(me.data.usuarioId), scope.usuarioId);

        await waitReady();

        assert.equal(await submit.isEnabled(), true);
        assert.deepEqual(await pending(), []);
        assert.equal((await storedVehicles(A)).length, 0);

        await assertIsolation();
      }
    );

    await t.test(
      "02. Registro online persistido realmente en MongoDB",
      async () => {
        await fill("E2E12A");
        await submit.click();

        await waitStatus(
          "Registro confirmado por el servidor"
        );

        await waitReady();

        const vehicles = await storedVehicles(A);

        assert.equal(vehicles.length, 1);
        assert.equal(vehicles[0].placa, "E2E12A");
        assert.equal(vehicles[0].kilometrajeActual, 1200);
        assert.equal(vehicles[0].valorComercialMinor, 700000000);
        assert.equal(vehicles[0].moneda, "COP");
        assert.equal(
          String(vehicles[0].creadoPor),
          scope.usuarioId
        );

        assert.match(
          vehicles[0].operationKey,
          /^[a-f0-9]{64}$/
        );

        assert.match(
          vehicles[0].payloadHash,
          /^[a-f0-9]{64}$/
        );

        assert.ok(responses.includes(201));
        assert.equal((await pending()).length, 0);

        assert.match(
          await list.textContent(),
          /E2E12A/
        );

        await assertIsolation();
      }
    );

    let offlineOperation;

    await t.test(
      "03. Captura offline durable sin alterar MongoDB",
      async () => {
        await browserContext.setOffline(true);

        await fill("E2E12B");
        await submit.click();

        await waitStatus(
          "Pendiente de sincronización"
        );

        await waitReady();

        const rows = await pending();

        assert.equal(rows.length, 1);
        assert.equal(rows[0].payload.placa, "E2E12B");

        offlineOperation = rows[0];

        assert.equal((await storedVehicles(A)).length, 1);

        assert.doesNotMatch(
          await status.textContent(),
          /confirmado por el servidor/
        );
      }
    );

    await t.test(
      "04. Reconexión real sin pérdida ni duplicación",
      async () => {
        assert.ok(offlineOperation);

        await browserContext.setOffline(false);

        await waitStatus(
          "Registro confirmado por el servidor"
        );

        await waitReady();

        const vehicles = await storedVehicles(A);

        assert.equal(vehicles.length, 2);

        const recovered = vehicles.filter(
          vehicle => vehicle.placa === "E2E12B"
        );

        assert.equal(recovered.length, 1);

        assert.ok(requests.some(
          req =>
            req.eventId === offlineOperation.eventId &&
            req.payload.placa === "E2E12B"
        ));

        assert.equal((await pending()).length, 0);

        assert.match(
          await list.textContent(),
          /E2E12B/
        );

        await assertIsolation();
      }
    );

    await t.test(
      "05. Retransmisión real del evento sin duplicación",
      async () => {
        const before = await storedVehicles(A);

        const replay = await request(endpoint, {
          token: A.token,
          method: "POST",
          body: offlineOperation.payload,
          idempotencyKey: offlineOperation.eventId
        });

        assert.equal(replay.status, 200);
        assert.equal(replay.data.replayed, true);

        assert.deepEqual(
          await storedVehicles(A),
          before
        );

        const changed = await request(endpoint, {
          token: A.token,
          method: "POST",
          body: {
            ...offlineOperation.payload,
            kilometrajeActual: 1300
          },
          idempotencyKey: offlineOperation.eventId
        });

        assert.equal(changed.status, 409);

        assert.deepEqual(
          await storedVehicles(A),
          before
        );

        await assertIsolation();
      }
    );

    await t.test(
      "06. Conflicto auténtico conserva operación local",
      async () => {
        await fill("E2E12A");
        await submit.click();

        await waitStatus("requiere revisión");
        await waitReady();

        const rows = await pending();

        assert.equal(rows.length, 1);
        assert.equal(rows[0].payload.placa, "E2E12A");

        assert.ok(responses.includes(409));
        assert.equal((await storedVehicles(A)).length, 2);

        await assertIsolation();
      }
    );

    await t.test(
      "07. Revocación real de sesión impide escrituras",
      async () => {
        await Usuario.updateOne(
          { _id: A.usuarioId },
          { $inc: { tokenVersion: 1 } }
        );

        const denied = await request(endpoint, {
          token: A.token,
          method: "POST",
          body: datos({ placa: "REV12A" })
        });

        assert.equal(denied.status, 401);

        await refresh.click();

        await page.waitForFunction(
          () => document.querySelector(
            "#grukMovilidadEstado"
          ).textContent.length > 0
        );

        assert.equal((await storedVehicles(A)).length, 2);
        assert.equal((await pending()).length, 1);

        await assertIsolation();
      }
    );

  } finally {

    try {
      try {
        if (browserContext) {
          await browserContext.close();
        }
      } finally {
        if (browserInstance) {
          await browserInstance.close();
        }
      }
    } finally {
    try {

      if (server) {
        await new Promise(resolve =>
          server.close(resolve)
        );
      }

    } finally {

      try {

        if (connected) {

          assert.equal(
            mongoose.connection.name,
            dbName
          );

          assert.match(
            dbName,
            /^gruk_movilidad_test_[a-f0-9]{24}$/
          );

          await mongoose.connection.dropDatabase();
        }

      } finally {

        await mongoose.disconnect();

        if (oldFlag === undefined) {
          delete process.env.GRUK_ENTERPRISE_FREE_ACCESS;
        } else {
          process.env.GRUK_ENTERPRISE_FREE_ACCESS = oldFlag;
        }

        if (oldJwt === undefined) {
          delete process.env.JWT_SECRET;
        } else {
          process.env.JWT_SECRET = oldJwt;
        }
      }
    }
    }
  }
});
