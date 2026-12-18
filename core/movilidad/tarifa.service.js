"use strict";

// GRUK Movilidad · Costo real por kilómetro, tarifa y cotización.
//
//   costoKm  = combustible/km + (obligaciones mensuales + gastos 30d) / km al mes
//   tarifaKm = costoKm / % gastos de operación
//
// Con esa tarifa, el % de operación (78 % por defecto) de cada cobro cubre
// exactamente los costos, y la ganancia (10 %), el dueño (6 %) y los impuestos
// (6 %) quedan protegidos automáticamente.
//
// Ningún kilómetro se pierde: el trayecto hasta la recogida también se cobra,
// pero a una tarifa menor que la del trayecto con el paquete.

const { calcularCombustible } = require("./distribucion.service");
const { normalizarPorcentajes, repartir, explicarDistribucion } =
  require("./reparto.service");

const FACTOR_RECOGIDA_BASE_BPS = 5000; // la recogida se cobra al 50 %
const FACTOR_RECOGIDA_MIN_BPS = 2000;
const FACTOR_RECOGIDA_MAX_BPS = 9000;
const REDONDEO_BASE_MINOR = 10000; // 100 COP si la unidad menor son centavos

function fallar(codigo) {
  const error = new Error(codigo);
  error.code = codigo;
  throw error;
}

function entero(valor, codigo, { minimo = 0 } = {}) {
  if (!Number.isSafeInteger(valor) || valor < minimo) fallar(codigo);
  return valor;
}

const divArriba = (a, b) => (a + b - 1n) / b;
const subirA = (valor, paso) => divArriba(valor, paso) * paso;
const maximo = (a, b) => (a > b ? a : b);

function aNumero(valor) {
  if (valor > BigInt(Number.MAX_SAFE_INTEGER)) fallar("IMPORTE_FUERA_DE_RANGO");
  return Number(valor);
}

// Garantía exacta: tras el reparto (con sus redondeos) la bolsa de operación
// debe cubrir el costo. Sube de a un "paso" hasta lograrlo (1 o 2 vueltas).
function asegurarOperacion(valor, requerido, paso, porcentajes) {
  let candidato = valor;
  const requeridoNumero = aNumero(requerido);
  for (let i = 0; i < 1000; i += 1) {
    const { operacionMinor } = repartir({
      montoMinor: aNumero(candidato),
      porcentajes
    });
    if (operacionMinor >= requeridoNumero) return candidato;
    candidato += paso;
  }
  fallar("TARIFA_NO_CONVERGE");
}

function calcularTarifa({ perfil, gastosVariables30dMinor = 0 }) {
  if (!perfil || typeof perfil !== "object") fallar("PERFIL_REQUERIDO");

  const porcentajes = normalizarPorcentajes(perfil.porcentajes);
  if (porcentajes.operacionBps <= 0) fallar("OPERACION_NO_PUEDE_SER_CERO");

  const costoRecargaMinor = entero(perfil.costoRecargaMinor, "COMBUSTIBLE_INVALIDO");
  const kilometrosAutonomia = entero(
    perfil.kilometrosAutonomia, "AUTONOMIA_REQUERIDA", { minimo: 1 }
  );
  const kilometrosMensuales = entero(
    perfil.kilometrosMensuales, "KILOMETRAJE_MENSUAL_REQUERIDO", { minimo: 1 }
  );

  const arriendo = entero(perfil.arriendoMensualMinor ?? 0, "ARRIENDO_INVALIDO");
  const cuota = entero(perfil.cuotaVehiculoMensualMinor ?? 0, "CUOTA_INVALIDA");
  const liquidacion = entero(
    perfil.liquidacionTerceroMensualMinor ?? 0, "LIQUIDACION_INVALIDA"
  );
  const variables = entero(gastosVariables30dMinor, "GASTOS_INVALIDOS");

  const tarifa = perfil.tarifa || {};
  const factorRecogidaBps = entero(
    tarifa.factorRecogidaBps ?? FACTOR_RECOGIDA_BASE_BPS, "FACTOR_RECOGIDA_INVALIDO"
  );
  if (
    factorRecogidaBps < FACTOR_RECOGIDA_MIN_BPS ||
    factorRecogidaBps > FACTOR_RECOGIDA_MAX_BPS
  ) {
    fallar("FACTOR_RECOGIDA_FUERA_DE_RANGO");
  }
  const minimaViajeMinor = entero(tarifa.minimaViajeMinor ?? 0, "MINIMA_INVALIDA");
  const redondeoMinor = entero(
    tarifa.redondeoMinor ?? REDONDEO_BASE_MINOR, "REDONDEO_INVALIDO", { minimo: 1 }
  );

  // Reutiliza el cálculo de combustible que ya existe en Movilidad.
  const combustible = calcularCombustible({
    costoRecargaMinor,
    kilometrosAutonomia,
    kilometrosRecorridos: 0
  });
  const combustibleKm = BigInt(combustible.costoPorKmMinor);

  const obligacionesMensuales =
    BigInt(arriendo) + BigInt(cuota) + BigInt(liquidacion) + BigInt(variables);
  const fijoKm = divArriba(obligacionesMensuales, BigInt(kilometrosMensuales));
  const costoKm = combustibleKm + fijoKm;

  if (costoKm === 0n) fallar("SIN_COSTOS_REGISTRADOS");

  const paso = BigInt(redondeoMinor);
  const operacion = BigInt(porcentajes.operacionBps);

  const tarifaKm = asegurarOperacion(
    subirA(divArriba(costoKm * 10000n, operacion), paso),
    costoKm,
    paso,
    porcentajes
  );

  // Piso de la recogida: nunca por debajo del combustible que se gasta en llegar.
  const pisoRecogida = asegurarOperacion(
    subirA(divArriba(combustibleKm * 10000n, operacion), paso),
    combustibleKm,
    paso,
    porcentajes
  );
  const tarifaKmRecogida = maximo(
    subirA(divArriba(tarifaKm * BigInt(factorRecogidaBps), 10000n), paso),
    pisoRecogida
  );

  return Object.freeze({
    naturaleza: "TARIFA_CALCULADA",
    porcentajes,
    explicacion: explicarDistribucion(porcentajes),
    desglose: {
      combustibleKmMinor: aNumero(combustibleKm),
      fijoKmMinor: aNumero(fijoKm),
      costoKmMinor: aNumero(costoKm),
      obligacionesMensualesMinor: aNumero(obligacionesMensuales),
      gastosVariables30dMinor: variables,
      kilometrosMensuales
    },
    tarifaKmMinor: aNumero(tarifaKm),
    tarifaKmRecogidaMinor: aNumero(tarifaKmRecogida),
    factorRecogidaBps,
    minimaViajeMinor,
    redondeoMinor
  });
}

