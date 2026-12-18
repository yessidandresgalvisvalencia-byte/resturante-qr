"use strict";

// GRUK Movilidad · Reparto automático de cada ingreso.
// Importes en unidades menores (enteros, igual que el resto de Movilidad).
// Porcentajes en puntos básicos (bps): 1000 bps = 10 %.
// Aritmética con BigInt: sin decimales flotantes ni pérdidas de centavos.

const BPS_TOTAL = 10000n;
const GANANCIA_MINIMA_BPS = 1000; // regla innegociable: nunca menos de 10 %

const PORCENTAJES_BASE = Object.freeze({
  gananciaBps: 1000,
  compensacionDuenoBps: 600,
  impuestosBps: 600
});

function fallar(codigo) {
  const error = new Error(codigo);
  error.code = codigo;
  throw error;
}

function bps(valor, codigo) {
  if (!Number.isSafeInteger(valor) || valor < 0 || valor > 10000) {
    fallar(codigo);
  }
  return valor;
}

// Gastos de operación SIEMPRE se calcula: 100 % - (ganancia + dueño + impuestos).
// Así la suma es exactamente 100 % y GRUK lo hace de forma automática.
function normalizarPorcentajes(entrada) {
  const origen = entrada && typeof entrada === "object" ? entrada : {};

  const gananciaBps = bps(
    origen.gananciaBps ?? PORCENTAJES_BASE.gananciaBps,
    "PORCENTAJE_GANANCIA_INVALIDO"
  );
  const compensacionDuenoBps = bps(
    origen.compensacionDuenoBps ?? PORCENTAJES_BASE.compensacionDuenoBps,
    "PORCENTAJE_DUENO_INVALIDO"
  );
  const impuestosBps = bps(
    origen.impuestosBps ?? PORCENTAJES_BASE.impuestosBps,
    "PORCENTAJE_IMPUESTOS_INVALIDO"
  );

  if (gananciaBps < GANANCIA_MINIMA_BPS) {
    fallar("GANANCIA_MINIMA_10_POR_CIENTO");
  }

  const operacionBps = 10000 - gananciaBps - compensacionDuenoBps - impuestosBps;

  if (operacionBps < 0) {
    fallar("PORCENTAJES_SUPERAN_100");
  }

  return Object.freeze({
    gananciaBps,
    compensacionDuenoBps,
    impuestosBps,
    operacionBps
  });
}

function aBigInt(valor, codigo) {
  if (!Number.isSafeInteger(valor) || valor <= 0) fallar(codigo);
  return BigInt(valor);
}

const hacia_arriba = (valor, puntos) =>
  (valor * BigInt(puntos) + BPS_TOTAL - 1n) / BPS_TOTAL;

const redondeado = (valor, puntos) =>
  (valor * BigInt(puntos) + BPS_TOTAL / 2n) / BPS_TOTAL;

function aNumero(valor) {
  if (valor > BigInt(Number.MAX_SAFE_INTEGER)) fallar("IMPORTE_FUERA_DE_RANGO");
  return Number(valor);
}

// La ganancia se redondea HACIA ARRIBA: jamás queda por debajo del 10 %.
// El residuo de redondeo cae siempre en gastos de operación.
function repartir({ montoMinor, porcentajes }) {
  const total = aBigInt(montoMinor, "MONTO_INVALIDO");
  const pct = normalizarPorcentajes(porcentajes);

  const ganancia = hacia_arriba(total, pct.gananciaBps);
  let dueno = redondeado(total, pct.compensacionDuenoBps);
  let impuestos = redondeado(total, pct.impuestosBps);
  let operacion = total - ganancia - dueno - impuestos;

  // Caso límite (operación 0 %): el redondeo no puede dejar operación negativa.
  if (operacion < 0n) {
    let deuda = -operacion;
    const deImpuestos = deuda < impuestos ? deuda : impuestos;
    impuestos -= deImpuestos;
    deuda -= deImpuestos;
    const deDueno = deuda < dueno ? deuda : dueno;
    dueno -= deDueno;
    operacion = 0n;
  }

  return Object.freeze({
    montoMinor: aNumero(total),
    gananciaMinor: aNumero(ganancia),
    compensacionDuenoMinor: aNumero(dueno),
    impuestosMinor: aNumero(impuestos),
    operacionMinor: aNumero(operacion)
  });
}

const porcentaje = puntos => Number((puntos / 100).toFixed(2));

// GRUK debe decir cuál es la prioridad y a qué se le atribuye más porcentaje.
function explicarDistribucion(porcentajes) {
  const pct = normalizarPorcentajes(porcentajes);

  const conceptos = [
    {
      clave: "ganancia",
      nombre: "Ganancia del conductor",
      porcentaje: porcentaje(pct.gananciaBps),
      innegociable: true
    },
    {
      clave: "compensacionDueno",
      nombre: "Compensación al dueño del vehículo",
      porcentaje: porcentaje(pct.compensacionDuenoBps),
      innegociable: false
    },
    {
      clave: "impuestos",
      nombre: "Impuestos",
      porcentaje: porcentaje(pct.impuestosBps),
      innegociable: false
    },
    {
      clave: "operacion",
      nombre: "Gastos de operación",
      porcentaje: porcentaje(pct.operacionBps),
      innegociable: false
    }
  ].map((item, indice) => ({ prioridad: indice + 1, ...item }));

  const mayor = conceptos.reduce(
    (a, b) => (b.porcentaje > a.porcentaje ? b : a)
  );

  return {
    prioridad: conceptos,
    mayorAsignacion: {
      clave: mayor.clave,
      nombre: mayor.nombre,
      porcentaje: mayor.porcentaje
    },
    resumen:
      `Prioridad 1: la ganancia del conductor (${conceptos[0].porcentaje} %, ` +
      `innegociable) se aparta primero de cada ingreso. Después van la ` +
      `compensación al dueño (${conceptos[1].porcentaje} %) y los impuestos ` +
      `(${conceptos[2].porcentaje} %). El mayor porcentaje (${mayor.porcentaje} %) ` +
      `se atribuye a "${mayor.nombre}", porque es lo que mantiene el vehículo ` +
      `trabajando: combustible, arriendo, cuotas y mantenimiento.`
  };
}


