"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomBytes } = require("node:crypto");

const uri = process.env.TEST_MONGO_URI;

const permitidas = new Map([
  [
    "mongodb://127.0.0.1:27028/gruk_test?replicaSet=grukTestRS",
    { puerto: 27028, replica: "grukTestRS" }
  ],
  [
    "mongodb://127.0.0.1:27017/gruk_test?replicaSet=rs0",
    { puerto: 27017, replica: "rs0" }
  ],
  [
    "mongodb://127.0.0.1:27017/?replicaSet=rs0",
    { puerto: 27017, replica: "rs0" }
  ],
  [
    "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true",
    { puerto: 27017, replica: "rs0" }
  ]
]);

test(
  "GRUK - Cobro central transaccional real",
  {
    skip: !uri
      ? "Requiere MongoDB local de pruebas"
      : false,
    timeout: 120000
  },
  async () => {
    const entorno = permitidas.get(uri);

    assert.ok(
      entorno,
      "URI DE PRUEBAS NO AUTORIZADA"
    );

    const Venta = require("../../models/Venta");
    const Sede = require("../../models/sede");

    const Movimiento = require(
      "../../core/finanzas/models/MovimientoCaja"
    );

    const Cuenta = require(
      "../../core/finanzas/models/CuentaTesoreria"
    );

    const {
      MovilidadIngreso
    } = require("../../models/MovilidadFinanzas");

    const {
      confirmarCobro
    } = require(
      "../../core/movilidad/cobro-contable.service"
    );

    const {
      repartir,
      normalizarPorcentajes
    } = require(
      "../../core/movilidad/reparto.service"
    );

    const dbName =
      "gruk_cobro_test_" +
      randomBytes(12).toString("hex");

    const oid = () =>
      new mongoose.Types.ObjectId();

    const auth = {
      empresaId: String(oid()),
      sedeId: String(oid()),
      usuarioId: String(oid()),
      rol: "DUEÑO",
      identityType: "ADMIN"
    };

    const montoMinor = 10000000;

    const porcentajes =
      normalizarPorcentajes({
        gananciaBps: 1000,
        compensacionDuenoBps: 600,
        impuestosBps: 600
      });

    const reparto = repartir({
      montoMinor,
      porcentajes
    });

    const distribucion = {
      gananciaMinor: reparto.gananciaMinor,
      compensacionDuenoMinor:
        reparto.compensacionDuenoMinor,
      impuestosMinor: reparto.impuestosMinor,
      operacionMinor: reparto.operacionMinor
    };

    let aprobadas = 0;

    async function control(nombre, ejecutar) {
      await ejecutar();
      aprobadas++;
      console.log("APROBADO:", nombre);
    }

    async function crearIngreso(cambios = {}) {
      return MovilidadIngreso.create({
        empresaId: auth.empresaId,
        sedeId: auth.sedeId,
        usuarioId: auth.usuarioId,
        moneda: "COP",
        tipo: "viaje",
        descripcion: "Servicio de mensajeria",
        fecha: new Date(),
        montoMinor,
        porcentajes,
        distribucion,
        operationKey:
          randomBytes(32).toString("hex"),
        payloadHash:
          randomBytes(32).toString("hex"),
        ...cambios
      });
    }

    function solicitud(ingreso, cambios = {}) {
      return {
        ingresoId: String(ingreso._id),
        confirmacionCobro: true,
        metodo: "efectivo",
        recibido: "100000.00",
        ...cambios
      };
    }

    async function totales() {
      return {
        ventas: await Venta.countDocuments(),
        movimientos:
          await Movimiento.countDocuments()
      };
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

      const hello =
        await mongoose.connection.db
          .admin().command({ hello: 1 });

      assert.equal(
        hello.isWritablePrimary,
        true
      );

      assert.equal(
        hello.setName,
        entorno.replica
      );

      await Promise.all([
        Venta.init(),
        Movimiento.init(),
        Cuenta.init(),
        Sede.init(),
        MovilidadIngreso.init()
      ]);

      // Fixture sintetico de pertenencia.
      // No representa una sede productiva.
      // Se utiliza exclusivamente para verificar
      // la consulta de autorizacion de caja.

      await Sede.collection.insertOne({
        _id: new mongoose.Types.ObjectId(
          auth.sedeId
        ),
        empresaId: new mongoose.Types.ObjectId(
          auth.empresaId
        ),
        nombre: "Sede temporal de pruebas"
      });

      const ingreso = await crearIngreso();

      await control(
        "01 - Rechaza rol no autorizado",
        async () => {
          await assert.rejects(
            confirmarCobro(
              { ...auth, rol: "CLIENTE" },
              solicitud(ingreso)
            ),
            { statusCode: 403 }
          );

          assert.deepEqual(
            await totales(),
            { ventas: 0, movimientos: 0 }
          );
        }
      );

      await control(
        "02 - Rechaza sede ajena",
        async () => {
          await assert.rejects(
            confirmarCobro(
              {
                ...auth,
                sedeId: String(oid())
              },
              solicitud(ingreso)
            ),
            { statusCode: 403 }
          );
        }
      );

      await control(
        "03 - Exige confirmacion de cobro",
        async () => {
          await assert.rejects(
            confirmarCobro(
              auth,
              solicitud(ingreso, {
                confirmacionCobro: false
              })
            ),
            {
              code:
                "CONFIRMACION_COBRO_REQUERIDA"
            }
          );
        }
      );

      let cobro;

      await control(
        "04 - Cobro central atomico",
        async () => {
          cobro = await confirmarCobro(
            auth,
            solicitud(ingreso)
          );

          assert.equal(
            cobro.estado,
            "COBRO_REGISTRADO"
          );

          assert.equal(cobro.repetida, false);

          assert.equal(
            cobro.montoMinor,
            montoMinor
          );

          assert.deepEqual(
            await totales(),
            { ventas: 1, movimientos: 1 }
          );
        }
      );

      await control(
        "05 - Movimiento financiero exacto",
        async () => {
          const venta = await Venta.findById(
            cobro.ventaId
          ).lean();

          const movimiento =
            await Movimiento.findById(
              cobro.movimientoId
            ).lean();

          assert.equal(venta.total, 100000);
          assert.equal(venta.estado, "pagada");

          assert.equal(
            movimiento.monto,
            100000
          );

          assert.equal(
            movimiento.direccion,
            "ENTRADA"
          );

          assert.equal(
            movimiento.tipoAsiento,
            "CONFIRMACION"
          );

          assert.equal(
            String(movimiento.origenId),
            String(venta._id)
          );

          assert.equal(
            String(movimiento.empresaId),
            auth.empresaId
          );

          assert.equal(
            String(movimiento.sedeId),
            auth.sedeId
          );
        }
      );

      await control(
        "06 - No inventa cuenta bancaria",
        async () => {
          assert.equal(cobro.cuentaId, null);

          assert.equal(
            cobro.asignacion,
            "SIN_ASIGNAR"
          );
        }
      );

      await control(
        "07 - Conserva distribucion original",
        async () => {
          const actual =
            await MovilidadIngreso.findById(
              ingreso._id
            ).lean();

          assert.deepEqual(
            actual.distribucion,
            distribucion
          );

          assert.equal(
            actual.distribucion.gananciaMinor,
            1000000
          );

          assert.equal(
            String(actual.vinculoContable.ventaId),
            cobro.ventaId
          );

          assert.equal(
            String(
              actual.vinculoContable.movimientoId
            ),
            cobro.movimientoId
          );
        }
      );

      await control(
        "08 - Veinte reintentos sin duplicacion",
        async () => {
          const resultados =
            await Promise.all(
              Array.from({ length: 20 }, () =>
                confirmarCobro(
                  auth,
                  solicitud(ingreso)
                )
              )
            );

          for (const resultado of resultados) {
            assert.equal(
              resultado.repetida,
              true
            );

            assert.equal(
              resultado.ventaId,
              cobro.ventaId
            );
          }

          assert.deepEqual(
            await totales(),
            { ventas: 1, movimientos: 1 }
          );
        }
      );

      await control(
        "09 - Rechaza cambio de medio de pago",
        async () => {
          await assert.rejects(
            confirmarCobro(
              auth,
              solicitud(ingreso, {
                metodo: "transferencia"
              })
            ),
            {
              code:
                "COBRO_CONTABLE_CONFLICTIVO"
            }
          );
        }
      );

      await control(
        "10 - Aislamiento entre usuarios",
        async () => {
          await assert.rejects(
            confirmarCobro(
              {
                ...auth,
                usuarioId: String(oid())
              },
              solicitud(ingreso)
            ),
            { code: "INGRESO_NO_ENCONTRADO" }
          );
        }
      );

      await control(
        "11 - Rechaza propina como venta",
        async () => {
          const i = await crearIngreso({
            tipo: "propina"
          });

          await assert.rejects(
            confirmarCobro(auth, solicitud(i)),
            {
              code:
                "INGRESO_REQUIERE_CLASIFICACION"
            }
          );
        }
      );

      await control(
        "12 - Rechaza otros ingresos sin clasificar",
        async () => {
          const i = await crearIngreso({
            tipo: "otro"
          });

          await assert.rejects(
            confirmarCobro(auth, solicitud(i)),
            {
              code:
                "INGRESO_REQUIERE_CLASIFICACION"
            }
          );
        }
      );

      await control(
        "13 - Rechaza efectivo insuficiente",
        async () => {
          const i = await crearIngreso();

          await assert.rejects(
            confirmarCobro(
              auth,
              solicitud(i, {
                recibido: "99999.99"
              })
            ),
            { statusCode: 400 }
          );
        }
      );

      await control(
        "14 - Rollback ante cuenta inexistente",
        async () => {
          const i = await crearIngreso();
          const antes = await totales();

          await assert.rejects(
            confirmarCobro(
              auth,
              solicitud(i, {
                cuentaId: String(oid())
              })
            ),
            { statusCode: 409 }
          );

          assert.deepEqual(
            await totales(),
            antes
          );

          const actual =
            await MovilidadIngreso.findById(
              i._id
            ).lean();

          assert.equal(
            actual.vinculoContable,
            undefined
          );
        }
      );

      await control(
        "15 - Rollback ante fallo del movimiento",
        async () => {
          const i = await crearIngreso();
          const antes = await totales();

          const original = Movimiento.create;

          Movimiento.create = async () => {
            throw new Error(
              "FALLO_CONTROLADO_MOVIMIENTO"
            );
          };

          try {
            await assert.rejects(
              confirmarCobro(auth, solicitud(i)),
              /FALLO_CONTROLADO_MOVIMIENTO/
            );
          } finally {
            Movimiento.create = original;
          }

          assert.deepEqual(
            await totales(),
            antes
          );

          const actual =
            await MovilidadIngreso.findById(
              i._id
            ).lean();

          assert.equal(
            actual.vinculoContable,
            undefined
          );

          const recuperado =
            await confirmarCobro(
              auth,
              solicitud(i)
            );

          assert.equal(
            recuperado.estado,
            "COBRO_REGISTRADO"
          );
        }
      );

      await control(
        "16 - Rollback ante fallo del vinculo",
        async () => {
          const i = await crearIngreso();
          const antes = await totales();

          const original =
            MovilidadIngreso.updateOne;

          MovilidadIngreso.updateOne =
            async () => {
              throw new Error(
                "FALLO_CONTROLADO_VINCULO"
              );
            };

          try {
            await assert.rejects(
              confirmarCobro(auth, solicitud(i)),
              /FALLO_CONTROLADO_VINCULO/
            );
          } finally {
            MovilidadIngreso.updateOne =
              original;
          }

          assert.deepEqual(
            await totales(),
            antes
          );
        }
      );

      await control(
        "17 - Veinte cobros iniciales concurrentes",
        async () => {
          const i = await crearIngreso();
          const antes = await totales();

          const resultados =
            await Promise.all(
              Array.from({ length: 20 }, () =>
                confirmarCobro(
                  auth,
                  solicitud(i)
                )
              )
            );

          assert.equal(
            resultados.filter(
              r => !r.repetida
            ).length,
            1
          );

          assert.equal(
            new Set(
              resultados.map(r => r.ventaId)
            ).size,
            1
          );

          assert.deepEqual(
            await totales(),
            {
              ventas: antes.ventas + 1,
              movimientos:
                antes.movimientos + 1
            }
          );
        }
      );

      await control(
        "18 - Rechaza movimiento inconsistente",
        async () => {
          await Movimiento.updateOne(
            { _id: cobro.movimientoId },
            { $set: { direccion: "SALIDA" } },
            { runValidators: true }
          );

          try {
            await assert.rejects(
              confirmarCobro(
                auth,
                solicitud(ingreso)
              ),
              {
                code:
                  "MOVIMIENTO_INCONSISTENTE"
              }
            );
          } finally {
            await Movimiento.updateOne(
              { _id: cobro.movimientoId },
              {
                $set: {
                  direccion: "ENTRADA"
                }
              }
            );
          }
        }
      );

      await control(
        "19 - Rechaza venta anulada",
        async () => {
          await Venta.updateOne(
            { _id: cobro.ventaId },
            { $set: { estado: "anulada" } },
            { runValidators: true }
          );

          await assert.rejects(
            confirmarCobro(
              auth,
              solicitud(ingreso)
            ),
            {
              code:
                "COBRO_CONTABLE_CONFLICTIVO"
            }
          );
        }
      );

      await control(
        "20 - Integridad de vinculos persistidos",
        async () => {
          const ingresos =
            await MovilidadIngreso.find({
              vinculoContable: {
                $exists: true
              }
            }).lean();

          assert.equal(ingresos.length, 3);

          for (const i of ingresos) {
            const venta = await Venta.findById(
              i.vinculoContable.ventaId
            ).lean();

            const movimiento =
              await Movimiento.findById(
                i.vinculoContable.movimientoId
              ).lean();

            assert.ok(venta);
            assert.ok(movimiento);

            assert.equal(
              String(
                venta.metadata
                  .grukMovilidadVinculo.ingresoId
              ),
              String(i._id)
            );

            assert.equal(
              Math.round(venta.total * 100),
              i.montoMinor
            );

            assert.equal(
              Math.round(movimiento.monto * 100),
              i.montoMinor
            );

            assert.deepEqual(
              i.distribucion,
              distribucion
            );
          }

          assert.deepEqual(
            await totales(),
            { ventas: 3, movimientos: 3 }
          );
        }
      );

      assert.equal(aprobadas, 20);

      console.log(
        "CONTROLES REALES APROBADOS:",
        `${aprobadas}/20`
      );

    } finally {
      try {
        if (
          mongoose.connection.readyState === 1 &&
          mongoose.connection.name === dbName &&
          mongoose.connection.host === "127.0.0.1" &&
          mongoose.connection.port === entorno.puerto &&
          /^gruk_cobro_test_[a-f0-9]{24}$/
            .test(dbName)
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
