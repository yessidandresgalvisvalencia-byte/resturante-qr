"use strict";

const mongoose = require("mongoose");
const Gasto = require("../../models/Gasto");
const {
  registrarMovimientoDesdeEvento,
  construirCandidatoDesdeEvento
} = require("../finanzas/caja.service");
const eventBus = require("../eventos/eventBus");

const {
  nextPaymentVersion
} = require("../costos/costos.expense.version");


async function transaccionGasto(fn) {
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(
      () => fn(session),
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary"
      }
    );
  } finally {
    await session.endSession();
  }
}

async function contabilizarGasto(eventName, payload, session) {
  const event = {
    eventName,
    payload,
    occurredAt: new Date()
  };

  const candidato = construirCandidatoDesdeEvento(event);

  if (!candidato && payload.estadoPago === "pagado") {
    throw Error("GASTO_CONTABILIZACION_NO_ACREDITADA");
  }

  const resultado = await registrarMovimientoDesdeEvento(
    event, { session, emitirEvento: false }
  );

  if (candidato && resultado.ignorado) {
    throw Error("GASTO_CONTABILIZACION_NO_ACREDITADA");
  }

  return resultado;
}

function notificarGasto(eventName, payload, resultado) {
  if (!payload) return;

  if (resultado?.creado && resultado.movimiento) {
    const m = resultado.movimiento;
    try {
      eventBus.emit("CAJA_MOVIMIENTO_REGISTRADO", {
        empresaId: m.empresaId,
        sedeId: m.sedeId,
        movimientoId: m._id,
        origenTipo: m.origenTipo,
        origenId: m.origenId,
        direccion: m.direccion,
        tipoAsiento: m.tipoAsiento,
        monto: m.monto,
        fecha: m.confirmadoAt
      });
    } catch (error) {
      console.error("GRUK CAJA: fallo de notificacion",
        error.message);
    }
  }

  try {
    eventBus.emit(eventName, payload);
  } catch (error) {
    console.error("GRUK Gastos: fallo de notificacion",
      error.message);
  }
}

async function registrarGastoEnTransaccion({
  empresaId,
  sedeId = null,
  concepto,
  categoria,
  monto,
  metodoPago = "",
  estadoPago = "desconocido",
  fechaVencimientoPago = null,
  proveedor = "",
  fecha = new Date(),
  origen = "manual",
  metadata = {}
}, session, opciones = {}) {
  /*
   * GRUK V2000: unidad transaccional reutilizable.
   * El llamador administra la transaccion y sus reintentos.
   * No emitir eventos antes de confirmar el commit.
   */
  if (
    !session ||
    typeof session.inTransaction !== "function" ||
    !session.inTransaction()
  ) {
    const error = new Error(
      "GASTO_TRANSACCION_ACTIVA_REQUERIDA"
    );
    error.code = "GASTO_TRANSACCION_ACTIVA_REQUERIDA";
    throw error;
  }

  const identidad = opciones.identidadContable;

  let identidadPersistente = {};

  if (identidad !== undefined) {
    const {
      construirIdentidadContable,
      verificarRepeticion
    } = require(
      "../movilidad/identidad-contable.service"
    );

    const errorIdentidad = () => {
      const error = new Error(
        "GASTO_IDENTIDAD_CONTABLE_INVALIDA"
      );

      error.code =
        "GASTO_IDENTIDAD_CONTABLE_INVALIDA";

      return error;
    };

    if (
      !identidad ||
      identidad.tipo !== "GASTO" ||
      identidad.empresaId !== String(empresaId) ||
      identidad.sedeId !== String(sedeId)
    ) {
      throw errorIdentidad();
    }

    const reconstruida =
      construirIdentidadContable({
        scope: {
          empresaId,
          sedeId,
          usuarioId: identidad.usuarioId
        },
        operacion: {
          operationKey: identidad.operationKey,
          payloadHash: identidad.payloadHash
        },
        tipo: "GASTO"
      });

    verificarRepeticion(
      identidad,
      reconstruida
    );

    identidadPersistente = {
      _id: new mongoose.Types.ObjectId(
        reconstruida.origenId
      )
    };

    metadata = {
      ...metadata,
      grukMovilidadIdentidad: {
        ...reconstruida
      }
    };
  }

  const [gasto] = await Gasto.create([{
    ...identidadPersistente,
    empresaId,
    sedeId: sedeId || null,
    concepto,
    categoria,
    monto,
    metodoPago,
    estadoPago,
    fechaVencimientoPago:
      fechaVencimientoPago || null,
    proveedor,
    fecha,
    origen,
    metadata
  }], { session });

  const payload = {
      gastoId: gasto._id,
      empresaId: gasto.empresaId,
      sedeId: gasto.sedeId,
      concepto: gasto.concepto,
      categoria: gasto.categoria,
      monto: gasto.monto,
      metodoPago: gasto.metodoPago,
      estadoPago: gasto.estadoPago,
      fechaVencimientoPago:
        gasto.fechaVencimientoPago,
      proveedor: gasto.proveedor,
      fecha: gasto.fecha,
      origen: gasto.origen,
      sourceUpdatedAt: gasto.updatedAt,
      cajaReferencia:
        gasto.metadata?.cajaReferencia || null
  };

  const resultado = await contabilizarGasto(
    "GASTO_REGISTRADO", payload, session
  );

  return { gasto, payload, resultado };
}

