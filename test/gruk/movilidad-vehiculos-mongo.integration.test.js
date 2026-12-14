"use strict";

// GRUK Movilidad: certificación real y aislada.
// Prohibido conectar esta prueba a Atlas o producción.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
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

test("Movilidad: persistencia real, concurrencia y aislamiento empresarial", {
  skip: !enabled && "Requiere MongoDB aislado de GRUK CI",
  timeout: 120000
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

    const endpoint = "/api/movilidad/vehiculos";

    const registrar = (token, body = datos()) =>
      request(endpoint, {
        token,
        method: "POST",
        body
      });

    const listar = token =>
      request(endpoint, { token });

    await t.test("01. Registro y contexto real de movilidad", async () => {

      assert.notEqual(
        String(A.empresaId),
        String(B.empresaId)
      );

      assert.notEqual(
        String(A.sedeId),
        String(B.sedeId)
      );

      const result = await listar(A.token);

      assert.equal(result.status, 200);
      assert.deepEqual(result.data.vehiculos, []);
    });

    await t.test("02. Rechaza solicitudes sin autenticación", async () => {

      assert.equal(
        (await registrar(undefined)).status,
        401
      );

      assert.equal(
        (await listar(undefined)).status,
        401
      );
    });

    await t.test("03. Servicios generales no activan movilidad", async () => {

      assert.equal(
        (await registrar(C.token)).status,
        403
      );

      assert.equal(
        (await listar(C.token)).status,
        403
      );
    });

    await t.test("04. Persistencia vehicular real", async () => {

      const result = await registrar(A.token);

      assert.equal(
        result.status,
        201,
        JSON.stringify(result.data)
      );

      const sede = await Sede.findOne({
        _id: A.sedeId,
        empresaId: A.empresaId
      }).lean();

      const vehicles = sede.movilidad.vehiculos;

      assert.equal(vehicles.length, 1);
      assert.equal(vehicles[0].placa, "ABC12D");
      assert.equal(vehicles[0].kilometrajeActual, 1200);
      assert.equal(vehicles[0].valorComercialMinor, 700000000);
      assert.equal(vehicles[0].moneda, "COP");

      assert.equal(
        String(vehicles[0].creadoPor),
        String(A.usuarioId)
      );

      assert.ok(vehicles[0]._id);
      assert.ok(vehicles[0].createdAt);
    });

    await t.test("05. Lectura posterior desde MongoDB", async () => {

      const result = await listar(A.token);

      assert.equal(result.status, 200);
      assert.equal(result.data.vehiculos.length, 1);
      assert.equal(result.data.vehiculos[0].placa, "ABC12D");
    });

    await t.test("06. Aislamiento entre empresas", async () => {

      const result = await listar(B.token);

      assert.equal(result.status, 200);
      assert.deepEqual(result.data.vehiculos, []);

      const manipulated = await registrar(
        B.token,
        datos({ empresaId: String(A.empresaId) })
      );

      assert.equal(manipulated.status, 400);
    });

    await t.test("07. Duplicado en la misma sede", async () => {

      const result = await registrar(
        A.token,
        datos({ placa: "abc12d" })
      );

      assert.equal(result.status, 409);
    });

    await t.test("08. Concurrencia real sin duplicación", async () => {

      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          registrar(
            A.token,
            datos({ placa: "XYZ98A" })
          )
        )
      );

      assert.equal(
        responses.filter(r => r.status === 201).length,
        1,
        JSON.stringify(responses)
      );

      assert.equal(
        responses.filter(r => r.status === 409).length,
        9
      );

      const result = await listar(A.token);

      assert.equal(
        result.data.vehiculos.filter(
          v => v.placa === "XYZ98A"
        ).length,
        1
      );
    });

    await t.test("09. Rechaza kilometraje inválido", async () => {

      const result = await registrar(
        A.token,
        datos({
          placa: "BAD12A",
          kilometrajeActual: 999
        })
      );

      assert.equal(result.status, 400);
    });

    await t.test("10. Rechaza moneda y creador manipulados", async () => {

      for (const extra of [
        { moneda: "USD" },
        { creadoPor: String(B.usuarioId) },
        { sedeId: String(B.sedeId) }
      ]) {

        assert.equal(
          (await registrar(
            A.token,
            datos(extra)
          )).status,
          400
        );
      }
    });

    await t.test("11. Sede diferente dentro de la misma empresa", async () => {

      const secondSite = await Sede.create({
        empresaId: A.empresaId,
        nombreSede: "Segunda sede de prueba",
        codigoSede:
          "mov-" + crypto.randomBytes(8).toString("hex")
      });

      const secondOwner = await Usuario.create({
        empresaId: A.empresaId,
        sedeId: secondSite._id,
        nombre: "Administrador de prueba",
        usuario:
          "movsite" + crypto.randomBytes(8).toString("hex"),
        password: crypto.randomBytes(32).toString("hex"),
        rol: "admin_sede",
        estado: "activo"
      });

      const token = jwt.sign({
        sub: String(secondOwner._id),
        empresaId: String(A.empresaId),
        sedeId: String(secondSite._id),
        rol: "ADMIN_SEDE",
        identityType: "USUARIO",
        tokenVersion: 0
      }, secret, {
        algorithm: "HS256",
        expiresIn: "5m"
      });

      const result = await listar(token);

      assert.equal(result.status, 200);
      assert.deepEqual(result.data.vehiculos, []);
    });

    await t.test("12. Rechaza sede de otra empresa", async () => {

      const forgedScope = jwt.sign({
        sub: String(A.usuarioId),
        empresaId: String(A.empresaId),
        sedeId: String(B.sedeId),
        rol: "DUEÑO",
        identityType: "USUARIO",
        tokenVersion: 0
      }, secret, {
        algorithm: "HS256",
        expiresIn: "5m"
      });

      assert.equal(
        (await listar(forgedScope)).status,
        403
      );
    });


    const offlineKey = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
    const offlineBody = datos({ placa: "OFF12A" });

    const enviarOffline = (
      token = A.token,
      body = offlineBody,
      key = offlineKey
    ) => request(endpoint, {
      token,
      method: "POST",
      body,
      idempotencyKey: key
    });

    await t.test("15. Idempotencia concurrente real", async () => {

      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          enviarOffline()
        )
      );

      assert.equal(
        responses.filter(r => r.status === 201).length,
        1,
        JSON.stringify(responses)
      );

      assert.equal(
        responses.filter(r => r.status === 200).length,
        9,
        JSON.stringify(responses)
      );

      for (const response of responses) {
        assert.equal(response.data.ok, true);

        if (response.status === 200) {
          assert.equal(response.data.replayed, true);
        }
      }

      const sede = await Sede.findById(A.sedeId).lean();

      const vehicles = sede.movilidad.vehiculos.filter(
        vehicle => vehicle.placa === "OFF12A"
      );

      assert.equal(vehicles.length, 1);
      assert.match(vehicles[0].operationKey, /^[a-f0-9]{64}$/);
      assert.match(vehicles[0].payloadHash, /^[a-f0-9]{64}$/);
    });

    await t.test("16. Recuperacion de respuesta perdida", async () => {

      const before = await Sede.findById(A.sedeId).lean();

      const vehicle = before.movilidad.vehiculos.find(
        item => item.placa === "OFF12A"
      );

      assert.ok(vehicle);

      const replay = await enviarOffline();

      assert.equal(replay.status, 200);
      assert.equal(replay.data.replayed, true);

      assert.equal(
        String(replay.data.vehiculo._id),
        String(vehicle._id)
      );

      const after = await Sede.findById(A.sedeId).lean();

      assert.deepEqual(
        after.movilidad.vehiculos,
        before.movilidad.vehiculos
      );
    });

    await t.test("17. Rechaza modificacion de contenido", async () => {

      const result = await enviarOffline(
        A.token,
        {
          ...offlineBody,
          kilometrajeActual: 1300
        }
      );

      assert.equal(result.status, 409);

      const sede = await Sede.findById(A.sedeId).lean();

      const vehicle = sede.movilidad.vehiculos.find(
        item => item.placa === "OFF12A"
      );

      assert.equal(vehicle.kilometrajeActual, 1200);
    });

    await t.test("18. Rechaza identidad offline invalida", async () => {

      const result = await enviarOffline(
        A.token,
        datos({ placa: "BAD99A" }),
        "identidad-invalida"
      );

      assert.equal(result.status, 400);

      const sede = await Sede.findById(A.sedeId).lean();

      assert.equal(
        sede.movilidad.vehiculos.some(
          item => item.placa === "BAD99A"
        ),
        false
      );
    });

    await t.test("19. Identidad aislada entre empresas", async () => {

      const result = await enviarOffline(B.token);

      assert.equal(result.status, 201);

      const siteA = await Sede.findById(A.sedeId).lean();
      const siteB = await Sede.findById(B.sedeId).lean();

      const first = siteA.movilidad.vehiculos.find(
        item => item.placa === "OFF12A"
      );

      const second = siteB.movilidad.vehiculos.find(
        item => item.placa === "OFF12A"
      );

      assert.ok(first);
      assert.ok(second);

      assert.notEqual(
        first.operationKey,
        second.operationKey
      );

      assert.notEqual(
        String(first._id),
        String(second._id)
      );

      assert.equal(
        String(second.creadoPor),
        String(B.usuarioId)
      );
    });

    await t.test("20. Placa duplicada con otra identidad", async () => {

      const result = await enviarOffline(
        A.token,
        offlineBody,
        "01ARZ3NDEKTSV4RRFFQ69G5FAW"
      );

      assert.equal(result.status, 409);
    });

    await t.test("13. Revocación real de sesión", async () => {

      await Usuario.updateOne(
        { _id: A.usuarioId },
        { $inc: { tokenVersion: 1 } }
      );

      assert.equal(
        (await listar(A.token)).status,
        401
      );

      assert.equal(
        (await registrar(A.token)).status,
        401
      );
    });

    await t.test("14. Integridad final de persistencia", async () => {

      const siteA = await Sede.findById(A.sedeId).lean();
      const siteB = await Sede.findById(B.sedeId).lean();
      const siteC = await Sede.findById(C.sedeId).lean();

      assert.equal(siteA.movilidad.vehiculos.length, 3);
      assert.equal(siteB.movilidad?.vehiculos?.length ?? 0, 1);
      assert.equal(siteC.movilidad?.vehiculos?.length ?? 0, 0);

      const plates = siteA.movilidad.vehiculos
        .map(v => v.placa).sort();

      assert.deepEqual(plates, ["ABC12D", "OFF12A", "XYZ98A"]);
    });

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
});
