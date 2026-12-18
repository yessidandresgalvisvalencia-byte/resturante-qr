"use strict";

function dinero(valor, nombre) {
  if (!Number.isSafeInteger(valor) || valor < 0) {
    throw new Error(`${nombre}: importe invalido`);
  }
  return BigInt(valor);
}

function seguro(valor) {
  if (valor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("IMPORTE_FUERA_DE_RANGO");
  }
  return Number(valor);
}

function calcularCombustible({
  costoRecargaMinor,
  kilometrosAutonomia,
  kilometrosRecorridos
}) {
  const costo = dinero(
    costoRecargaMinor,
    "Combustible"
  );

  if (
    !Number.isSafeInteger(kilometrosAutonomia) ||
    kilometrosAutonomia <= 0 ||
    !Number.isSafeInteger(kilometrosRecorridos) ||
    kilometrosRecorridos < 0
  ) {
    throw new Error("KILOMETRAJE_INVALIDO");
  }

  const autonomia = BigInt(kilometrosAutonomia);
  const recorrido = BigInt(kilometrosRecorridos);

  return {
    costoPorKmMinor: seguro(
      (costo + autonomia - 1n) / autonomia
    ),
    consumoEstimadoMinor: seguro(
      (costo * recorrido + autonomia - 1n) /
      autonomia
    )
  };
}

function distribuir({
  saldoRealMinor,
  obligaciones
}) {
  const saldo = dinero(
    saldoRealMinor,
    "Saldo real"
  );

  if (!Array.isArray(obligaciones)) {
    throw new Error("OBLIGACIONES_INVALIDAS");
  }

  const identificadores = new Set();

  const conceptos = obligaciones.map(item => {
    const id = String(item.id || "").trim();
    const nombre = String(item.nombre || "").trim();

    if (!id || !nombre || identificadores.has(id)) {
      throw new Error("OBLIGACION_INVALIDA_O_DUPLICADA");
    }

    identificadores.add(id);

    return {
      id,
      nombre,
      pendiente: dinero(
        item.pendienteMinor,
        nombre
      )
    };
  });

  const total = conceptos.reduce(
    (s, item) => s + item.pendiente,
    0n
  );

  const presupuesto = saldo < total
    ? saldo
    : total;

  let asignado = 0n;

  const fondos = conceptos.map(item => {
    const reserva = total === 0n
      ? 0n
      : presupuesto * item.pendiente / total;

    asignado += reserva;

    return {
      ...item,
      reserva
    };
  });

  let restante = presupuesto - asignado;

  for (const fondo of fondos) {
    if (restante === 0n) break;

    if (fondo.reserva < fondo.pendiente) {
      fondo.reserva += 1n;
      restante -= 1n;
    }
  }

  return {
    naturaleza: "DISTRIBUCION_VIRTUAL",
    saldoRealMinor: seguro(saldo),
    obligacionesMinor: seguro(total),
    reservadoMinor: seguro(presupuesto),
    disponibleMinor: seguro(saldo - presupuesto),
    faltanteMinor: seguro(total - presupuesto),
    fondos: fondos.map(item => ({
      id: item.id,
      nombre: item.nombre,
      pendienteMinor: seguro(item.pendiente),
      reservadoMinor: seguro(item.reserva),
      faltanteMinor: seguro(
        item.pendiente - item.reserva
      )
    }))
  };
}

module.exports = {
  calcularCombustible,
  distribuir
};