function notificarGastoConfirmado(operacion) {
  if (!operacion?.gasto || !operacion?.payload) {
    throw new Error("GASTO_CONFIRMADO_INVALIDO");
  }

  notificarGasto(
    "GASTO_REGISTRADO",
    operacion.payload,
    operacion.resultado
  );
}

async function registrarGasto(datos) {
  const operacion = await transaccionGasto(
    session => registrarGastoEnTransaccion(datos, session)
  );

  notificarGastoConfirmado(operacion);

  return operacion.gasto;
}

async function actualizarEstadoPagoGasto({
  gastoId,
  empresaId,
  sedeId = null,
  estadoPago
}) {
  const operacion = await transaccionGasto(async session => {
  const filtro = {
    _id: gastoId,
    empresaId,
    estado: "registrado"
  };

  if (sedeId) {
    filtro.sedeId = sedeId;
  }

  let gasto = await Gasto.findOne(
    filtro
  ).select("+_grukCostosVersionPago").session(session);

  if (!gasto) {
    const error = new Error(
      "GASTO_NO_ENCONTRADO"
    );
    error.statusCode = 404;
    throw error;
  }

  const anterior =
    gasto.estadoPago ||
    "desconocido";

  if (anterior === estadoPago) {
    return { gasto };
  }

  const version = nextPaymentVersion(
    gasto
  );

  const estadoAnterior =
    gasto.estadoPago || "desconocido";

  const filtroConcurrente = {
    ...filtro,
    updatedAt: gasto.updatedAt,
    monto: gasto.monto,
    sedeId: gasto.sedeId ?? null
  };

  if (estadoAnterior === "desconocido") {

    filtroConcurrente.$or = [
      { estadoPago: "desconocido" },
      { estadoPago: { $exists: false } }
    ];

  } else {

    filtroConcurrente.estadoPago =
      estadoAnterior;
  }

  gasto = await Gasto.findOneAndUpdate(

    filtroConcurrente,

    {
      $set: {

        estadoPago,

        updatedAt: version.updatedAt,

        _grukCostosVersionPago:
          version.marker

      }
    },

    {
      session,
      returnDocument: "after",
      runValidators: true,
      timestamps: false
    }

  );

  if (!gasto) {

    const error = new Error(
      "GASTO_MODIFICADO_CONCURRENTEMENTE"
    );

    error.statusCode = 409;

    throw error;
  }

  const payload = {
        gastoId: gasto._id,
        empresaId: gasto.empresaId,
        sedeId: gasto.sedeId,
        concepto: gasto.concepto,
        categoria: gasto.categoria,
        monto: gasto.monto,
        metodoPago: gasto.metodoPago,
        estadoPagoAnterior: anterior,
        estadoPago: gasto.estadoPago,
        fechaVencimientoPago:
          gasto.fechaVencimientoPago,
        proveedor: gasto.proveedor,
        fecha: gasto.fecha,
        origen: gasto.origen,
        sourceUpdatedAt:
          gasto.updatedAt,
        cajaReferencia:
          gasto.metadata?.cajaReferencia || null
      };

  const resultado = await contabilizarGasto(
    "GASTO_PAGO_ACTUALIZADO", payload, session
  );

  return { gasto, payload, resultado };
  });

  notificarGasto("GASTO_PAGO_ACTUALIZADO",
    operacion.payload, operacion.resultado);

  return operacion.gasto;
}

module.exports = {
  registrarGasto,
  registrarGastoEnTransaccion,
  notificarGastoConfirmado,
  actualizarEstadoPagoGasto
};
