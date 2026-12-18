"use strict";

/**
 * GRUK CORPORATE INTELLIGENCE V2000
 * Contrato de conciliacion de ingresos.
 *
 * La evidencia debe proceder del servidor,
 * nunca directamente del cuerpo HTTP.
 *
 * No crea ventas, facturas ni movimientos.
 */

function fallar(codigo, estado = 409) {
  const error = new Error(codigo);
  error.code = codigo;
  error.estado = estado;
  throw error;
}

function identificador(valor) {
  const id = String(valor ?? "");

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    fallar("IDENTIFICADOR_CONTABLE_INVALIDO", 400);
  }

  return id.toLowerCase();
}

function importe(valor) {
  if (
    !Number.isSafeInteger(valor) ||
    valor <= 0
  ) {
    fallar("IMPORTE_CONTABLE_INVALIDO", 400);
  }

  return valor;
}

function verificarConciliacion({
  scope,
  ingreso,
  evidencia
} = {}) {
  if (!scope || !ingreso || !evidencia) {
    fallar("EVIDENCIA_CONTABLE_REQUERIDA", 400);
  }

  const empresaId = identificador(scope.empresaId);
  const sedeId = identificador(scope.sedeId);
  const usuarioId = identificador(scope.usuarioId);
  const ingresoId = identificador(ingreso._id);

  for (const registro of [ingreso, evidencia]) {
    if (
      identificador(registro.empresaId) !== empresaId ||
      identificador(registro.sedeId) !== sedeId
    ) {
      fallar("ALCANCE_CONTABLE_INCOMPATIBLE", 403);
    }
  }

  if (
    identificador(ingreso.usuarioId) !== usuarioId ||
    identificador(evidencia.usuarioId) !== usuarioId
  ) {
    fallar("USUARIO_CONTABLE_INCOMPATIBLE", 403);
  }

  if (
    identificador(evidencia.movilidadIngresoId)
      !== ingresoId
  ) {
    fallar("VINCULO_CONTABLE_INCOMPATIBLE");
  }

  if (
    scope.moneda !== "COP" ||
    ingreso.moneda !== scope.moneda ||
    evidencia.moneda !== scope.moneda
  ) {
    fallar("MONEDA_CONTABLE_NO_COMPATIBLE");
  }

  if (
    evidencia.estado !== "CONFIRMADO"
  ) {
    fallar("COBRO_NO_CONFIRMADO");
  }

  if (
    evidencia.anulado !== false ||
    evidencia.revertido !== false
  ) {
    fallar("COBRO_NO_VIGENTE");
  }

  const montoMinor = importe(ingreso.montoMinor);

  if (
    importe(evidencia.montoMinor) !== montoMinor
  ) {
    fallar("IMPORTE_CONTABLE_NO_COINCIDE");
  }

  const origenPermitido = {
    viaje: "SERVICIO_MOVILIDAD",
    propina: "PROPINA",
    otro: "OTRO_INGRESO_CLASIFICADO"
  }[ingreso.tipo];

  if (
    !origenPermitido ||
    evidencia.naturaleza !== origenPermitido
  ) {
    fallar("NATURALEZA_CONTABLE_INCOMPATIBLE");
  }

  const movimientoId =
    identificador(evidencia.movimientoId);

  const fecha = new Date(evidencia.fecha);

  if (
    !evidencia.fecha ||
    !Number.isFinite(fecha.getTime())
  ) {
    fallar("FECHA_CONTABLE_INVALIDA");
  }

  return Object.freeze({
    naturaleza: "VALIDACION_DE_VINCULO",
    estado: "EVIDENCIA_COMPATIBLE",
    empresaId,
    sedeId,
    usuarioId,
    ingresoId,
    movimientoId,
    montoMinor,
    moneda: scope.moneda,
    fecha: fecha.toISOString(),

    // La validacion no equivale a una
    // conciliacion persistida en MongoDB.
    persistido: false,
    requiereVerificarUnicidad: true,
    generaMovimiento: false
  });
}

module.exports = Object.freeze({
  verificarConciliacion
});
