"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const {
  crearRouter,
  validarVehiculo
} = require("../../routes/movilidad");

const Sede = require("../../models/sede");

const auth = {
  usuarioId: "a".repeat(24),
  empresaId: "b".repeat(24),
  sedeId: "c".repeat(24),
  identityType: "USUARIO",
  rol: "DUEÑO"
};

function datos(extra = {}) {
  return {
    tipo: "motocicleta",
    marca: "Marca prueba",
    modelo: "Modelo prueba",
    placa: "abc12d",
    anio: 2025,
    combustible: "gasolina",
    propiedad: "propio",
    kilometrajeInicial: 1000,
    kilometrajeActual: 1200,
    ...extra
  };
}

function query(value) {
  return {
    select() { return this; },
    async lean() { return value; }
  };
}

async function entorno(options, callback) {

  const calls = {
    empresa: [],
    usuario: [],
    sede: [],
    update: []
  };

  const empresa = {
    findOne(filter) {
      calls.empresa.push(filter);

      return query(
        options.denegarEmpresa
          ? null
          : {
              _id: auth.empresaId,
              configuracion: { moneda: "COP" }
            }
      );
    }
  };

  const usuario = {
    findOne(filter) {
      calls.usuario.push(filter);

      return query(
        options.denegarUsuario
          ? null
          : { _id: auth.usuarioId }
      );
    }
  };

  class SedeMock {

    constructor(data) {
      return new Sede(data);
    }

    static findOne(filter) {
      calls.sede.push(filter);

      return query(
        options.denegarSede
          ? null
          : {
              _id: auth.sedeId,
              movilidad: { vehiculos: [] }
            }
      );
    }

    static async updateOne(filter, update, config) {

      calls.update.push({
        filter,
        update,
        config
      });

      return {
        modifiedCount: options.duplicado ? 0 : 1
      };
    }
  }

  const app = express();

  app.use(express.json());

  app.use("/api/movilidad", crearRouter({

    EmpresaModel: empresa,
    UsuarioModel: usuario,
    SedeModel: SedeMock,

    autenticar(req, res, next) {

      if (options.sinSesion) {
        return res.sendStatus(401);
      }

      req.auth = {
        ...auth,
        ...options.auth
      };

      next();
    }

  }));

  const server = app.listen(0, "127.0.0.1");

  try {

    if (!server.listening) {
      await new Promise(resolve =>
        server.once("listening", resolve)
      );
    }

    const url =
      `http://127.0.0.1:${server.address().port}` +
      "/api/movilidad/vehiculos";

    await callback(url, calls);

  } finally {

    await new Promise(resolve =>
      server.close(resolve)
    );
  }
}

function registrar(url, body = datos()) {
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

test("Normaliza placa y valida datos", () => {
  const result = validarVehiculo(datos());

  assert.equal(result.error, undefined);
  assert.equal(result.value.placa, "ABC12D");
});

test("Rechaza identificadores del cliente", () => {

  for (const campo of [
    "empresaId",
    "sedeId",
    "creadoPor",
    "moneda",
    "estado",
    "_id"
  ]) {

    const result = validarVehiculo(
      datos({ [campo]: "manipulado" })
    );

    assert.ok(result.error);
  }
});

test("Rechaza retroceso de kilometraje", () => {
  assert.ok(validarVehiculo(datos({
    kilometrajeActual: 999
  })).error);
});

test("Rechaza operadores MongoDB", () => {
  assert.ok(validarVehiculo(datos({
    placa: { $ne: null }
  })).error);
});

test("Sin sesión no permite acceso", async () => {

  await entorno({ sinSesion: true }, async (url, calls) => {
    const response = await registrar(url);

    assert.equal(response.status, 401);
    assert.equal(calls.update.length, 0);
  });
});

test("Empleado no registra vehículos", async () => {

  await entorno({
    auth: { rol: "EMPLEADO" }
  }, async (url, calls) => {

    assert.equal(
      (await registrar(url)).status,
      403
    );

    assert.equal(calls.update.length, 0);
  });
});

test("Identidad inactiva o ajena es rechazada", async () => {

  await entorno({
    denegarUsuario: true
  }, async (url, calls) => {

    assert.equal(
      (await registrar(url)).status,
      403
    );

    assert.equal(calls.update.length, 0);
  });
});

test("Actividad incompatible no registra vehículos", async () => {

  await entorno({
    denegarEmpresa: true
  }, async (url, calls) => {

    assert.equal(
      (await registrar(url)).status,
      403
    );

    assert.equal(calls.update.length, 0);

    assert.equal(
      calls.empresa[0].actividadEconomica,
      "mensajeria_movilidad"
    );
  });
});

test("Sede ajena no registra vehículos", async () => {

  await entorno({
    denegarSede: true
  }, async (url, calls) => {

    assert.equal(
      (await registrar(url)).status,
      403
    );

    assert.equal(calls.update.length, 0);
  });
});

test("Consulta limitada a empresa y sede", async () => {

  await entorno({}, async (url, calls) => {

    const response = await fetch(url);

    assert.equal(response.status, 200);

    assert.deepEqual(
      (await response.json()).vehiculos,
      []
    );

    for (const filter of calls.sede) {
      assert.equal(filter._id, auth.sedeId);
      assert.equal(filter.empresaId, auth.empresaId);
    }
  });
});

test("Registro aplica filtro atómico y creador autenticado", async () => {

  await entorno({}, async (url, calls) => {

    const response = await registrar(url);

    assert.equal(response.status, 201);

    const operation = calls.update[0];

    assert.equal(operation.filter._id, auth.sedeId);

    assert.equal(
      operation.filter.empresaId,
      auth.empresaId
    );

    assert.equal(
      operation.filter["movilidad.vehiculos.placa"].$ne,
      "ABC12D"
    );

    assert.ok(operation.filter.$expr);

    const vehicle =
      operation.update.$push["movilidad.vehiculos"];

    assert.equal(
      String(vehicle.creadoPor),
      auth.usuarioId
    );

    assert.equal(vehicle.moneda, "COP");
    assert.equal(operation.config.runValidators, true);
  });
});

test("Duplicado devuelve conflicto", async () => {

  await entorno({
    duplicado: true
  }, async url => {

    assert.equal(
      (await registrar(url)).status,
      409
    );
  });
});

test("Payload manipulado no llega a escritura", async () => {

  await entorno({}, async (url, calls) => {

    const response = await registrar(
      url,
      datos({ empresaId: "otra-empresa" })
    );

    assert.equal(response.status, 400);
    assert.equal(calls.update.length, 0);
  });
});
