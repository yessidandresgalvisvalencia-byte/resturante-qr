"use strict";

const mongoose = require("mongoose");
const crypto = require("node:crypto");

const Venta = require("../../models/Venta");

const Movimiento = require(
  "../finanzas/models/MovimientoCaja"
);

const Cuenta = require(
  "../finanzas/models/CuentaTesoreria"
);

const {
  MovilidadIngreso
} = require("../../models/MovilidadFinanzas");

const {
  scope: autorizarCaja,
  validar: validarCaja
} = require("../finanzas/pagoCajaManual.service");

const {
  confirmarVentaEnTransaccion
} = require("../finanzas/caja.service");

const {
  verificarConciliacion
} = require("./conciliacion-ingreso.service");

const {
  verificarDistribucion
} = require("./ingreso-contable.contract");

const {
  emitirVentaCompletada
} = require("../../services/ventas.service");

function fallar(codigo, estado = 409) {
  const error = new Error(codigo);
  error.code = codigo;
  error.estado = estado;
  error.statusCode = estado;
  throw error;
}

function oid(valor) {
  if (
    typeof valor !== "string" ||
    !/^[a-f0-9]{24}$/i.test(valor)
  ) {
    fallar("IDENTIFICADOR_INVALIDO", 400);
  }

  return new mongoose.Types.ObjectId(valor);
}

function pesosExactos(montoMinor) {
  if (
    !Number.isSafeInteger(montoMinor) ||
    montoMinor <= 0
  ) {
    fallar("IMPORTE_CONTABLE_INVALIDO", 400);
  }

  const valor = BigInt(montoMinor);

  return (
    String(valor / 100n) +
    "." +
    String(valor % 100n).padStart(2, "0")
  );
}

function identidadCobro({
  empresaId,
  sedeId,
  usuarioId,
  ingresoId
}) {
  const identidad = [
    "GRUK",
    "MOVILIDAD",
    "COBRO",
    "V1",
    ...[
      empresaId,
      sedeId,
      usuarioId,
      ingresoId
    ].map(valor => String(oid(String(valor))))
  ];

  return crypto
    .createHash("sha256")
    .update(JSON.stringify(identidad))
    .digest("hex");
}

function validarSolicitud(body) {
  const permitidos = new Set([
    "ingresoId",
    "confirmacionCobro",
    "metodo",
    "cuentaId",
    "recibido",
    "cliente"
  ]);

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some(
      campo => !permitidos.has(campo)
    )
  ) {
    fallar("SOLICITUD_COBRO_INVALIDA", 400);
  }

  if (body.confirmacionCobro !== true) {
    fallar("CONFIRMACION_COBRO_REQUERIDA", 400);
  }

  oid(body.ingresoId);

  if (
    ![
      "efectivo",
      "transferencia",
      "tarjeta",
      "nequi",
      "daviplata",
      "otro"
    ].includes(body.metodo)
  ) {
    fallar("METODO_PAGO_INVALIDO", 400);
  }

  if (body.cuentaId != null) {
    oid(body.cuentaId);
  }

  if (
    body.cliente !== undefined &&
    (
      typeof body.cliente !== "string" ||
      body.cliente.trim().length > 120
    )
  ) {
    fallar("CLIENTE_INVALIDO", 400);
  }

  if (
    body.metodo === "efectivo" &&
    typeof body.recibido !== "string"
  ) {
    fallar("EFECTIVO_RECIBIDO_REQUERIDO", 400);
  }

  return Object.freeze({
    ingresoId: body.ingresoId.toLowerCase(),
    metodo: body.metodo,
    cuentaId: body.cuentaId
      ? body.cuentaId.toLowerCase()
      : null,
    recibido: body.recibido,
    cliente: body.cliente?.trim() || ""
  });
}