// Cobro por distancia en metros: ceil(metros x tarifa por km / 1000).
function cobroPorMetros(metros, tarifaKmMinor) {
  entero(metros, "DISTANCIA_INVALIDA");
  return divArriba(BigInt(metros) * BigInt(tarifaKmMinor), 1000n);
}

function cotizarViaje({ tarifa, metrosRecogida, metrosPaquete, etiqueta, extra = {} }) {
  const cobroRecogida = cobroPorMetros(metrosRecogida, tarifa.tarifaKmRecogidaMinor);
  const cobroPaquete = cobroPorMetros(metrosPaquete, tarifa.tarifaKmMinor);

  const paso = BigInt(tarifa.redondeoMinor);
  const bruto = subirA(cobroRecogida + cobroPaquete, paso);
  // Cobertura integral: todos los kilómetros consumen recursos,
  // incluso cuando el vehículo todavía no transporta el paquete.
  const metrosTotales = BigInt(metrosRecogida) + BigInt(metrosPaquete);

  if (metrosTotales <= 0n) {
    fallar("DISTANCIA_TOTAL_REQUERIDA");
  }

  const porcentajes = normalizarPorcentajes(tarifa.porcentajes);

  if (porcentajes.operacionBps <= 0) {
    fallar("OPERACION_NO_PUEDE_SER_CERO");
  }

  const costoKm = BigInt(
    entero(
      tarifa.desglose?.costoKmMinor,
      "COSTO_OPERATIVO_REQUERIDO",
      { minimo: 1 }
    )
  );

  const costoIntegral = divArriba(
    metrosTotales * costoKm,
    1000n
  );

  const pisoSostenible = subirA(
    divArriba(
      costoIntegral * 10000n,
      BigInt(porcentajes.operacionBps)
    ),
    paso
  );

  const total = asegurarOperacion(
    maximo(
      maximo(bruto, BigInt(tarifa.minimaViajeMinor)),
      pisoSostenible
    ),
    costoIntegral,
    paso,
    porcentajes
  );

  const ajusteCobertura = total - bruto;

  const totalMinor = aNumero(total);
  if (totalMinor <= 0) fallar("COTIZACION_EN_CERO");

  return {
    etiqueta,
    ...extra,
    metrosRecogida,
    metrosPaquete,
    kmRecogida: Number((metrosRecogida / 1000).toFixed(2)),
    kmPaquete: Number((metrosPaquete / 1000).toFixed(2)),
    kmTotales: Number(((metrosRecogida + metrosPaquete) / 1000).toFixed(2)),
    cobroRecogidaMinor: aNumero(cobroRecogida),
    cobroPaqueteMinor: aNumero(cobroPaquete),
    subtotalDistanciaMinor: aNumero(
      cobroRecogida + cobroPaquete
    ),
    costoIntegralMinor: aNumero(costoIntegral),
    pisoSostenibleMinor: aNumero(pisoSostenible),
    ajusteCoberturaMinor: aNumero(ajusteCobertura),
    ajusteTotalMinor: aNumero(
      total - cobroRecogida - cobroPaquete
    ),
    coberturaOperativaGarantizada: true,
    totalMinor,
    // Cómo quedaría repartido este viaje si se cobra completo.
    reparto: repartir({ montoMinor: totalMinor, porcentajes: tarifa.porcentajes })
  };
}

module.exports = {
  FACTOR_RECOGIDA_BASE_BPS,
  REDONDEO_BASE_MINOR,
  calcularTarifa,
  cotizarViaje
};
