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

test("GRUK Finanzas E2E: Chromium, IndexedDB, JWT y MongoDB", {
  skip: !enabled && "Requiere MongoDB aislado de GRUK CI",
  timeout: 300000
}, async t => {

  const oldFlag = process.env.GRUK_ENTERPRISE_FREE_ACCESS;
  const oldJwt = process.env.JWT_SECRET;

  const secret = crypto.randomBytes(48).toString("hex");

  process.env.GRUK_ENTERPRISE_FREE_ACCESS = "true";
  process.env.JWT_SECRET = secret;

  const dbName =
    "gruk_movilidad_fin_e2e_" +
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

    const models = require("../../models/MovilidadFinanzas");

    const { crearServicio } =
      require("../../core/movilidad/finanzas.service");

    await Promise.all([
      models.MovilidadPerfil.init(),
      models.MovilidadIngreso.init(),
      models.MovilidadGasto.init()
    ]);

    const servicio = crearServicio({ models });

    const scope = {
      empresaId: String(A.empresaId),
      sedeId: String(A.sedeId),
      usuarioId: String(A.usuarioId),
      moneda: "COP"
    };

    const context = {
      empresaId: scope.empresaId,
      sedeId: scope.sedeId,
      actorId: scope.usuarioId
    };

    const perfil = {
      propiedad: "financiado",
      arriendoMensualMinor: 30000000,
      cuotaVehiculoMensualMinor: 45000000,
      liquidacionTerceroMensualMinor: 0,
      saldoPendienteMinor: 500000000,
      acreedor: "Certificacion GRUK",
      costoRecargaMinor: 1500000,
      kilometrosAutonomia: 120,
      kilometrosMensuales: 3000,
      porcentajes: {
        gananciaBps: 1000,
        compensacionDuenoBps: 600,
        impuestosBps: 600
      },
      tarifa: {
        factorRecogidaBps: 5000,
        minimaViajeMinor: 0,
        redondeoMinor: 10000
      }
    };

    await servicio.guardarPerfil(scope, perfil);

    const BASE = "/api/movilidad/finanzas";

    const { chromium } = require("playwright");

    const read = nombre =>
      fs.readFile(path.join(ROOT, nombre), "utf8");

    const html = await read(
      "public/modulos/movilidad.html"
    );

    const admin = await read("public/admin.js");

    const inicio = admin.indexOf(
      "// GRUK_V2000_SESION_FINANCIERA_14G01"
    );

    const fin = admin.indexOf(
      "\n    }\n\n    for (const button",
      inicio
    );

    assert.ok(inicio >= 0 && fin > inicio);

    const integracion = admin.slice(inicio, fin);

    const scripts = [
      "gruk-movilidad-outbox.js",
      "gruk-movilidad-finanzas-offline.js",
      "gruk-movilidad-finanzas-transport.js",
      "gruk-movilidad-finanzas-sync.js",
      "gruk-movilidad-finanzas.js"
    ];

    for (const nombre of scripts) {
      const source = await read("public/js/" + nombre);

      app.get("/test-assets/" + nombre, (req, res) => {
        res.set("Cache-Control", "no-store");
        res.type("application/javascript").send(source);
      });
    }

    const bootstrap = `
      localStorage.setItem(
        "grukAuthToken",
        ${JSON.stringify(A.token)}
      );

      let adminReadyGRUK = true;

      const contextoEmpresaGRUK = Object.freeze(
        ${JSON.stringify({
          ...scope,
          tipoNegocio: "servicios",
          actividadEconomica: "mensajeria_movilidad"
        })}
      );

      const GRUKModuleRegistry = {
        enabled(nombre, valor) {
          return nombre === "movilidad" &&
            valor === contextoEmpresaGRUK;
        }
      };

      async function grukFetch(url, options = {}) {
        const headers = new Headers(options.headers);

        if (!headers.has("Authorization")) {
          headers.set(
            "Authorization",
            "Bearer " +
              localStorage.getItem("grukAuthToken")
          );
        }

        return fetch(url, {
          ...options,
          headers
        });
      }

      window.initializeTest = function () {
        const root = document.getElementById("prueba");
        ${integracion}
      };
    `;

    app.get("/test-bootstrap.js", (req, res) => {
      res.set("Cache-Control", "no-store");
      res.type("application/javascript").send(bootstrap);
    });

    app.get("/", (req, res) => {
      res.set("Cache-Control", "no-store");

      res.type("html").send(
        "<!doctype html><html><body>" +
        '<main id="prueba">' + html + "</main>" +
        scripts.map(nombre =>
          '<script src="/test-assets/' +
          nombre + '"></script>'
        ).join("") +
        '<script src="/test-bootstrap.js"></script>' +
        "</body></html>"
      );
    });

    browserInstance = await chromium.launch({
      headless: true
    });

    browserContext = await browserInstance.newContext();

    const page = await browserContext.newPage();

    const errores = [];
    const solicitudes = [];
    const respuestas = [];

    page.on("pageerror", error => {
      errores.push(error.message);
    });

    page.on("request", req => {
      if (
        req.method() === "POST" &&
        req.url().startsWith(base + BASE)
      ) {
        solicitudes.push({
          ruta: new URL(req.url()).pathname,
          evento: req.headers()["idempotency-key"],
          payload: req.postDataJSON()
        });
      }
    });

    page.on("response", res => {
      if (
        res.request().method() === "POST" &&
        res.url().startsWith(base + BASE)
      ) {
        respuestas.push({
          ruta: new URL(res.url()).pathname,
          status: res.status()
        });
      }
    });

    await page.goto(base);

    await browserContext.setOffline(true);

    await page.evaluate(() => window.initializeTest());

    async function pendientes() {
      return page.evaluate(context =>
        GRUKMovilidadFinanzasOffline.listPending({
          context,
          isSessionCurrent: () => true
        }), context);
    }


    // GRUK_V2000_E2E_ESPERA_REAL_14G09R5B
    async function esperarPendientes(cantidad) {
      const limite = Date.now() + 30000;

      let ultimo = null;

      while (Date.now() < limite) {
        const filas = await pendientes();

        assert.ok(Array.isArray(filas));

        ultimo = filas.length;

        if (ultimo === cantidad) {
          return filas;
        }

        await new Promise(resolve =>
          setTimeout(resolve, 100)
        );
      }

      const diagnostico = await page.evaluate(() => ({
        online: navigator.onLine,
        estado: document.getElementById(
          "grukFinSyncEstado"
        )?.textContent,
        botonDeshabilitado: document.getElementById(
          "grukFinSyncActualizar"
        )?.disabled
      }));

      console.log(
        "DIAGNOSTICO SINCRONIZACION:",
        JSON.stringify({
          esperadas: cantidad,
          pendientes: ultimo,
          ...diagnostico,
          solicitudes: solicitudes.map(s => ({
            ruta: s.ruta
          })),
          respuestas,
          errores
        })
      );

      assert.fail(
        "Pendientes esperadas: " + cantidad +
        "; pendientes reales: " + ultimo
      );
    }

    async function capturar(tipo, valor, descripcion) {
      const ingreso = tipo === "INGRESO";

      const form = page.locator(
        ingreso
          ? "#grukFinIngresoForm"
          : "#grukFinGastoForm"
      );

      await form.locator(
        ingreso ? '[name="monto"]' : '[name="valor"]'
      ).fill(String(valor));

      await form.locator(
        ingreso ? '[name="tipo"]' : '[name="categoria"]'
      ).selectOption(
        ingreso ? "viaje" : "combustible"
      );

      await form.locator(
        '[name="descripcion"]'
      ).fill(descripcion);

      await form.evaluate(f =>
        f.dispatchEvent(new Event("submit", {
          bubbles: true,
          cancelable: true
        }))
      );
    }

    async function cuenta() {
      return servicio.obtenerCuenta(scope);
    }

    async function aislamiento() {
      for (const modelo of [
        models.MovilidadIngreso,
        models.MovilidadGasto
      ]) {
        assert.equal(
          await modelo.countDocuments({
            empresaId: B.empresaId
          }),
          0
        );

        assert.equal(
          await modelo.countDocuments({
            empresaId: C.empresaId
          }),
          0
        );
      }

      const otra = await request(BASE + "/ingresos", {
        token: B.token
      });

      assert.equal(otra.status, 200);
      assert.deepEqual(otra.data.ingresos, []);

      const denegada = await request(BASE + "/ingresos", {
        token: C.token
      });

      assert.equal(denegada.status, 403);
    }

    let ingresoOffline;
    let gastoOffline;
    let historico;

    async function control(nombre, ejecutar) {
      let aprobado = false;

      await t.test(nombre, async () => {
        await ejecutar();
        aprobado = true;
      });

      assert.equal(
        aprobado,
        true,
        "CONTROL BLOQUEANTE: " + nombre
      );
    }

    await control("01. Sesion JWT y aislamiento real", async () => {
      const me = await request("/api/onboarding/me", {
        token: A.token
      });

      assert.equal(me.status, 200);
      assert.equal(me.data.usuarioId, context.actorId);
      assert.deepEqual(await pendientes(), []);

      await aislamiento();
    });

    await control("02. Captura offline de ingreso", async () => {
      await capturar("INGRESO", 100000, "Ingreso E2E");

      await esperarPendientes(1);

      ingresoOffline = (await pendientes())[0];

      assert.equal(
        ingresoOffline.payload.montoMinor,
        10000000
      );

      assert.equal(ingresoOffline.serverConfirmed, false);

      assert.equal(
        await models.MovilidadIngreso.countDocuments(),
        0
      );

      assert.equal(
        await page.locator(
          "#grukFinIngresoReparto > *"
        ).count(),
        0
      );
    });

    await control("03. Captura offline de gasto", async () => {
      await capturar("GASTO", 20000, "Combustible E2E");

      await esperarPendientes(2);

      gastoOffline = (await pendientes()).find(
        fila => fila.tipo === "GASTO"
      );

      assert.ok(gastoOffline);

      assert.equal(
        gastoOffline.payload.valorMinor,
        2000000
      );

      assert.equal(
        await models.MovilidadGasto.countDocuments(),
        0
      );
    });

    await control("04. Reconexion y persistencia real", async () => {
      await browserContext.setOffline(false);

      await esperarPendientes(0);

      assert.equal(
        await models.MovilidadIngreso.countDocuments(),
        1
      );

      assert.equal(
        await models.MovilidadGasto.countDocuments(),
        1
      );

      for (const operacion of [
        ingresoOffline,
        gastoOffline
      ]) {
        assert.ok(solicitudes.some(s =>
          s.evento === operacion.eventId
        ));
      }

      assert.ok(respuestas.some(r =>
        r.ruta === BASE + "/ingresos" &&
        r.status === 201
      ));

      assert.ok(respuestas.some(r =>
        r.ruta === BASE + "/gastos" &&
        r.status === 201
      ));
    });

    await control("05. Reparto exacto confirmado", async () => {
      const registro =
        await models.MovilidadIngreso.findOne().lean();

      assert.ok(registro);

      const d = registro.distribucion;

      assert.equal(d.gananciaMinor, 1000000);
      assert.equal(d.compensacionDuenoMinor, 600000);
      assert.equal(d.impuestosMinor, 600000);
      assert.equal(d.operacionMinor, 7800000);

      assert.equal(
        d.gananciaMinor +
        d.compensacionDuenoMinor +
        d.impuestosMinor +
        d.operacionMinor,
        registro.montoMinor
      );

      assert.match(
        registro.operationKey,
        /^[a-f0-9]{64}$/
      );

      assert.match(
        registro.payloadHash,
        /^[a-f0-9]{64}$/
      );

      historico = JSON.stringify(d);

      const reparto = page.locator(
        "#grukFinIngresoReparto"
      );

      await reparto.getByText(
        "Ganancia protegida (prioridad 1)",
        { exact: true }
      ).waitFor({ timeout: 15000 });

      assert.match(
        await reparto.innerText(),
        /No representa transferencias bancarias/
      );
    });

    await control("06. Conciliacion de cuenta virtual", async () => {
      const c = await cuenta();

      assert.equal(c.totalIngresosMinor, 10000000);
      assert.equal(c.totalGastosMinor, 2000000);
      assert.equal(c.saldos.operacionMinor, 5800000);

      assert.equal(
        c.controlFinanciero.saldoVirtualNetoMinor,
        8000000
      );

      assert.equal(
        c.controlFinanciero.gananciaProtegidaMinor,
        1000000
      );
    });

    await control("07. Retransmision idempotente real", async () => {
      for (const [ruta, operacion] of [
        ["/ingresos", ingresoOffline],
        ["/gastos", gastoOffline]
      ]) {
        const r = await request(BASE + ruta, {
          token: A.token,
          method: "POST",
          body: operacion.payload,
          idempotencyKey: operacion.eventId
        });

        assert.equal(r.status, 200);
        assert.equal(r.data.replayed, true);
      }

      assert.equal(
        await models.MovilidadIngreso.countDocuments(),
        1
      );

      assert.equal(
        await models.MovilidadGasto.countDocuments(),
        1
      );
    });

    await control("08. Conflicto monetario rechazado", async () => {
      const r = await request(BASE + "/ingresos", {
        token: A.token,
        method: "POST",
        body: {
          ...ingresoOffline.payload,
          montoMinor: 99999999
        },
        idempotencyKey: ingresoOffline.eventId
      });

      assert.equal(r.status, 409);

      assert.equal(
        (await cuenta()).totalIngresosMinor,
        10000000
      );
    });

    await control("09. Historial financiero inmutable", async () => {
      await servicio.guardarPerfil(scope, {
        ...perfil,
        porcentajes: {
          gananciaBps: 2000,
          compensacionDuenoBps: 400,
          impuestosBps: 600
        }
      });

      const registro =
        await models.MovilidadIngreso.findOne().lean();

      assert.equal(
        JSON.stringify(registro.distribucion),
        historico
      );
    });

    await control("10. Nuevo reparto autorizado", async () => {
      await browserContext.setOffline(true);

      await capturar(
        "INGRESO",
        100000,
        "Segundo ingreso E2E"
      );

      await esperarPendientes(1);

      await browserContext.setOffline(false);

      await esperarPendientes(0);

      const nuevo =
        await models.MovilidadIngreso.findOne({
          descripcion: "Segundo ingreso E2E"
        }).lean();

      assert.ok(nuevo);

      assert.equal(
        nuevo.distribucion.gananciaMinor,
        2000000
      );

      assert.equal(
        nuevo.distribucion.operacionMinor,
        7000000
      );

      assert.equal(
        await models.MovilidadIngreso.countDocuments(),
        2
      );

      const anterior =
        await models.MovilidadIngreso.findOne({
          descripcion: "Ingreso E2E"
        }).lean();

      assert.equal(
        JSON.stringify(anterior.distribucion),
        historico
      );
    });

    await control("11. Revocacion conserva datos pendientes", async () => {
      await browserContext.setOffline(true);

      await capturar(
        "INGRESO",
        50000,
        "Pendiente tras revocacion"
      );

      await esperarPendientes(1);

      const pendiente = (await pendientes())[0];

      await Usuario.updateOne(
        { _id: A.usuarioId },
        { $inc: { tokenVersion: 1 } }
      );

      const denied = await request(
        BASE + "/ingresos", {
          token: A.token,
          method: "POST",
          body: pendiente.payload,
          idempotencyKey: pendiente.eventId
        }
      );

      assert.equal(denied.status, 401);

      const verificacion = page.waitForResponse(res =>
        res.url() === base + "/api/onboarding/me" &&
        res.status() === 401,
        { timeout: 15000 }
      );

      await browserContext.setOffline(false);

      await verificacion;

      await page.waitForFunction(() =>
        !document.getElementById(
          "grukFinSyncActualizar"
        ).disabled
      );

      assert.equal((await pendientes()).length, 1);

      assert.equal(
        await models.MovilidadIngreso.countDocuments(),
        2
      );
    });

    await control("12. Auditoria final e aislamiento", async () => {
      await aislamiento();

      const c = await cuenta();

      assert.equal(c.totalIngresosMinor, 20000000);
      assert.equal(c.totalGastosMinor, 2000000);

      assert.equal(
        c.controlFinanciero.gananciaProtegidaMinor,
        3000000
      );

      assert.deepEqual(errores, []);
    });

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
            /^gruk_movilidad_fin_e2e_[a-f0-9]{24}$/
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