async function confirmarCobro(auth, body) {
  const autorizado = await autorizarCaja(auth);
  const solicitud = validarSolicitud(body);

  const scope = {
    empresaId: String(
      oid(autorizado.empresaId)
    ),
    sedeId: String(
      oid(autorizado.sedeId)
    ),
    usuarioId: String(
      oid(auth.usuarioId)
    ),
    moneda: "COP"
  };

  if (
    Venta.db !== MovilidadIngreso.db ||
    Venta.db !== Movimiento.db ||
    Venta.db !== Cuenta.db
  ) {
    fallar("CONEXION_CONTABLE_INCOMPATIBLE", 500);
  }

  const filtroIngreso = {
    empresaId: scope.empresaId,
    sedeId: scope.sedeId,
    usuarioId: scope.usuarioId,
    _id: solicitud.ingresoId
  };

  const identidad = identidadCobro({
    ...scope,
    ingresoId: solicitud.ingresoId
  });

  const origenId =
    new mongoose.Types.ObjectId(
      identidad.slice(0, 24)
    );

  const filtroVenta = {
    empresaId: scope.empresaId,
    sedeId: scope.sedeId,
    origen: "caja_manual",
    origenId
  };

  const session = await Venta.db.startSession();

  let resultado;
  let post = null;

  async function ejecutar() {
    post = null;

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

    verificarDistribucion(
      ingreso.montoMinor,
      ingreso.distribucion,
      ingreso.porcentajes
    );

    const total =
      pesosExactos(ingreso.montoMinor);

    const operacionId = [
      identidad.slice(0, 8),
      identidad.slice(8, 12),
      identidad.slice(12, 16),
      identidad.slice(16, 20),
      identidad.slice(20, 32)
    ].join("-");

    const pago = validarCaja({
      operacionId,
      cliente: solicitud.cliente,
      descripcion:
        ingreso.descripcion ||
        "Servicio de mensajeria",
      total,
      metodo: solicitud.metodo,
      cuentaId: solicitud.cuentaId,
      recibido: solicitud.recibido
    });

    const huella = crypto
      .createHash("sha256")
      .update(JSON.stringify({
        identidad,
        pago
      }))
      .digest("hex");

    let venta =
      await Venta.findOne(
        filtroVenta
      ).session(session);

    let movimiento;
    let repetida = false;

    if (venta) {
      repetida = true;

      const evidencia =
        venta.metadata?.grukMovilidadOrigen;

      if (
        evidencia?.identidad !== identidad ||
        evidencia?.huella !== huella ||
        String(evidencia?.ingresoId)
          !== String(ingreso._id) ||
        String(evidencia?.usuarioId)
          !== scope.usuarioId ||
        venta.estado !== "pagada"
      ) {
        fallar("COBRO_CONTABLE_CONFLICTIVO");
      }

      const confirmaciones =
        await Movimiento.find({
          empresaId: scope.empresaId,
          sedeId: scope.sedeId,
          origenTipo: "VENTA",
          origenId: venta._id,
          tipoAsiento: "CONFIRMACION",
          deletedAt: null
        })
          .limit(2)
          .session(session)
          .lean();

      if (confirmaciones.length !== 1) {
        fallar("CONFIRMACION_NO_INEQUIVOCA");
      }

      movimiento = confirmaciones[0];

      if (
        await Movimiento.exists({
          empresaId: scope.empresaId,
          sedeId: scope.sedeId,
          origenTipo: "VENTA",
          origenId: venta._id,
          tipoAsiento: "REVERSION",
          deletedAt: null
        }).session(session)
      ) {
        fallar("COBRO_CON_DEVOLUCIONES");
      }

    } else {
      if (ingreso.vinculoContable) {
        fallar("INGRESO_YA_VINCULADO");
      }

      let cuentaId = pago.cuentaId;

      if (!cuentaId) {
        const cuentas =
          await Cuenta.find({
            empresaId: scope.empresaId,
            sedeId: scope.sedeId,
            estado: "activa",
            deletedAt: null,
            moneda: "COP",
            metodosPagoAsociados: pago.metodo
          })
            .select("_id")
            .limit(2)
            .session(session)
            .lean();

        if (cuentas.length > 1) {
          fallar("CUENTA_TESORERIA_REQUERIDA");
        }

        if (cuentas.length === 1) {
          cuentaId = String(cuentas[0]._id);
        }
      }

      [venta] = await Venta.create([{
        ...filtroVenta,
        concepto: pago.descripcion,
        cantidad: 1,
        precioUnitario: pago.total,
        total: pago.total,
        metodoPago: pago.metodo,
        estado: "pagada",
        metadata: {
          huellaCaja: huella,
          clienteCaja: pago.cliente,
          recibido: pago.recibido,
          cambio: pago.cambio,
          usuarioCaja: scope.usuarioId,
          costoCongelado: false,
          costoFuente: "NO_CONFIGURADO",
          grukMovilidadOrigen: {
            version: 1,
            identidad,
            huella,
            naturaleza: "SERVICIO_MOVILIDAD",
            ingresoId: ingreso._id,
            usuarioId: scope.usuarioId
          }
        }
      }], { session });

      movimiento =
        await confirmarVentaEnTransaccion({
          venta,
          cuentaId,
          usuarioId: scope.usuarioId,
          session
        });

      post = venta;
    }

    if (
      movimiento.direccion !== "ENTRADA" ||
      movimiento.moneda !== "COP" ||
      movimiento.monto !== pago.total ||
      venta.total !== pago.total ||
      movimiento.metodoPago !== venta.metodoPago
    ) {
      fallar("MOVIMIENTO_INCONSISTENTE");
    }

    verificarConciliacion({
      scope,
      ingreso,
      evidencia: {
        empresaId: venta.empresaId,
        sedeId: venta.sedeId,
        usuarioId: scope.usuarioId,
        movilidadIngresoId: ingreso._id,
        movimientoId: movimiento._id,
        moneda: movimiento.moneda,
        naturaleza: "SERVICIO_MOVILIDAD",
        estado: "CONFIRMADO",
        montoMinor: Math.round(
          movimiento.monto * 100
        ),
        anulado: false,
        revertido: false,
        fecha: movimiento.confirmadoAt
      }
    });

    if (repetida) {
      const vinculo =
        venta.metadata?.grukMovilidadVinculo;

      if (
        String(ingreso.vinculoContable?.ventaId)
          !== String(venta._id) ||
        String(
          ingreso.vinculoContable?.movimientoId
        ) !== String(movimiento._id) ||
        String(vinculo?.ingresoId)
          !== String(ingreso._id) ||
        String(vinculo?.movimientoId)
          !== String(movimiento._id) ||
        String(vinculo?.usuarioId)
          !== scope.usuarioId ||
        vinculo?.montoMinor
          !== ingreso.montoMinor
      ) {
        fallar("CONCILIACION_CONTABLE_REQUERIDA");
      }

    } else {
      const cambio =
        await MovilidadIngreso.updateOne(
          {
            ...filtroIngreso,
            vinculoContable: {
              $exists: false
            }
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

      if (cambio.matchedCount !== 1) {
        fallar("INGRESO_YA_VINCULADO");
      }

      const central = await Venta.updateOne(
        {
          ...filtroVenta,
          _id: venta._id,
          "metadata.grukMovilidadVinculo": {
            $exists: false
          }
        },
        {
          $set: {
            "metadata.grukMovilidadVinculo": {
              version: 1,
              ingresoId: ingreso._id,
              usuarioId: scope.usuarioId,
              movimientoId: movimiento._id,
              montoMinor: ingreso.montoMinor,
              moneda: "COP",
              fecha: new Date()
            }
          }
        },
        { session }
      );

      if (central.matchedCount !== 1) {
        fallar("CONFLICTO_DE_VINCULACION");
      }
    }

    resultado = {
      estado: "COBRO_REGISTRADO",
      ingresoId: String(ingreso._id),
      ventaId: String(venta._id),
      movimientoId: String(movimiento._id),
      montoMinor: ingreso.montoMinor,
      moneda: "COP",
      cuentaId: movimiento.cuentaTesoreriaId
        ? String(movimiento.cuentaTesoreriaId)
        : null,
      asignacion:
        movimiento.estadoAsignacionCuenta,
      repetida,
      requiereRevalidacion: true
    };
  }

  const opciones = {
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" }
  };

  try {
    try {
      await session.withTransaction(
        ejecutar,
        opciones
      );
    } catch (error) {
      post = null;

      if (error?.code !== 11000) {
        throw error;
      }

      await session.withTransaction(
        ejecutar,
        opciones
      );
    }
  } finally {
    await session.endSession();
  }

  if (post && !resultado.repetida) {
    try {
      emitirVentaCompletada(post);
    } catch {
      resultado.notificacionPendiente = true;
    }
  }

  return resultado;
}

module.exports = Object.freeze({
  confirmarCobro,
  validarSolicitud,
  pesosExactos,
  identidadCobro
});
