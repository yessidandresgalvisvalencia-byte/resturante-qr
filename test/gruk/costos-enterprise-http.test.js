"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");

const readRouter = require(
  "../../routes/costos-empresarial"
);

const writeRouter = require(
  "../../routes/costos-empresarial-write"
);

async function withServer(callback) {

  const app = express();

  app.use("/api/costos", readRouter);
  app.use("/api/costos", writeRouter);

  app.use((req, res) => {
    res.status(404).json({
      ok: false,
      codigo: "RUTA_NO_ENCONTRADA"
    });
  });

  const server = await new Promise(
    (resolve, reject) => {

      const listener = app.listen(
        0,
        "127.0.0.1",
        () => resolve(listener)
      );

      listener.once("error", reject);
    }
  );

  try {

    const address = server.address();

    await callback(
      "http://127.0.0.1:" + address.port
    );

  } finally {

    await new Promise(
      (resolve, reject) => {

        server.close(error =>
          error ? reject(error) : resolve()
        );

        server.closeAllConnections?.();
      }
    );
  }
}

const routes = [

  ["GET", "/centros"],

  ["GET", "/distribuciones"],

  ["GET", "/gastos-elegibles"],

  ["POST", "/centros"],

  ["PATCH", "/centros"],

  ["POST", "/centros/archivo"],

  ["POST", "/distribuciones"],

  ["PATCH", "/distribuciones"],

  ["POST", "/distribuciones/reversion"]

];

for (const [method, path] of routes) {

  test(
    method + " " + path +
    " rechaza solicitud sin autenticacion",

    async () => {

      await withServer(async base => {

        const options = {

          method,

          signal: AbortSignal.timeout(5000),

          headers: {
            "Content-Type": "application/json"
          }
        };

        if (method !== "GET") {

          options.body = JSON.stringify({

            empresaId:
              "507f1f77bcf86cd799439011"

          });
        }

        const response = await fetch(
          base + "/api/costos" + path,
          options
        );

        assert.ok(
          [401, 403].includes(response.status),
          "Respuesta inesperada: " +
          response.status
        );

        assert.equal(
          response.headers.get("cache-control"),
          "private, no-store"
        );

        await response.text();
      });
    }
  );
}

test("routers no abren conexion MongoDB", () => {

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});

test("router de escritura declara todas las operaciones", () => {

  const declared = writeRouter.stack

    .filter(layer => layer.route)

    .flatMap(layer =>
      Object.keys(layer.route.methods)
        .filter(method =>
          layer.route.methods[method]
        )
        .map(method =>
          method.toUpperCase() +
          " " +
          layer.route.path
        )
    );

  for (const [method, path] of routes) {

    if (method !== "GET") {

      assert.ok(
        declared.includes(method + " " + path),
        "Operacion no registrada"
      );
    }
  }
});
