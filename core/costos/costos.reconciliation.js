"use strict";

const {
  cents
} = require("../finanzas/dineroExacto");

const {
  formatCents
} = require("../finance/enterpriseMoney");

const {
  analyticalExpenseVersion
} = require("./costos.expense.version");

function sameId(a, b) {
  return a != null &&
    b != null &&
    String(a) === String(b);
}

function validDate(value) {
  return value instanceof Date &&
    Number.isFinite(value.getTime());
}

function parseStoredCents(value) {
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d{0,15})$/.test(value)
  ) {
    throw Error("CENTAVOS_INVALIDOS");
  }

  const result = BigInt(value);

  if (
    result >
    BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw Error("CENTAVOS_FUERA_DE_RANGO");
  }

  return result;
}

function result(estado, motivo, extra = {}) {
  return Object.freeze({
    estadoConciliacion: estado,
    motivo,
    acreditado: estado === "CONCILIADO",
    requiereRevision: ![
      "CONCILIADO",
      "REVERSADO"
    ].includes(estado),
    ...extra
  });
}

function reconcileDistribution(distribution, expense) {
  if (
    !distribution ||
    typeof distribution !== "object"
  ) {
    return result(
      "INCONSISTENTE",
      "DISTRIBUCION_INVALIDA"
    );
  }

  let original;
  let assigned;

  try {
    original = parseStoredCents(
      distribution.montoOrigenCentavos
    );

    assigned = parseStoredCents(
      distribution.montoDistribuidoCentavos
    );

    if (
      distribution.moneda !== "COP" ||
      original <= 0n ||
      assigned > original ||
      !Array.isArray(distribution.lineas) ||
      distribution.lineas.length > 100
    ) {
      throw Error("COBERTURA_INVALIDA");
    }

    const centers = new Set();
    const codes = new Set();

    let sum = 0n;

    for (const line of distribution.lineas) {
      if (
        !line ||
        !line.centroId ||
        typeof line.codigo !== "string" ||
        !line.codigo ||
        centers.has(String(line.centroId)) ||
        codes.has(line.codigo)
      ) {
        throw Error("CENTRO_INVALIDO");
      }

      centers.add(String(line.centroId));
      codes.add(line.codigo);

      const amount = parseStoredCents(
        line.montoCentavos
      );

      if (amount <= 0n) {
        throw Error("MONTO_INVALIDO");
      }

      sum += amount;
    }

    if (sum !== assigned) {
      throw Error("TOTAL_INVALIDO");
    }

    const expected =
      assigned === 0n
        ? "BORRADOR"
        : assigned === original
          ? "COMPLETA"
          : "PARCIAL";

    if (
      distribution.estado !== "REVERSADA" &&
      distribution.estado !== expected
    ) {
      throw Error("ESTADO_INCONSISTENTE");
    }

    if (
      distribution.estado === "REVERSADA" &&
      (
        !validDate(distribution.reversadoAt) ||
        !distribution.reversadoPor ||
        !distribution.reversadoPorTipo ||
        typeof distribution.motivoReversion !== "string" ||
        !distribution.motivoReversion.trim()
      )
    ) {
      throw Error("REVERSION_SIN_EVIDENCIA");
    }

  } catch {
    return result(
      "INCONSISTENTE",
      "INTEGRIDAD_MONETARIA_NO_ACREDITADA"
    );
  }

  const historical = {
    moneda: "COP",
    montoOrigenHistorico: formatCents(original),
    montoDistribuidoHistorico: formatCents(assigned)
  };

  if (distribution.estado === "REVERSADA") {
    return result(
      "REVERSADO",
      null,
      {
        ...historical,
        montoDistribuidoVigente: "0.00"
      }
    );
  }

  if (!expense) {
    return result(
      "ORIGEN_NO_DISPONIBLE",
      "GASTO_NO_ENCONTRADO",
      historical
    );
  }

  if (
    !sameId(distribution.gastoId, expense._id) ||
    !sameId(distribution.empresaId, expense.empresaId) ||
    !sameId(distribution.sedeId, expense.sedeId)
  ) {
    return result(
      "ORIGEN_NO_DISPONIBLE",
      "GASTO_NO_ACREDITADO",
      historical
    );
  }

  if (expense.estado !== "registrado") {
    return result(
      "ORIGEN_INVALIDO",
      "GASTO_NO_VIGENTE",
      historical
    );
  }

  let current;

  try {
    current = cents(
      expense.monto,
      "gastoOrigen"
    );

    if (
      current <= 0n ||
      current > BigInt(Number.MAX_SAFE_INTEGER)
    ) {
      throw Error("MONTO_INVALIDO");
    }

  } catch {
    return result(
      "ORIGEN_INVALIDO",
      "PRECISION_NO_ACREDITADA",
      historical
    );
  }

  if (assigned > current) {
    return result(
      "SOBREASIGNADO",
      "GASTO_ORIGINAL_REDUCIDO",
      {
        ...historical,
        montoOrigenActual: formatCents(current),
        exceso: formatCents(assigned - current)
      }
    );
  }

  if (original !== current) {
    return result(
      "DESACTUALIZADO",
      "IMPORTE_ORIGINAL_MODIFICADO",
      {
        ...historical,
        montoOrigenActual: formatCents(current)
      }
    );
  }

  if (
    !validDate(expense.updatedAt) ||
    !validDate(distribution.origenActualizadoAt)
  ) {
    return result(
      "ORIGEN_INVALIDO",
      "VERSION_ORIGINAL_NO_ACREDITADA",
      historical
    );
  }

  if (
    analyticalExpenseVersion(expense).getTime() !==
      distribution.origenActualizadoAt.getTime()
  ) {
    return result(
      "DESACTUALIZADO",
      "VERSION_ORIGINAL_MODIFICADA",
      {
        ...historical,
        montoOrigenActual: formatCents(current)
      }
    );
  }

  return result(
    "CONCILIADO",
    null,
    {
      ...historical,
      montoOrigenActual: formatCents(current),
      montoDistribuidoVigente: formatCents(assigned),
      pendiente: formatCents(current - assigned),
      coberturaCompleta: assigned === current
    }
  );
}

module.exports = Object.freeze({
  reconcileDistribution,
  parseStoredCents
});
