"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");
const { randomBytes } = require("node:crypto");

const permitidas = new Map([
  [
    "mongodb://127.0.0.1:27028/gruk_test?replicaSet=grukTestRS",
    { puerto: 27028, replica: "grukTestRS" }
  ],
  [
    "mongodb://127.0.0.1:27017/?replicaSet=rs0",
    { puerto: 27017, replica: "rs0" }
  ],
  [
    "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true",
    { puerto: 27017, replica: "rs0" }
  ],
  [
    "mongodb://127.0.0.1:27017/gruk_test?replicaSet=rs0",
    { puerto: 27017, replica: "rs0" }
  ]
]);

const uri = process.env.TEST_MONGO_URI;

test(
  "GRUK - Integracion HTTP contable real",
  {
    skip: !uri
      ? "Requiere MongoDB local autorizado"
      : false,
    timeout: 120000
  },
  async t => {
    const configMongoAutorizada = permitidas.get(uri);

    assert.ok(
      configMongoAutorizada,
      "URI DE PRUEBAS NO AUTORIZADA"
    );

    const flagAnterior =
      process.env.GRUK_MOVILIDAD_CONTABILIDAD_ENABLED;

    process.env.GRUK_MOVILIDAD_CONTABILIDAD_ENABLED =
      "true";

    t.after(() => {
      if (flagAnterior === undefined) {
        delete process.env.GRUK_MOVILIDAD_CONTABILIDAD_ENABLED;
      } else {
        process.env.GRUK_MOVILIDAD_CONTABILIDAD_ENABLED =
          flagAnterior;
      }
    });

    assert.equal(
      process.env.GRUK_MOVILIDAD_CONTABILIDAD_ENABLED,
      "true"
    );

    const { crearRouter } =
      require("../../routes/movilidad");

    const { crearFinanzasRouter } =
      require("../../core/movilidad/finanzas.routes");

    const { crearServicio } =
      require("../../core/movilidad/finanzas.service");

    const { crearStore } =
      require("../../core/movilidad/ubicacion.socket");

    const models =
      require("../../models/MovilidadFinanzas");

    const Gasto = require("../../models/Gasto");

    const dbName =
      "gruk_http_test_" +
      randomBytes(12).toString("hex");

    const oid = () =>
      new mongoose.Types.ObjectId().toString();

    const auth = {
      usuarioId: oid(),
      empresaId: oid(),
      sedeId: oid(),
      identityType: "USUARIO",
      rol: "DUEÑO"
    };

    const perfil = {
      propiedad: "financiado",
      cuotaVehiculoMensualMinor: 45000000,
      arriendoMensualMinor: 30000000,
      costoRecargaMinor: 1500000,
      kilometrosAutonomia: 120,
      kilometrosMensuales: 3000
    };

    const gasto = {
      categoria: "combustible",
      valorMinor: 2500000,
      descripcion: "Combustible prueba HTTP",
      fecha: new Date().toISOString()
    };

    const clave1 = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
    const clave2 = "01ARZ3NDEKTSV4RRFFQ69G5FAW";
    const clave3 = "01ARZ3NDEKTSV4RRFFQ69G5FAX";

    const servidores = [];

    const consulta = valor => ({
      select() { return this; },
      async lean() { return valor; }
    });

    let aprobadas = 0;

    async function control(nombre, ejecutar) {
      await ejecutar();
      aprobadas++;
      console.log("APROBADO:", nombre);
    }

    function verificar(respuesta, esperado) {
      const estados = Array.isArray(esperado)
        ? esperado
        : [esperado];

      assert.ok(
        estados.includes(respuesta.status),
        JSON.stringify({
          esperado: estados,
          recibido: respuesta.status,
          contenido: respuesta.contenido
        })
      );
    }

    try {
      await mongoose.connect(uri, {
        dbName,
        serverSelectionTimeoutMS: 5000
      });

      assert.equal(
        mongoose.connection.name,
        dbName
      );

      const hello = await mongoose.connection.db
        .admin().command({ hello: 1 });

      assert.equal(hello.isWritablePrimary, true);
      assert.equal(
        hello.setName,
        configMongoAutorizada.replica
      );

      await Promise.all([
        models.MovilidadPerfil.init(),
        models.MovilidadIngreso.init(),
        models.MovilidadGasto.init(),
        Gasto.init()
      ]);

      const servicio = crearServicio({ models });

      async function entorno(identidad) {
        const router = crearRouter({
          EmpresaModel: {
            findOne: () => consulta({
              _id: identidad.empresaId,
              configuracion: { moneda: "COP" }
            })
          },

          SedeModel: {
            findOne: () => consulta({
              _id: identidad.sedeId
            })
          },

          UsuarioModel: {
            findOne: () => consulta({
              _id: identidad.usuarioId
            })
          },

          autenticar: (req, res, next) => {
            req.auth = identidad;
            next();
          },

          finanzasRouter: crearFinanzasRouter({
            servicio,
            ubicaciones: crearStore()
          })
        });

        const app = express();

        app.use(express.json());
        app.use("/api/movilidad", router);

        const server = await new Promise(
          (resolve, reject) => {
            const instancia = app.listen(
              0,
              "127.0.0.1",
              () => resolve(instancia)
            );

            instancia.once("error", reject);
          }
        );

        servidores.push(server);

        const base =
          `http://127.0.0.1:${server.address().port}` +
          "/api/movilidad/finanzas";

        return async (
          ruta,
          metodo = "GET",
          cuerpo,
          clave
        ) => {
          const headers = {
            "Content-Type": "application/json"
          };

          if (clave) {
            headers["Idempotency-Key"] = clave;
          }

          const respuesta = await fetch(
            base + ruta,
            {
              method: metodo,
              headers,
              body: cuerpo === undefined
                ? undefined
                : JSON.stringify(cuerpo),
              signal: AbortSignal.timeout(15000)
            }
          );

          const texto = await respuesta.text();

          let contenido;

          try {
            contenido = JSON.parse(texto);
          } catch {
            contenido = texto;
          }

          return {
            status: respuesta.status,
            contenido
          };
        };
      }

      const pedir = await entorno(auth);

      const otroUsuario = {
        ...auth,
        usuarioId: oid()
      };

      const otraEmpresa = {
        ...auth,
        usuarioId: oid(),
        empresaId: oid(),
        sedeId: oid()
      };

      const pedirOtro =
        await entorno(otroUsuario);

      const pedirEmpresa =
        await entorno(otraEmpresa);

      const pedirRestringido =
        await entorno({
          ...auth,
          rol: "MESERO"
        });

      await control(
        "01 - Rol no autorizado",
        async () => {
          verificar(
            await pedirRestringido(
              "/gastos", "POST", gasto, clave1
            ),
            403
          );

          assert.equal(
            await Gasto.countDocuments(), 0
          );
        }
      );

      await control(
        "02 - Perfil financiero obligatorio",
        async () => {
          verificar(
            await pedir(
              "/gastos", "POST", gasto, clave1
            ),
            404
          );
        }
      );

      await control(
        "03 - Registro de perfil autorizado",
        async () => {
          verificar(
            await pedir(
              "/perfil", "PUT", perfil
            ),
            200
          );
        }
      );

      await control(
        "04 - Identidad contable obligatoria",
        async () => {
          verificar(
            await pedir(
              "/gastos", "POST", gasto
            ),
            400
          );

          assert.equal(
            await Gasto.countDocuments(), 0
          );
        }
      );

      await control(
        "05 - Rechazo de empresaId inyectado",
        async () => {
          verificar(
            await pedir(
              "/gastos",
              "POST",
              {
                ...gasto,
                empresaId: otraEmpresa.empresaId
              },
              clave1
            ),
            400
          );
        }
      );

      await control(
        "06 - Importes invalidos rechazados",
        async () => {
          for (const valorMinor of [0, -1, 1.5]) {
            verificar(
              await pedir(
                "/gastos",
                "POST",
                { ...gasto, valorMinor },
                clave1
              ),
              400
            );
          }

          assert.equal(
            await Gasto.countDocuments(), 0
          );
        }
      );

      await control(
        "07 - Registro atomico central",
        async () => {
          verificar(
            await pedir(
              "/gastos", "POST", gasto, clave1
            ),
            201
          );

          const central = await Gasto.findOne({
            empresaId: auth.empresaId,
            sedeId: auth.sedeId
          }).lean();

          assert.ok(central);
          assert.equal(central.monto, 25000);
          assert.equal(central.origen, "movilidad");
          assert.equal(
            central.estadoPago,
            "desconocido"
          );

          assert.equal(
            await models.MovilidadGasto
              .countDocuments(),
            1
          );
        }
      );

      await control(
        "08 - Reintento sin duplicados",
        async () => {
          verificar(
            await pedir(
              "/gastos", "POST", gasto, clave1
            ),
            [200, 201]
          );

          assert.equal(
            await Gasto.countDocuments(), 1
          );

          assert.equal(
            await models.MovilidadGasto
              .countDocuments(),
            1
          );
        }
      );

      await control(
        "09 - Conflicto de contenido",
        async () => {
          verificar(
            await pedir(
              "/gastos",
              "POST",
              {
                ...gasto,
                valorMinor: 5000000
              },
              clave1
            ),
            409
          );

          assert.equal(
            await Gasto.countDocuments(), 1
          );
        }
      );

      await control(
        "10 - Veinte solicitudes concurrentes",
        async () => {
          const respuestas = await Promise.all(
            Array.from(
              { length: 20 },
              () => pedir(
                "/gastos",
                "POST",
                gasto,
                clave2
              )
            )
          );

          for (const respuesta of respuestas) {
            verificar(respuesta, [200, 201]);
          }

          assert.equal(
            await Gasto.countDocuments(), 2
          );

          assert.equal(
            await models.MovilidadGasto
              .countDocuments(),
            2
          );
        }
      );

      await control(
        "11 - Cuenta virtual conciliada",
        async () => {
          verificar(
            await pedir("/cuenta"),
            200
          );

          const cuenta =
            await servicio.obtenerCuenta({
              ...auth,
              moneda: "COP"
            });

          assert.equal(
            cuenta.totalGastosMinor,
            5000000
          );
        }
      );

      await control(
        "12 - Aislamiento entre usuarios",
        async () => {
          verificar(
            await pedirOtro(
              "/perfil", "PUT", perfil
            ),
            200
          );

          verificar(
            await pedirOtro("/gastos"),
            200
          );

          const gastos =
            await servicio.listarGastos(
              {
                ...otroUsuario,
                moneda: "COP"
              },
              50
            );

          assert.equal(gastos.length, 0);
        }
      );

      await control(
        "13 - Aislamiento entre empresas",
        async () => {
          verificar(
            await pedirEmpresa(
              "/perfil", "PUT", perfil
            ),
            200
          );

          verificar(
            await pedirEmpresa(
              "/gastos", "POST", gasto, clave1
            ),
            201
          );

          assert.equal(
            await Gasto.countDocuments({
              empresaId: auth.empresaId
            }),
            2
          );

          assert.equal(
            await Gasto.countDocuments({
              empresaId: otraEmpresa.empresaId
            }),
            1
          );
        }
      );

      await control(
        "14 - Rollback ante fallo central",
        async () => {
          const original = Gasto.create;

          Gasto.create = async () => {
            throw new Error(
              "FALLO_CENTRAL_CONTROLADO"
            );
          };

          try {
            verificar(
              await pedir(
                "/gastos", "POST", gasto, clave3
              ),
              500
            );
          } finally {
            Gasto.create = original;
          }

          assert.equal(
            await Gasto.countDocuments(), 3
          );

          assert.equal(
            await models.MovilidadGasto
              .countDocuments(),
            3
          );
        }
      );

      await control(
        "15 - Recuperacion tras rollback",
        async () => {
          verificar(
            await pedir(
              "/gastos", "POST", gasto, clave3
            ),
            201
          );

          assert.equal(
            await Gasto.countDocuments(), 4
          );

          assert.equal(
            await models.MovilidadGasto
              .countDocuments(),
            4
          );
        }
      );

      await control(
        "16 - Conciliacion final exacta",
        async () => {
          const centrales = await Gasto.find({
            origen: "movilidad"
          }).lean();

          const movilidad =
            await models.MovilidadGasto
              .find({}).lean();

          assert.equal(
            centrales.length,
            movilidad.length
          );

          for (const fila of movilidad) {
            const central = centrales.find(
              c => c.metadata?.movilidadGastoId
                === String(fila._id)
            );

            assert.ok(central);

            assert.equal(
              String(central.empresaId),
              String(fila.empresaId)
            );

            assert.equal(
              String(central.sedeId),
              String(fila.sedeId)
            );

            assert.equal(
              Math.round(central.monto * 100),
              fila.valorMinor
            );
          }
        }
      );

      assert.equal(aprobadas, 16);

      console.log(
        "CONTROLES HTTP APROBADOS:",
        `${aprobadas}/16`
      );

    } finally {
      try {
        for (const server of servidores) {
          server.closeAllConnections();

          await new Promise(resolve =>
            server.close(resolve)
          );
        }

        if (
          mongoose.connection.readyState === 1 &&
          mongoose.connection.name === dbName &&
          mongoose.connection.host === "127.0.0.1" &&
          mongoose.connection.port === configMongoAutorizada.puerto &&
          /^gruk_http_test_[a-f0-9]{24}$/.test(dbName)
        ) {
          await mongoose.connection.dropDatabase();

          console.log(
            "BASE TEMPORAL ELIMINADA:",
            dbName
          );
        }
      } finally {
        await mongoose.disconnect();
      }
    }
  }
);
