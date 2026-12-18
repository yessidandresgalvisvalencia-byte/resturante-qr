"use strict";

const mongoose = require("mongoose");
const Gasto = require("../../models/Gasto");

const {
  registrarGastoEnTransaccion,
  notificarGastoConfirmado
} = require("../gastos/gastos.service");

const {
  construirIdentidadContable,
  verificarRepeticion
} = require("./identidad-contable.service");

function fallar(codigo, estado = 409) {
  const error = new Error(codigo);
  error.code = codigo;
  error.estado = estado;
  throw error;
}

function crearIntegradorGasto({ MovilidadGasto }) {
  if (
    !MovilidadGasto ||
    MovilidadGasto.db !== Gasto.db
  ) {
    fallar("CONEXION_CONTABLE_INCOMPATIBLE", 500);
  }

  async function registrar(scope, datos, operacion) {
    const identidad = construirIdentidadContable({
      scope,
      operacion,
      tipo: "GASTO"
    });

    if (
      !Number.isSafeInteger(datos.valorMinor) ||
      datos.valorMinor <= 0
    ) {
      fallar("MONTO_CONTABLE_INVALIDO", 400);
    }

    // El contrato central existente utiliza pesos COP.
    // No convertir monedas sin una tasa autorizada.
    if (scope.moneda !== "COP") {
      fallar("MONEDA_CONTABLE_NO_COMPATIBLE", 400);
    }

    const monto = datos.valorMinor / 100;

    if (
      Math.round(monto * 100) !== datos.valorMinor
    ) {
      fallar("PRECISION_CONTABLE_INVALIDA", 400);
    }

    const fecha = new Date(datos.fecha);

    if (!Number.isFinite(fecha.getTime())) {
      fallar("FECHA_CONTABLE_INVALIDA", 400);
    }

    const filtro = {
      empresaId: identidad.empresaId,
      sedeId: identidad.sedeId,
      usuarioId: identidad.usuarioId,
      operationKey: identidad.operationKey
    };

    const filtroCentral = {
      _id: identidad.origenId,
      empresaId: identidad.empresaId,
      sedeId: identidad.sedeId
    };

    async function recuperar(session) {
      const movilidad = await MovilidadGasto
        .findOne(filtro)
        .session(session)
        .lean();

      const central = await Gasto
        .findOne(filtroCentral)
        .session(session)
        .lean();

      if (!movilidad && !central) {
        return null;
      }

      if (!movilidad || !central) {
        fallar("CONCILIACION_CONTABLE_REQUERIDA");
      }

      if (
        movilidad.payloadHash !==
        identidad.payloadHash
      ) {
        fallar("MOVILIDAD_EVENT_CONFLICT");
      }

      verificarRepeticion(
        central.metadata?.grukMovilidadIdentidad,
        identidad
      );

      if (
        movilidad.moneda !== scope.moneda ||
        movilidad.valorMinor !== datos.valorMinor ||
        Math.round(central.monto * 100) !==
          movilidad.valorMinor ||
        central.origen !== "movilidad" ||
        central.categoria !== movilidad.categoria
      ) {
        fallar("CONCILIACION_CONTABLE_INCONSISTENTE");
      }

      return {
        gasto: movilidad,
        gastoContableId: String(central._id),
        repetida: true,
        estadoContable: "REGISTRADO"
      };
    }

    const session = await Gasto.db.startSession();

    let resultado;
    let notificacion;

    try {
      try {
        resultado = await session.withTransaction(
          async () => {
            // withTransaction puede repetir el callback.
            notificacion = null;

            const anterior = await recuperar(session);

            if (anterior) {
              return anterior;
            }

            const [movilidad] =
              await MovilidadGasto.create([{
                ...filtro,
                moneda: scope.moneda,
                categoria: datos.categoria,
                valorMinor: datos.valorMinor,
                descripcion: datos.descripcion,
                fecha,
                payloadHash: identidad.payloadHash
              }], { session });

            notificacion =
              await registrarGastoEnTransaccion({
                empresaId: identidad.empresaId,
                sedeId: identidad.sedeId,
                concepto:
                  datos.descripcion ||
                  `Movilidad: ${datos.categoria}`,
                categoria: datos.categoria,
                monto,
                fecha,
                estadoPago: "desconocido",
                metodoPago: "",
                origen: "movilidad",
                metadata: {
                  movilidadGastoId:
                    String(movilidad._id),
                  moneda: scope.moneda,
                  valorMinor: datos.valorMinor
                }
              }, session, {
                identidadContable: identidad
              });

            return {
              gasto: movilidad.toObject(),
              gastoContableId:
                String(notificacion.gasto._id),
              repetida: false,
              estadoContable: "REGISTRADO"
            };
          },
          {
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" }
          }
        );
      } catch (error) {
        notificacion = null;

        if (error?.code !== 11000) {
          throw error;
        }

        // Recuperar el registro ganador en una nueva
        // transaccion, nunca dentro de la abortada.
        resultado = await session.withTransaction(
          () => recuperar(session),
          {
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" }
          }
        );

        if (!resultado) {
          throw error;
        }
      }
    } finally {
      await session.endSession();
    }

    if (notificacion && !resultado.repetida) {
      try {
        notificarGastoConfirmado(notificacion);
      } catch {
        // El commit ya fue confirmado.
        // No presentar el gasto como no registrado.
        resultado.notificacionPendiente = true;
      }
    }

    return resultado;
  }

  return Object.freeze({ registrar });
}

module.exports = Object.freeze({
  crearIntegradorGasto
});