/**
 * Recomendación financiera basada en ingresos y necesidades
 * operativas de un mismo periodo.
 *
 * No modifica registros históricos ni ejecuta movimientos.
 * Los importes se expresan en unidades monetarias menores.
 */
function recomendarDistribucion({
  ingresosMinor,
  necesidadesOperacionMinor,
  porcentajes
}) {
  for (const valor of [
    ingresosMinor,
    necesidadesOperacionMinor
  ]) {
    if (!Number.isSafeInteger(valor) || valor < 0) {
      fallar("EVIDENCIA_FINANCIERA_INVALIDA");
    }
  }

  const actual = normalizarPorcentajes(porcentajes);

  const resultadoBase = {
    naturaleza: "RECOMENDACION_NO_CONTABLE",
    aplicacionAutomatica: false,
    requiereAutorizacion: true,
    gananciaMinimaBps: GANANCIA_MINIMA_BPS,
    porcentajesActuales: actual,
    ingresosMinor,
    necesidadesOperacionMinor
  };

  if (ingresosMinor === 0) {
    return {
      ...resultadoBase,
      estado: "EVIDENCIA_INSUFICIENTE",
      porcentajesRecomendados: actual,
      explicacion: explicarDistribucion(actual),
      motivo: "No existen ingresos para evaluar la cobertura."
    };
  }

  const ingresos = BigInt(ingresosMinor);
  const necesidades = BigInt(necesidadesOperacionMinor);

  const requerido =
    (necesidades * 10000n + ingresos - 1n) / ingresos;

  const requeridoBps = requerido >
    BigInt(Number.MAX_SAFE_INTEGER)
      ? null
      : Number(requerido);

  const maximoOperacion =
    10000 - actual.gananciaBps;

  const repartoActual = repartir({
    montoMinor: ingresosMinor,
    porcentajes: actual
  });

  const deficitActual = Math.max(
    0,
    necesidadesOperacionMinor -
      repartoActual.operacionMinor
  );

  const base = {
    ...resultadoBase,
    operacionRequeridaBps: requeridoBps,
    operacionMaximaBps: maximoOperacion,
    deficitActualMinor: deficitActual
  };

  if (deficitActual === 0) {
    return {
      ...base,
      estado: "DISTRIBUCION_SOSTENIBLE",
      porcentajesRecomendados: actual,
      deficitProyectadoMinor: 0,
      explicacion: explicarDistribucion(actual),
      motivo: "La reserva operativa cubre los costos informados."
    };
  }

  if (requerido > BigInt(maximoOperacion)) {
    return {
      ...base,
      estado: "INGRESOS_INSUFICIENTES",
      porcentajesRecomendados: actual,
      deficitProyectadoMinor: deficitActual,
      explicacion: explicarDistribucion(actual),
      motivo:
        "Aumentar ingresos o reducir costos. " +
        "No es posible cubrir la operación reduciendo " +
        "la ganancia protegida."
    };
  }

  // Mantener la reserva tributaria vigente.
  // Solo se propone ajustar la compensación al dueño.
  // Una obligación contractual no puede reducirse por software.
  const capacidadSinImpuestos =
    maximoOperacion - actual.impuestosBps;

  if (requerido > BigInt(capacidadSinImpuestos)) {
    return {
      ...base,
      estado: "REQUIERE_REVISION_DE_OBLIGACIONES",
      porcentajesRecomendados: actual,
      deficitProyectadoMinor: deficitActual,
      explicacion: explicarDistribucion(actual),
      motivo:
        "La operación requiere revisar obligaciones " +
        "y aumentar ingresos. No se reducen impuestos " +
        "ni compromisos automáticamente."
    };
  }

  const objetivoOperacion = Number(requerido);

  const compensacionPropuesta = Math.max(
    0,
    10000 -
      actual.gananciaBps -
      actual.impuestosBps -
      objetivoOperacion
  );

  const propuesta = normalizarPorcentajes({
    gananciaBps: actual.gananciaBps,
    impuestosBps: actual.impuestosBps,
    compensacionDuenoBps: Math.min(
      actual.compensacionDuenoBps,
      compensacionPropuesta
    )
  });

  const repartoPropuesto = repartir({
    montoMinor: ingresosMinor,
    porcentajes: propuesta
  });

  const deficitProyectadoMinor = Math.max(
    0,
    necesidadesOperacionMinor -
      repartoPropuesto.operacionMinor
  );

  return {
    ...base,
    estado: deficitProyectadoMinor > 0
      ? "REQUIERE_REVISION_DE_OBLIGACIONES"
      : "AJUSTE_RECOMENDADO",
    porcentajesRecomendados: propuesta,
    deficitProyectadoMinor,
    explicacion: explicarDistribucion(propuesta),
    motivo:
      "Priorizar la continuidad operativa sin reducir " +
      "la ganancia ni la reserva tributaria. " +
      "Verificar obligaciones con el propietario " +
      "antes de aplicar el ajuste."
  };
}

module.exports = {
  GANANCIA_MINIMA_BPS,
  PORCENTAJES_BASE,
  normalizarPorcentajes,
  repartir,
  explicarDistribucion,
  recomendarDistribucion
};
