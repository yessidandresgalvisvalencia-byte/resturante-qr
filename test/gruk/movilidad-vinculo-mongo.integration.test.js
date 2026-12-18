"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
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
  "GRUK V2000 - Vinculacion contable MongoDB",
  {
    skip: !uri
      ? "Requiere replica local autorizada"
      : false,
    timeout: 120000
  },
  async () => {
    const entorno = permitidas.get(uri);

    assert.ok(
      entorno,
      "URI DE PRUEBAS NO AUTORIZADA"
    );

    const {
      MovilidadIngreso
    } = require("../../models/MovilidadFinanzas");

    const Venta =
      require("../../models/Venta");

    const Movimiento =
      require("../../core/finanzas/models/MovimientoCaja");

    const {
      crearVinculador
    } = require(
      "../../core/movilidad/vinculo-ingreso.service"
    );

    const {
      repartir,
      normalizarPorcentajes
    } = require(
      "../../core/movilidad/reparto.service"
    );

    const dbName =
      "gruk_vinculo_test_" +
      randomBytes(12).toString("hex");

    const oid = () =>
      new mongoose.Types.ObjectId();

    const scope = {
      empresaId: oid(),
      sedeId: oid(),
      usuarioId: oid(),
      moneda: "COP"
    };

    const porcentajes =
      normalizarPorcentajes({
        gananciaBps: 1000,
        compensacionDuenoBps: 600,
        impuestosBps: 600
      });

    const montoMinor = 10000000;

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

    async function crearIngreso(
      alcance = scope,
      cambios = {}
    ) {
      return MovilidadIngreso.create({
        ...alcance,
        montoMinor,
        tipo: "viaje",
        descripcion: "Servicio de mensajeria",
        fecha: new Date(),
        porcentajes,
        distribucion,
        operationKey:
          randomBytes(32).toString("hex"),
        payloadHash:
          randomBytes(32).toString("hex"),
        ...cambios
      });
    }

    async function crearCobro(
      ingreso,
      {
        origenVerificado = true,
        total = 100000,
        estado = "pagada",
        usuarioCaja = ingreso.usuarioId,
        metodoPago = "efectivo"
      } = {}
    ) {
      // Datos sinteticos exclusivos de pruebas.
      // No se utilizan cuentas bancarias reales.
      const venta = await Venta.create({
        empresaId: ingreso.empresaId,
        sedeId: ingreso.sedeId,
        origen: "caja_manual",
        origenId: oid(),
        concepto: "Prueba de mensajeria",
        cantidad: 1,
        precioUnitario: total,
        total,
        metodoPago,
        estado,
        metadata: {
          usuarioCaja,
          ...(origenVerificado ? {
            grukMovilidadOrigen: {
              naturaleza: "SERVICIO_MOVILIDAD",
              ingresoId: ingreso._id,
              usuarioId: ingreso.usuarioId
            }
          } : {})
        }
      });

      const movimiento =
        await Movimiento.create({
          empresaId: ingreso.empresaId,
          sedeId: ingreso.sedeId,
          origenTipo: "VENTA",
          origenId: venta._id,
          tipoAsiento: "CONFIRMACION",
          cuentaTesoreriaId: null,
          estadoAsignacionCuenta: "SIN_ASIGNAR",
          direccion: "ENTRADA",
          monto: total,
          moneda: "COP",
          concepto: "Prueba de confirmacion",
          metodoPago,
          claveIdempotencia:
            randomBytes(32).toString("hex"),
          confirmadoAt: new Date(),
          createdBy: ingreso.usuarioId,
          deletedAt: null,
          metadata: {
            pruebaControlada: true
          }
        });

      return { venta, movimiento };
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
      assert.equal(hello.setName, entorno.replica);

      await Promise.all([
        MovilidadIngreso.init(),
        Venta.init(),
        Movimiento.init()
      ]);

      const servicio = crearVinculador({
        MovilidadIngreso,
        Venta,
        Movimiento
      });

      const vincular = (
        ingreso,
        cobro,
        alcance = scope
      ) => servicio.vincular({
        scope: alcance,
        ingresoId: ingreso._id,
        ventaId: cobro.venta._id
      });

      await control(
        "01 - Indices unicos reales",
        async () => {
          const indices =
            await MovilidadIngreso.collection
              .indexes();

          for (const nombre of [
            "uq_movilidad_ingreso_venta",
            "uq_movilidad_ingreso_movimiento"
          ]) {
            const indice = indices.find(
              i => i.name === nombre
            );

            assert.ok(indice);
            assert.equal(indice.unique, true);
            assert.ok(
              indice.partialFilterExpression
            );
          }
        }
      );

      const ingreso = await crearIngreso();
      const cobro = await crearCobro(ingreso);

      await control(
        "02 - Vinculacion atomica",
        async () => {
          const resultado =
            await vincular(ingreso, cobro);

          assert.equal(
            resultado.estado,
            "VINCULADO"
          );

          assert.equal(resultado.repetida, false);
          assert.equal(
            resultado.generaMovimiento,
            false
          );

          const actual =
            await MovilidadIngreso.findById(
              ingreso._id
            ).lean();

          const venta =
            await Venta.findById(
              cobro.venta._id
            ).lean();

          assert.equal(
            String(actual.vinculoContable.ventaId),
            String(venta._id)
          );

          assert.equal(
            String(
              venta.metadata
                .grukMovilidadVinculo.ingresoId
            ),
            String(ingreso._id)
          );

          assert.deepEqual(
            actual.distribucion,
            distribucion
          );
        }
      );

      await control(
        "03 - Veinte reintentos concurrentes",
        async () => {
          const resultados = await Promise.all(
            Array.from({ length: 20 }, () =>
              vincular(ingreso, cobro)
            )
          );

          for (const resultado of resultados) {
            assert.equal(
              resultado.repetida,
              true
            );
          }

          assert.equal(
            await Venta.countDocuments(),
            1
          );

          assert.equal(
            await Movimiento.countDocuments(),
            1
          );
        }
      );

      await control(
        "04 - Rechaza otro usuario",
        async () => {
          await assert.rejects(
            vincular(ingreso, cobro, {
              ...scope,
              usuarioId: oid()
            }),
            { code: "INGRESO_NO_ENCONTRADO" }
          );
        }
      );

      await control(
        "05 - Rechaza otra empresa",
        async () => {
          await assert.rejects(
            vincular(ingreso, cobro, {
              ...scope,
              empresaId: oid()
            }),
            { code: "INGRESO_NO_ENCONTRADO" }
          );
        }
      );

      await control(
        "06 - Rechaza otra sede",
        async () => {
          await assert.rejects(
            vincular(ingreso, cobro, {
              ...scope,
              sedeId: oid()
            }),
            { code: "INGRESO_NO_ENCONTRADO" }
          );
        }
      );

      await control(
        "07 - Rechaza cobro sin evidencia",
        async () => {
          const i = await crearIngreso();

          const c = await crearCobro(i, {
            origenVerificado: false
          });

          await assert.rejects(
            vincular(i, c),
            {
              code: "ORIGEN_MOVILIDAD_NO_VERIFICADO"
            }
          );
        }
      );

      await control(
        "08 - Rechaza diferencia monetaria",
        async () => {
          const i = await crearIngreso();

          const c = await crearCobro(i, {
            total: 100000.01
          });

          await assert.rejects(
            vincular(i, c),
            { code: "IMPORTE_NO_COINCIDE" }
          );
        }
      );

      await control(
        "09 - Rechaza cobro de otro usuario",
        async () => {
          const i = await crearIngreso();

          const c = await crearCobro(i, {
            usuarioCaja: oid()
          });

          await assert.rejects(
            vincular(i, c),
            { code: "COBRO_USUARIO_INCOMPATIBLE" }
          );
        }
      );

      await control(
        "10 - Rechaza propina como venta",
        async () => {
          const i = await crearIngreso(
            scope,
            { tipo: "propina" }
          );

          const c = await crearCobro(i);

          await assert.rejects(
            vincular(i, c),
            {
              code: "INGRESO_REQUIERE_CLASIFICACION"
            }
          );
        }
      );

      await control(
        "11 - Rechaza cobro anulado",
        async () => {
          const i = await crearIngreso();

          const c = await crearCobro(i, {
            estado: "anulada"
          });

          await assert.rejects(
            vincular(i, c),
            { code: "COBRO_REQUIERE_CONCILIACION" }
          );
        }
      );

      await control(
        "12 - Un ingreso no admite dos cobros",
        async () => {
          const segundo =
            await crearCobro(ingreso);

          await assert.rejects(
            vincular(ingreso, segundo),
            { code: "INGRESO_YA_VINCULADO" }
          );

          const venta =
            await Venta.findById(
              segundo.venta._id
            ).lean();

          assert.equal(
            venta.metadata.grukMovilidadVinculo,
            undefined
          );
        }
      );

      await control(
        "13 - Indice impide duplicar venta",
        async () => {
          const otro = await crearIngreso();

          await assert.rejects(
            MovilidadIngreso.updateOne(
              { _id: otro._id },
              {
                $set: {
                  vinculoContable: {
                    ventaId: cobro.venta._id,
                    movimientoId: oid(),
                    version: 1
                  }
                }
              },
              { runValidators: true }
            ),
            { code: 11000 }
          );
        }
      );

      await control(
        "14 - Indice impide duplicar movimiento",
        async () => {
          const otro = await crearIngreso();

          await assert.rejects(
            MovilidadIngreso.updateOne(
              { _id: otro._id },
              {
                $set: {
                  vinculoContable: {
                    ventaId: oid(),
                    movimientoId:
                      cobro.movimiento._id,
                    version: 1
                  }
                }
              },
              { runValidators: true }
            ),
            { code: 11000 }
          );
        }
      );

      await control(
        "15 - Rollback ante fallo de venta",
        async () => {
          const i = await crearIngreso();
          const c = await crearCobro(i);

          const original = Venta.updateOne;

          Venta.updateOne = async () => {
            throw new Error(
              "FALLO_TRANSACCIONAL_CONTROLADO"
            );
          };

          try {
            await assert.rejects(
              vincular(i, c),
              /FALLO_TRANSACCIONAL_CONTROLADO/
            );
          } finally {
            Venta.updateOne = original;
          }

          const actual =
            await MovilidadIngreso.findById(
              i._id
            ).lean();

          assert.equal(
            actual.vinculoContable,
            undefined
          );

          const recuperado =
            await vincular(i, c);

          assert.equal(
            recuperado.estado,
            "VINCULADO"
          );
        }
      );

      await control(
        "16 - Dos cobros concurrentes para un ingreso",
        async () => {
          const i = await crearIngreso();

          const a = await crearCobro(i);
          const b = await crearCobro(i);

          const resultados =
            await Promise.allSettled([
              vincular(i, a),
              vincular(i, b)
            ]);

          assert.equal(
            resultados.filter(
              r => r.status === "fulfilled"
            ).length,
            1
          );

          assert.equal(
            resultados.filter(
              r => r.status === "rejected"
            ).length,
            1
          );

          assert.equal(
            await Venta.countDocuments({
              "metadata.grukMovilidadVinculo.ingresoId":
                i._id
            }),
            1
          );
        }
      );

      await control(
        "17 - Detecta devolucion posterior",
        async () => {
          await Movimiento.create({
            empresaId: scope.empresaId,
            sedeId: scope.sedeId,
            origenTipo: "VENTA",
            origenId: cobro.venta._id,
            tipoAsiento: "REVERSION",
            movimientoOriginalId:
              cobro.movimiento._id,
            cuentaTesoreriaId: null,
            estadoAsignacionCuenta:
              "SIN_ASIGNAR",
            direccion: "SALIDA",
            monto: 1000,
            moneda: "COP",
            concepto: "Devolucion de prueba",
            metodoPago: "efectivo",
            claveIdempotencia:
              randomBytes(32).toString("hex"),
            confirmadoAt: new Date(),
            createdBy: scope.usuarioId,
            deletedAt: null
          });

          await assert.rejects(
            vincular(ingreso, cobro),
            { code: "COBRO_CON_DEVOLUCIONES" }
          );
        }
      );

      await control(
        "18 - Conserva distribucion historica",
        async () => {
          const actual =
            await MovilidadIngreso.findById(
              ingreso._id
            ).lean();

          assert.equal(
            actual.montoMinor,
            montoMinor
          );

          assert.deepEqual(
            actual.distribucion,
            distribucion
          );

          assert.equal(
            actual.distribucion.gananciaMinor,
            1000000
          );
        }
      );

      await control(
        "19 - Rechaza movimiento de salida",
        async () => {
          const i = await crearIngreso();
          const c = await crearCobro(i);

          await Movimiento.updateOne(
            { _id: c.movimiento._id },
            { $set: { direccion: "SALIDA" } },
            { runValidators: true }
          );

          await assert.rejects(
            vincular(i, c),
            { code: "MOVIMIENTO_INCONSISTENTE" }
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
        "20 - Rechaza movimiento eliminado",
        async () => {
          const i = await crearIngreso();
          const c = await crearCobro(i);

          await Movimiento.updateOne(
            { _id: c.movimiento._id },
            { $set: { deletedAt: new Date() } },
            { runValidators: true }
          );

          await assert.rejects(
            vincular(i, c),
            { code: "CONFIRMACION_NO_INEQUIVOCA" }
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
          /^gruk_vinculo_test_[a-f0-9]{24}$/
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
