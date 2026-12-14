"use strict";

const {
  calcularCombustible,
  distribuir
} = require("./distribucion.service");

function entero(valor, nombre) {
  if (!Number.isSafeInteger(valor) || valor < 0) {
    throw new Error(`${nombre}: valor invalido`);
  }
  return valor;
}

function calcularPresupuesto({
  saldoRealMinor,
  propiedad,
  arriendoMensualMinor = 0,
  cuotaVehiculoMensualMinor = 0,
  liquidacionTerceroMensualMinor = 0,
  costoRecargaMinor = 0,
  kilometrosAutonomia = 0,
  kilometrosMensuales = 0,
  gastosVehiculo = [],
  pagosConfirmados = {}
}) {
  if (![
    "propio",
    "financiado",
    "arrendado",
    "tercero"
  ].includes(propiedad)) {
    throw new Error("PROPIEDAD_INVALIDA");
  }

  entero(saldoRealMinor, "Saldo");
  entero(arriendoMensualMinor, "Arriendo");
  entero(cuotaVehiculoMensualMinor, "Cuota");
  entero(liquidacionTerceroMensualMinor, "Liquidacion");
  entero(costoRecargaMinor, "Recarga");
  entero(kilometrosAutonomia, "Autonomia");
  entero(kilometrosMensuales, "Kilometraje");

  if (
    propiedad !== "financiado" &&
    cuotaVehiculoMensualMinor !== 0
  ) {
    throw new Error("CUOTA_NO_CORRESPONDE");
  }

  if (
    propiedad !== "tercero" &&
    liquidacionTerceroMensualMinor !== 0
  ) {
    throw new Error("LIQUIDACION_NO_CORRESPONDE");
  }

  if (!Array.isArray(gastosVehiculo)) {
    throw new Error("GASTOS_INVALIDOS");
  }

  const combustible = (
    costoRecargaMinor > 0 ||
    kilometrosMensuales > 0
  )
    ? calcularCombustible({
        costoRecargaMinor,
        kilometrosAutonomia,
        kilometrosRecorridos: kilometrosMensuales
      })
    : {
        costoPorKmMinor: 0,
        consumoEstimadoMinor: 0
      };

  const obligaciones = [
    {
      id: "combustible",
      nombre: "Combustible",
      valorMinor: combustible.consumoEstimadoMinor
    },
    {
      id: "arriendo",
      nombre: "Arriendo mensual",
      valorMinor: arriendoMensualMinor
    },
    {
      id: "financiacion",
      nombre: "Cuota del vehiculo",
      valorMinor: cuotaVehiculoMensualMinor
    },
    {
      id: "liquidacion",
      nombre: "Liquidacion a tercero",
      valorMinor: liquidacionTerceroMensualMinor
    },
    ...gastosVehiculo.map(gasto => {
      const id = String(gasto.id || "").trim();
      const nombre = String(gasto.nombre || "").trim();

      if (!id || !nombre) {
        throw new Error("GASTO_INCOMPLETO");
      }

      return {
        id: `gasto:${id}`,
        nombre,
        valorMinor: entero(
          gasto.valorMinor,
          nombre
        )
      };
    })
  ].map(item => {
    const pagado = entero(
      Object.hasOwn(pagosConfirmados, item.id)
        ? pagosConfirmados[item.id]
        : 0,
      "Pago confirmado"
    );

    return {
      id: item.id,
      nombre: item.nombre,
      pendienteMinor: Math.max(
        0,
        item.valorMinor - pagado
      )
    };
  });

  return {
    propiedad,
    combustible,
    ...distribuir({
      saldoRealMinor,
      obligaciones
    })
  };
}

module.exports = { calcularPresupuesto };
