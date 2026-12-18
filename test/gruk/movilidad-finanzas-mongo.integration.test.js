"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");

const models = require("../../models/MovilidadFinanzas");

const { crearServicio } =
  require("../../core/movilidad/finanzas.service");

const { buildOperationIdentity } =
  require("../../core/offline/offlineMovilidadIdentity.contract");

const URI = process.env.TEST_MONGO_URI;

const permitidas = new Set([
  "mongodb://127.0.0.1:27028/gruk_test?replicaSet=grukTestRS",
  "mongodb://127.0.0.1:27017/?replicaSet=rs0"
]);

const id = () =>
  new mongoose.Types.ObjectId().toString();

const perfil = {
  propiedad: "financiado",
  arriendoMensualMinor: 30000000,
  cuotaVehiculoMensualMinor: 45000000,
  liquidacionTerceroMensualMinor: 0,
  saldoPendienteMinor: 500000000,
  acreedor: "Acreedor de prueba",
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

function operacion(scope, payload, eventId) {
  return buildOperationIdentity({
    context: {
      empresaId: scope.empresaId,
      sedeId: scope.sedeId,
      actorId: scope.usuarioId
    },
    eventId,
    payload
  });
}

test(
  "Movilidad financiera: persistencia MongoDB real",
  {
    skip: !permitidas.has(URI)
      ? "Requiere MongoDB local autorizado"
      : false,
    timeout: 120000
  },
  async t => {

    const dbName =
      "gruk_movilidad_fin_test_" +
      crypto.randomBytes(12).toString("hex");

    try {
      await mongoose.connect(URI, {
        dbName,
        serverSelectionTimeoutMS: 10000
      });

      assert.equal(
        mongoose.connection.name,
        dbName
      );

      await Promise.all([
        models.MovilidadPerfil.init(),
        models.MovilidadIngreso.init(),
        models.MovilidadGasto.init()
      ]);

      const servicio = crearServicio({ models });

      const A = {
        empresaId: id(),
        sedeId: id(),
        usuarioId: id(),
        moneda: "COP"
      };

      const B = {
        ...A,
        empresaId: id()
      };

      const C = {
        ...A,
        sedeId: id()
      };

      const D = {
        ...A,
        usuarioId: id()
      };

      const ingreso = {
        montoMinor: 10000000,
        tipo: "viaje",
        descripcion: "Servicio financiero de prueba"
      };

      const eventoIngreso =
        "01ARZ3NDEKTSV4RRFFQ69G5FAV";

      const eventoGasto =
        "01ARZ3NDEKTSV4RRFFQ69G5FAW";

      const gasto = {
        categoria: "combustible",
        valorMinor: 2000000,
        descripcion: "Combustible de prueba"
      };

      await t.test(
        "01. Perfil financiero persistido realmente",
        async () => {
          await servicio.guardarPerfil(A, perfil);

          const resultado =
            await servicio.obtenerPerfil(A);

          assert.equal(
            resultado.propiedad,
            "financiado"
          );

          assert.equal(
            resultado.cuotaVehiculoMensualMinor,
            45000000
          );

          assert.equal(
            resultado.saldoPendienteMinor,
            500000000
          );
        }
      );

      await t.test(
        "02. Registro concurrente de ingreso sin duplicacion",
        async () => {
          const resultados = await Promise.all(
            Array.from({ length: 20 }, () =>
              servicio.registrarIngreso(
                A,
                ingreso,
                operacion(A, ingreso, eventoIngreso)
              )
            )
          );

          assert.equal(
            resultados.filter(r => !r.repetida).length,
            1
          );

          assert.equal(
            await models.MovilidadIngreso.countDocuments(),
            1
          );
        }
      );

      await t.test(
        "03. Distribucion monetaria exacta persistida",
        async () => {
          const registro =
            await models.MovilidadIngreso.findOne().lean();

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
        }
      );

      await t.test(
        "04. Rechaza alteracion de una operacion registrada",
        async () => {
          const alterado = {
            ...ingreso,
            montoMinor: 99999999
          };

          await assert.rejects(
            servicio.registrarIngreso(
              A,
              alterado,
              operacion(A, alterado, eventoIngreso)
            ),
            { code: "MOVILIDAD_EVENT_CONFLICT" }
          );

          assert.equal(
            await models.MovilidadIngreso.countDocuments(),
            1
          );
        }
      );

      await t.test(
        "05. Gasto concurrente sin duplicacion",
        async () => {
          const resultados = await Promise.all(
            Array.from({ length: 20 }, () =>
              servicio.registrarGasto(
                A,
                gasto,
                operacion(A, gasto, eventoGasto)
              )
            )
          );

          assert.equal(
            resultados.filter(r => !r.repetida).length,
            1
          );

          assert.equal(
            await models.MovilidadGasto.countDocuments(),
            1
          );
        }
      );

      await t.test(
        "06. Cuenta virtual reconciliada con registros",
        async () => {
          const cuenta =
            await servicio.obtenerCuenta(A);

          assert.equal(
            cuenta.totalIngresosMinor,
            10000000
          );

          assert.equal(
            cuenta.totalGastosMinor,
            2000000
          );

          assert.equal(
            cuenta.saldos.operacionMinor,
            5800000
          );

          assert.equal(
            cuenta.controlFinanciero.saldoVirtualNetoMinor,
            8000000
          );

          assert.equal(
            cuenta.controlFinanciero.gananciaProtegidaMinor,
            1000000
          );

          assert.equal(
            cuenta.controlFinanciero.deficitOperativoMinor,
            0
          );
        }
      );

      await t.test(
        "07. Aislamiento por empresa, sede y usuario",
        async () => {
          for (const scope of [B, C, D]) {
            await servicio.guardarPerfil(scope, perfil);

            const cuenta =
              await servicio.obtenerCuenta(scope);

            assert.equal(cuenta.totalIngresosMinor, 0);
            assert.equal(cuenta.totalGastosMinor, 0);

            assert.deepEqual(
              await servicio.listarIngresos(scope, 100),
              []
            );

            assert.deepEqual(
              await servicio.listarGastos(scope, 100),
              []
            );
          }
        }
      );

      await t.test(
        "08. Identidad de evento aislada entre empresas",
        async () => {
          await servicio.registrarIngreso(
            B,
            ingreso,
            operacion(B, ingreso, eventoIngreso)
          );

          assert.equal(
            await models.MovilidadIngreso.countDocuments(),
            2
          );

          const cuenta =
            await servicio.obtenerCuenta(A);

          assert.equal(
            cuenta.totalIngresosMinor,
            10000000
          );
        }
      );

      await t.test(
        "09. Proyeccion financiera sobre datos persistidos",
        async () => {
          const p =
            await servicio.obtenerProyeccion(A);

          assert.equal(
            p.naturaleza,
            "PROYECCION_NO_CONTABLE"
          );

          assert.equal(p.moneda, "COP");

          assert.equal(
            p.ingresos30dMinor,
            10000000
          );

          assert.equal(
            p.combustible.gastoReal30dMinor,
            2000000
          );

          assert.equal(
            p.obligaciones.cuotaVehiculoMensualMinor,
            45000000
          );

          assert.equal(
            p.obligaciones.saldoPendienteVehiculoMinor,
            500000000
          );

          assert.equal(
            p.recomendacion.aplicacionAutomatica,
            false
          );
        }
      );

      await t.test(
        "10. Cambiar porcentajes no altera el pasado",
        async () => {
          const antes =
            await servicio.listarIngresos(A, 100);

          await servicio.guardarPerfil(A, {
            ...perfil,
            porcentajes: {
              gananciaBps: 1500,
              compensacionDuenoBps: 600,
              impuestosBps: 600
            }
          });

          const despues =
            await servicio.listarIngresos(A, 100);

          assert.deepEqual(
            despues[0].distribucion,
            antes[0].distribucion
          );

          assert.deepEqual(
            despues[0].porcentajes,
            antes[0].porcentajes
          );
        }
      );

      await t.test(
        "11. Deficit operativo conserva ganancia protegida",
        async () => {
          const adicional = {
            categoria: "mantenimiento",
            valorMinor: 9000000,
            descripcion: "Reparacion extraordinaria"
          };

          await servicio.registrarGasto(
            A,
            adicional,
            operacion(
              A,
              adicional,
              "01ARZ3NDEKTSV4RRFFQ69G5FAX"
            )
          );

          const cuenta =
            await servicio.obtenerCuenta(A);

          assert.equal(
            cuenta.controlFinanciero.deficitOperativoMinor,
            3200000
          );

          assert.equal(
            cuenta.controlFinanciero.gananciaProtegidaMinor,
            1000000
          );

          assert.equal(
            cuenta.controlFinanciero.saldoVirtualNetoMinor,
            -1000000
          );

          assert.equal(
            cuenta.controlFinanciero.operacionDisponibleMinor,
            0
          );
        }
      );

      await t.test(
        "12. Persistencia despues de reconectar MongoDB",
        async () => {
          await mongoose.disconnect();

          await mongoose.connect(URI, {
            dbName,
            serverSelectionTimeoutMS: 10000
          });

          const cuenta =
            await servicio.obtenerCuenta(A);

          assert.equal(
            cuenta.totalIngresosMinor,
            10000000
          );

          assert.equal(
            cuenta.totalGastosMinor,
            11000000
          );

          assert.equal(
            cuenta.saldos.gananciaMinor,
            1000000
          );
        }
      );

    } finally {
      try {
        if (
          mongoose.connection.readyState === 1 &&
          mongoose.connection.name === dbName &&
          /^gruk_movilidad_fin_test_[a-f0-9]{24}$/.test(dbName)
        ) {
          await mongoose.connection.dropDatabase();
          console.log(
            "BASE FINANCIERA TEMPORAL: ELIMINADA"
          );
        }
      } finally {
        await mongoose.disconnect();
      }
    }
  }
);
