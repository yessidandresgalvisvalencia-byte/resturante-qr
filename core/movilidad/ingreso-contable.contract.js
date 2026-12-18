"use strict";

const {
  construirIdentidadContable
} = require("./identidad-contable.service");

const {
  normalizarPorcentajes,
  repartir
} = require("./reparto.service");

function fallar(codigo, estado = 400) {
  const error = new Error(codigo);
  error.code = codigo;
  error.estado = estado;
  throw error;
}

function entero(valor) {
  if (
    !Number.isSafeInteger(valor) ||
    valor < 0
  ) {
    fallar("IMPORTE_CONTABLE_INVALIDO");
  }

  return BigInt(valor);
}

function verificarDistribucion(
  montoMinor,
  distribucion,
  porcentajes
) {
  const monto = entero(montoMinor);

  if (monto === 0n) {
    fallar("INGRESO_POSITIVO_REQUERIDO");
  }

  const politica =
    normalizarPorcentajes(porcentajes);

  const campos = [
    "gananciaMinor",
    "compensacionDuenoMinor",
    "impuestosMinor",
    "operacionMinor"
  ];

  const valores = campos.map(
    campo => entero(distribucion?.[campo])
  );

  const suma = valores.reduce(
    (total, valor) => total + valor,
    0n
  );

  if (suma !== monto) {
    fallar("DISTRIBUCION_DESCUADRADA");
  }

  if (valores[0] * 10000n < monto * 1000n) {
    fallar("GANANCIA_MINIMA_NO_PROTEGIDA");
  }

  const esperado = repartir({
    montoMinor,
    porcentajes: politica
  });

  for (const campo of campos) {
    if (
      esperado[campo] !== distribucion[campo]
    ) {
      fallar("DISTRIBUCION_NO_COINCIDE");
    }
  }

  return Object.freeze({
    montoMinor,
    porcentajes: Object.freeze({
      ...politica
    }),
    distribucion: Object.freeze(
      Object.fromEntries(
        campos.map(campo => [
          campo,
          distribucion[campo]
        ])
      )
    )
  });
}

function prepararIngresoContable({
  scope,
  datos,
  operacion,
  porcentajes
} = {}) {
  if (scope?.moneda !== "COP") {
    fallar("MONEDA_CONTABLE_NO_COMPATIBLE");
  }

  if (
    !["viaje", "propina", "otro"]
      .includes(datos?.tipo)
  ) {
    fallar("TIPO_INGRESO_INVALIDO");
  }

  if (
    !Number.isSafeInteger(datos.montoMinor) ||
    datos.montoMinor <= 0
  ) {
    fallar("IMPORTE_CONTABLE_INVALIDO");
  }

  if (!datos.fecha) {
    fallar("FECHA_CONTABLE_REQUERIDA");
  }

  const fecha = new Date(datos.fecha);

  if (!Number.isFinite(fecha.getTime())) {
    fallar("FECHA_CONTABLE_INVALIDA");
  }

  const identidad =
    construirIdentidadContable({
      scope,
      operacion,
      tipo: "INGRESO"
    });

  const politica =
    normalizarPorcentajes(porcentajes);

  const distribucion = repartir({
    montoMinor: datos.montoMinor,
    porcentajes: politica
  });

  const control = verificarDistribucion(
    datos.montoMinor,
    distribucion,
    politica
  );

  const montoPesos = datos.montoMinor / 100;

  if (
    Math.round(montoPesos * 100) !==
    datos.montoMinor
  ) {
    fallar("PRECISION_CONTABLE_INVALIDA");
  }

  const naturaleza = {
    viaje: "INGRESO_OPERATIVO",
    propina: "PROPINA_POR_CLASIFICAR",
    otro: "INGRESO_POR_CLASIFICAR"
  }[datos.tipo];

  return Object.freeze({
    identidad,
    moneda: "COP",
    tipo: datos.tipo,
    naturaleza,
    fecha: fecha.toISOString(),
    descripcion: String(
      datos.descripcion ?? ""
    ),
    montoMinor: control.montoMinor,
    montoPesos,
    porcentajes: control.porcentajes,
    distribucion: control.distribucion,

    // No inventar una venta, factura,
    // cuenta bancaria o medio de pago.
    requiereClasificacionContable:
      datos.tipo !== "viaje",

    requiereEvidenciaDeCobro: true,

    contabilizacionAutomaticaAutorizada: false,

    estadoContable: "PENDIENTE_INTEGRACION"
  });
}

module.exports = Object.freeze({
  verificarDistribucion,
  prepararIngresoContable
});
