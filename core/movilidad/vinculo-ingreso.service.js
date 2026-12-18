"use strict";

const mongoose = require("mongoose");

const {
  verificarConciliacion
} = require("./conciliacion-ingreso.service");

function fallar(codigo, estado = 409) {
  const error = new Error(codigo);
  error.code = codigo;
  error.estado = estado;
  throw error;
}

function oid(valor) {
  const texto = String(valor ?? "");

  if (!/^[a-f0-9]{24}$/i.test(texto)) {
    fallar("IDENTIFICADOR_INVALIDO", 400);
  }

  return new mongoose.Types.ObjectId(texto);
}

function minor(valor) {
  if (
    typeof valor !== "number" ||
    !Number.isFinite(valor) ||
    valor <= 0
  ) {
    fallar("IMPORTE_CENTRAL_INVALIDO");
  }

  const resultado = Math.round(valor * 100);

  if (
    !Number.isSafeInteger(resultado) ||
    resultado / 100 !== valor
  ) {
    fallar("PRECISION_CENTRAL_INVALIDA");
  }

  return resultado;
}

function crearVinculador({
  MovilidadIngreso,
  Venta,
  Movimiento
}) {
  if (
    !MovilidadIngreso ||
    !Venta ||
    !Movimiento ||
    MovilidadIngreso.db !== Venta.db ||
    Venta.db !== Movimiento.db
  ) {
    fallar("CONEXION_CONTABLE_INCOMPATIBLE", 500);
  }

  async function vincular({
    scope,
    ingresoId,
    ventaId
  }) {
    if (scope?.moneda !== "COP") {
      fallar("MONEDA_NO_COMPATIBLE", 400);
    }

    const empresaId = oid(scope.empresaId);
    const sedeId = oid(scope.sedeId);
    const usuarioId = oid(scope.usuarioId);

    const alcance = { empresaId, sedeId };

    const filtroIngreso = {
      ...alcance,
      usuarioId,
      _id: oid(ingresoId)
    };

    const filtroVenta = {
      ...alcance,
      _id: oid(ventaId),
      origen: "caja_manual"
    };

    const session = await Venta.db.startSession();

    try {
      return await session.withTransaction(
        async () => {
          const ingreso =
            await MovilidadIngreso.findOne(
              filtroIngreso
            ).session(session).lean();

          if (!ingreso) {
            fallar("INGRESO_NO_ENCONTRADO", 404);
          }

          if (
            ingreso.tipo !== "viaje" ||
            ingreso.moneda !== "COP"
          ) {
            fallar("INGRESO_REQUIERE_CLASIFICACION");
          }

          const venta =
            await Venta.findOne(
              filtroVenta
            ).session(session).lean();

          if (!venta) {
            fallar("COBRO_NO_ENCONTRADO", 404);
          }

          if (
            String(venta.metadata?.usuarioCaja)
              !== String(usuarioId)
          ) {
            fallar("COBRO_USUARIO_INCOMPATIBLE", 403);
          }

          if (
            venta.estado !== "pagada" ||
            venta.metodoPago === "mixto"
          ) {
            fallar("COBRO_REQUIERE_CONCILIACION");
          }

          if (
            minor(venta.total) !== ingreso.montoMinor
          ) {
            fallar("IMPORTE_NO_COINCIDE");
          }

          const filtroMovimiento = {
            ...alcance,
            origenTipo: "VENTA",
            origenId: venta._id,
            deletedAt: null
          };

          const confirmaciones =
            await Movimiento.find({
              ...filtroMovimiento,
              tipoAsiento: "CONFIRMACION"
            })
              .limit(2)
              .session(session)
              .lean();

          if (confirmaciones.length !== 1) {
            fallar("CONFIRMACION_NO_INEQUIVOCA");
          }

          const movimiento = confirmaciones[0];

          if (
            movimiento.direccion !== "ENTRADA" ||
            movimiento.moneda !== "COP" ||
            minor(movimiento.monto)
              !== ingreso.montoMinor ||
            !movimiento.confirmadoAt ||
            !Number.isFinite(
              new Date(
                movimiento.confirmadoAt
              ).getTime()
            )
          ) {
            fallar("MOVIMIENTO_INCONSISTENTE");
          }

          const reverso =
            await Movimiento.exists({
              ...filtroMovimiento,
              tipoAsiento: "REVERSION"
            }).session(session);

          if (reverso) {
            fallar("COBRO_CON_DEVOLUCIONES");
          }

          // La evidencia debe existir previamente
          // en el registro central, generada por
          // un flujo autorizado del servidor.
          const evidenciaOrigen =
            venta.metadata?.grukMovilidadOrigen;

          if (
            evidenciaOrigen?.naturaleza
              !== "SERVICIO_MOVILIDAD" ||
            String(evidenciaOrigen?.ingresoId)
              !== String(ingreso._id) ||
            String(evidenciaOrigen?.usuarioId)
              !== String(usuarioId)
          ) {
            fallar("ORIGEN_MOVILIDAD_NO_VERIFICADO");
          }

          verificarConciliacion({
            scope,
            ingreso,
            evidencia: {
              empresaId: venta.empresaId,
              sedeId: venta.sedeId,
              usuarioId: evidenciaOrigen.usuarioId,
              movilidadIngresoId:
                evidenciaOrigen.ingresoId,
              movimientoId: movimiento._id,
              moneda: movimiento.moneda,
              naturaleza: evidenciaOrigen.naturaleza,
              estado: "CONFIRMADO",
              montoMinor: minor(movimiento.monto),
              anulado: false,
              revertido: false,
              fecha: movimiento.confirmadoAt
            }
          });

          const vinculo =
            venta.metadata?.grukMovilidadVinculo;

          if (
            vinculo &&
            (
              String(vinculo.ingresoId)
                !== String(ingreso._id) ||
              String(vinculo.usuarioId)
                !== String(usuarioId) ||
              String(vinculo.movimientoId)
                !== String(movimiento._id) ||
              vinculo.montoMinor
                !== ingreso.montoMinor
            )
          ) {
            fallar("COBRO_YA_VINCULADO");
          }

          // La actualizacion del ingreso funciona
          // como bloqueo transaccional.
          //
          // No modifica sus importes ni reservas.
          const bloqueo =
            await MovilidadIngreso.updateOne(
              {
                ...filtroIngreso,
                $or: [
                  {
                    "vinculoContable.ventaId": {
                      $exists: false
                    }
                  },
                  {
                    "vinculoContable.ventaId":
                      venta._id
                  }
                ]
              },
              {
                $set: {
                  vinculoContable: {
                    ventaId: venta._id,
                    movimientoId: movimiento._id,
                    version: 1
                  }
                }
              },
              {
                session,
                runValidators: true
              }
            );

          if (bloqueo.matchedCount !== 1) {
            fallar("INGRESO_YA_VINCULADO");
          }

          if (!vinculo) {
            const actualizacion =
              await Venta.updateOne(
                {
                  ...filtroVenta,
                  estado: "pagada",
                  "metadata.grukMovilidadVinculo": {
                    $exists: false
                  }
                },
                {
                  $set: {
                    "metadata.grukMovilidadVinculo": {
                      version: 1,
                      ingresoId: ingreso._id,
                      usuarioId,
                      movimientoId: movimiento._id,
                      montoMinor: ingreso.montoMinor,
                      moneda: "COP",
                      fecha: new Date()
                    }
                  }
                },
                { session }
              );

            if (
              actualizacion.matchedCount !== 1
            ) {
              fallar("CONFLICTO_DE_VINCULACION");
            }
          }

          return {
            estado: "VINCULADO",
            ingresoId: String(ingreso._id),
            ventaId: String(venta._id),
            movimientoId: String(movimiento._id),
            montoMinor: ingreso.montoMinor,
            moneda: "COP",
            repetida: Boolean(vinculo),
            generaMovimiento: false,

            // Una devolucion posterior obliga
            // a verificar nuevamente la vigencia.
            requiereRevalidacion: true
          };
        },
        {
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" }
        }
      );
    } finally {
      await session.endSession();
    }
  }

  return Object.freeze({ vincular });
}

module.exports = Object.freeze({
  crearVinculador,
  minor
});
