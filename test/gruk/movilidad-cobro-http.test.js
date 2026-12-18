"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const {
  crearFinanzasRouter
} = require(
  "../../core/movilidad/finanzas.routes"
);

test(
  "GRUK - Contrato HTTP de cobros",
  { timeout: 30000 },
  async t => {
    const anterior =
      process.env.GRUK_MOVILIDAD_COBROS_ENABLED;

    const scope = {
      empresaId: "a".repeat(24),
      sedeId: "b".repeat(24),
      usuarioId: "c".repeat(24),
      moneda: "COP",
      rol: "DUEÑO",
      identityType: "USUARIO"
    };

    const solicitud = {
      ingresoId: "d".repeat(24),
      confirmacionCobro: true,
      metodo: "efectivo",
      recibido: "100000.00"
    };

    let alcance = scope;
    let llamadas = [];
    let repetida = false;
    let fallo = null;

    const app = express();

    app.use(express.json({
      limit: "32kb"
    }));

    // Autenticacion simulada exclusivamente
    // para probar el contrato HTTP del router.
    app.use((req, res, next) => {
      req.movilidadScope = alcance;
      next();
    });

    app.use(
      "/api/movilidad/finanzas",
      crearFinanzasRouter({
        models: {},
        servicio: {},
        ubicaciones: {},
        confirmarCobro: async (auth, body) => {
          llamadas.push({ auth, body });

          if (fallo) throw fallo;

          return {
            estado: "COBRO_REGISTRADO",
            ingresoId: body.ingresoId,
            ventaId: "e".repeat(24),
            movimientoId: "f".repeat(24),
            montoMinor: 10000000,
            moneda: "COP",
            repetida
          };
        }
      })
    );

    const servidor = app.listen(
      0,
      "127.0.0.1"
    );

    try {
      await new Promise((resolve, reject) => {
        servidor.once("listening", resolve);
        servidor.once("error", reject);
      });

      const url =
        `http://127.0.0.1:${servidor.address().port}` +
        "/api/movilidad/finanzas/ingresos/confirmar-cobro";

      async function enviar(body = solicitud) {
        const respuesta = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        });

        return {
          status: respuesta.status,
          cache: respuesta.headers.get(
            "cache-control"
          ),
          datos: await respuesta.json()
        };
      }

      await t.test(
        "01 - Deshabilitado por defecto",
        async () => {
          delete process.env
            .GRUK_MOVILIDAD_COBROS_ENABLED;

          const r = await enviar();

          assert.equal(r.status, 503);
          assert.equal(llamadas.length, 0);
        }
      );

      process.env
        .GRUK_MOVILIDAD_COBROS_ENABLED = "true";

      await t.test(
        "02 - Rechaza ausencia de alcance",
        async () => {
          alcance = null;

          const r = await enviar();

          assert.equal(r.status, 403);
          assert.equal(llamadas.length, 0);

          alcance = scope;
        }
      );

      await t.test(
        "03 - Rechaza rol no autorizado",
        async () => {
          alcance = {
            ...scope,
            rol: "CLIENTE"
          };

          const r = await enviar();

          assert.equal(r.status, 403);
          assert.equal(llamadas.length, 0);

          alcance = scope;
        }
      );

      await t.test(
        "04 - Rechaza moneda incompatible",
        async () => {
          alcance = {
            ...scope,
            moneda: "USD"
          };

          const r = await enviar();

          assert.equal(r.status, 400);
          assert.equal(llamadas.length, 0);

          alcance = scope;
        }
      );

      await t.test(
        "05 - Cobro nuevo responde 201",
        async () => {
          const r = await enviar();

          assert.equal(r.status, 201);
          assert.equal(r.datos.ok, true);
          assert.equal(r.datos.replayed, false);

          assert.equal(
            r.datos.naturaleza,
            "COBRO_CENTRAL_DECLARADO"
          );
        }
      );

      await t.test(
        "06 - Reintento responde 200",
        async () => {
          repetida = true;

          const r = await enviar();

          assert.equal(r.status, 200);
          assert.equal(r.datos.replayed, true);

          repetida = false;
        }
      );

      await t.test(
        "07 - Identidad proviene del servidor",
        async () => {
          await enviar({
            ...solicitud,
            empresaId: "f".repeat(24),
            usuarioId: "f".repeat(24),
            rol: "ADMIN_SEDE"
          });

          const ultima = llamadas.at(-1);

          assert.deepEqual(
            ultima.auth,
            {
              empresaId: scope.empresaId,
              sedeId: scope.sedeId,
              usuarioId: scope.usuarioId,
              rol: scope.rol,
              identityType: scope.identityType
            }
          );
        }
      );

      await t.test(
        "08 - Respuesta financiera sin cache",
        async () => {
          const r = await enviar();

          assert.equal(r.cache, "no-store");
        }
      );

      for (const estado of [
        400, 403, 404, 409
      ]) {
        await t.test(
          `Error controlado ${estado}`,
          async () => {
            fallo = Object.assign(
              new Error("Detalle interno"),
              {
                code: "ERROR_CONTROLADO",
                statusCode: estado
              }
            );

            const r = await enviar();

            assert.equal(r.status, estado);
            assert.equal(r.datos.ok, false);

            assert.equal(
              JSON.stringify(r.datos)
                .includes("Detalle interno"),
              false
            );

            fallo = null;
          }
        );
      }

      await t.test(
        "13 - No expone errores internos",
        async () => {
          fallo = new Error(
            "INFORMACION_INTERNA_PRIVADA"
          );

          const r = await enviar();

          assert.equal(r.status, 500);

          assert.equal(
            JSON.stringify(r.datos).includes(
              "INFORMACION_INTERNA_PRIVADA"
            ),
            false
          );

          fallo = null;
        }
      );

      await t.test(
        "14 - Desactivacion inmediata",
        async () => {
          const antes = llamadas.length;

          process.env
            .GRUK_MOVILIDAD_COBROS_ENABLED =
              "false";

          const r = await enviar();

          assert.equal(r.status, 503);
          assert.equal(llamadas.length, antes);
        }
      );

    } finally {
      if (anterior === undefined) {
        delete process.env
          .GRUK_MOVILIDAD_COBROS_ENABLED;
      } else {
        process.env
          .GRUK_MOVILIDAD_COBROS_ENABLED =
            anterior;
      }

      await new Promise(resolve =>
        servidor.close(resolve)
      );
    }
  }
);
