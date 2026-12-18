"use strict";

const {
  recomendarDistribucion
} = require("./reparto.service");

function entero(valor, campo) {
  if (!Number.isSafeInteger(valor) || valor < 0) {
    const error = new Error(`VALOR_INVALIDO:${campo}`);
    error.code = "PROYECCION_INVALIDA";
    throw error;
  }

  return BigInt(valor);
}

function numero(valor) {
  if (
    valor < 0n ||
    valor > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw new RangeError("PROYECCION_FUERA_DE_RANGO");
  }

  return Number(valor);
}

function dividirArriba(n, d) {
  if (d <= 0n) {
    throw new RangeError("DIVISOR_INVALIDO");
  }

  return (n + d - 1n) / d;
}

function proyectarOperacion({
  perfil,
  ingresos30dMinor,
  gastos30dMinor,
  gastosCombustible30dMinor
}) {
  const ingresos = entero(
    ingresos30dMinor,
    "ingresos30dMinor"
  );

  const gastos = entero(
    gastos30dMinor,
    "gastos30dMinor"
  );

  const combustibleReal = entero(
    gastosCombustible30dMinor,
    "gastosCombustible30dMinor"
  );

  if (combustibleReal > gastos) {
    throw new Error("COMBUSTIBLE_SUPERA_GASTOS");
  }

  const arriendo = entero(
    perfil.arriendoMensualMinor ?? 0,
    "arriendoMensualMinor"
  );

  const cuota = entero(
    perfil.cuotaVehiculoMensualMinor ?? 0,
    "cuotaVehiculoMensualMinor"
  );

  const tercero = entero(
    perfil.liquidacionTerceroMensualMinor ?? 0,
    "liquidacionTerceroMensualMinor"
  );

  const saldoPendiente = entero(
    perfil.saldoPendienteMinor ?? 0,
    "saldoPendienteMinor"
  );

  const propiedades = [
    "propio",
    "financiado",
    "arrendado",
    "tercero"
  ];

  if (!propiedades.includes(perfil.propiedad)) {
    throw new Error("PROPIEDAD_VEHICULAR_INVALIDA");
  }

  if (
    perfil.propiedad !== "financiado" &&
    cuota > 0n
  ) {
    throw new Error("CUOTA_INCOMPATIBLE_CON_PROPIEDAD");
  }

  if (
    perfil.propiedad !== "tercero" &&
    tercero > 0n
  ) {
    throw new Error(
      "LIQUIDACION_INCOMPATIBLE_CON_PROPIEDAD"
    );
  }

  const recarga = entero(
    perfil.costoRecargaMinor ?? 0,
    "costoRecargaMinor"
  );

  const autonomia = entero(
    perfil.kilometrosAutonomia ?? 0,
    "kilometrosAutonomia"
  );

  const kilometros = entero(
    perfil.kilometrosMensuales ?? 0,
    "kilometrosMensuales"
  );

  const evidenciaCombustible =
    recarga > 0n &&
    autonomia > 0n &&
    kilometros > 0n;

  const combustibleEstimado =
    evidenciaCombustible
      ? dividirArriba(
          recarga * kilometros,
          autonomia
        )
      : 0n;

  const combustibleProyectado =
    combustibleEstimado > combustibleReal
      ? combustibleEstimado
      : combustibleReal;

  const obligacionesFijas =
    arriendo + cuota + tercero;

  const otrosGastos =
    gastos - combustibleReal;

  // Los gastos históricos pueden contener pagos de
  // obligaciones fijas bajo categorías genéricas.
  // Sin una referencia de pago no es posible deduplicarlos.
  const minimoEstimado =
    combustibleProyectado +
    (
      obligacionesFijas > otrosGastos
        ? obligacionesFijas
        : otrosGastos
    );

  const maximoEstimado =
    combustibleProyectado +
    obligacionesFijas +
    otrosGastos;

  const posibleSolapamiento =
    obligacionesFijas > 0n &&
    otrosGastos > 0n;

  const evidenciaCompleta =
    evidenciaCombustible &&
    !posibleSolapamiento;

  const recomendacion =
    recomendarDistribucion({
      ingresosMinor: numero(ingresos),
      necesidadesOperacionMinor:
        numero(maximoEstimado),
      porcentajes: perfil.porcentajes
    });

  return {
    naturaleza: "PROYECCION_NO_CONTABLE",
    periodoDias: 30,
    ingresos30dMinor: numero(ingresos),

    obligaciones: {
      arriendoMensualMinor: numero(arriendo),
      cuotaVehiculoMensualMinor: numero(cuota),
      liquidacionTerceroMensualMinor: numero(tercero),
      totalMensualMinor: numero(obligacionesFijas),

      // Saldo total de deuda: informativo.
      // No se suma como gasto mensual.
      saldoPendienteVehiculoMinor:
        numero(saldoPendiente)
    },

    combustible: {
      evidenciaCompleta: evidenciaCombustible,
      gastoReal30dMinor: numero(combustibleReal),
      estimadoMensualMinor:
        numero(combustibleEstimado),
      proyectadoMinor:
        numero(combustibleProyectado)
    },

    otrosGastos30dMinor: numero(otrosGastos),

    rangoNecesidadesOperacion: {
      minimoEstimadoMinor: numero(minimoEstimado),
      maximoEstimadoMinor: numero(maximoEstimado)
    },

    calidadEvidencia: evidenciaCompleta
      ? "ESTIMACION_DISPONIBLE"
      : "PARCIAL",

    posibleSolapamiento,
    requiereConciliarPagos: true,
    incluyeVencimientosVerificados: false,

    recomendacion: {
      ...recomendacion,
      escenario: "CONSERVADOR",
      aplicacionAutomatica: false,
      requiereAutorizacion: true
    }
  };
}

module.exports = {
  proyectarOperacion
};
