"use strict";

/*
 * GRUK EMPRESARIAL V2000
 * Contrato de costos analiticos.
 *
 * No registra gastos financieros.
 * No modifica caja, tesoreria o ledger.
 * No admite identificadores de tenant del cliente.
 * No realiza operaciones de entrada/salida.
 *
 * Reutiliza el motor monetario empresarial existente.
 */

const {
  parseMoneyToCents,
  formatCents
} = require("../finance/enterpriseMoney");

const MAX_CENTS = BigInt(Number.MAX_SAFE_INTEGER);
const MAX_DISTRIBUTIONS = 100;
const MAX_OBSERVATION = 1000;

const TYPES = Object.freeze([
  "materia_prima",
  "mano_obra",
  "servicio_publico",
  "lavanderia",
  "depreciacion",
  "gasto_anticipado",
  "cargo_diferido",
  "alimentacion_empleados",
  "mantenimiento",
  "otro"
]);

const METHODS = Object.freeze([
  "directo",
  "porcentaje",
  "empleados",
  "area",
  "consumo",
  "prendas"
]);

const TYPE_SET = new Set(TYPES);
const METHOD_SET = new Set(METHODS);

class CostContractError extends Error {
  constructor(code) {
    super(code);
    this.name = "CostContractError";
    this.code = code;
    this.statusCode = 400;
  }
}

function reject(code) {
  throw new CostContractError(code);
}

function assertRecord(value, allowed, label) {
  if (!value || typeof value !== "object" ||
      Array.isArray(value)) {
    reject(label + "_INVALIDO");
  }

  const proto = Object.getPrototypeOf(value);

  if (proto !== Object.prototype && proto !== null) {
    reject(label + "_PROTOTIPO_INVALIDO");
  }

  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" ||
        !allowed.includes(key)) {
      reject(label + "_CAMPO_NO_PERMITIDO");
    }

    const descriptor =
      Object.getOwnPropertyDescriptor(value, key);

    if (!descriptor || !("value" in descriptor)) {
      reject(label + "_ACCESOR_NO_PERMITIDO");
    }
  }

  return value;
}

function normalizedText(
  value,
  label,
  min,
  max,
  optional = false
) {
  if (value === undefined && optional) return "";

  if (typeof value !== "string") {
    reject(label + "_INVALIDO");
  }

  if (value.length > max * 4) {
    reject(label + "_LONGITUD");
  }

  const text = value.normalize("NFC").trim();

  if (text.length < min || text.length > max) {
    reject(label + "_LONGITUD");
  }

  if (/[\u0000-\u001f\u007f-\u009f]/u.test(text)) {
    reject(label + "_CARACTER_INVALIDO");
  }

  if (/[\u202a-\u202e\u2066-\u2069]/u.test(text)) {
    reject(label + "_DIRECCION_INVALIDA");
  }

  return text;
}

function normalizeCenterCode(value) {
  const code = normalizedText(
    value,
    "CENTRO_CODIGO",
    1,
    32
  ).toUpperCase();

  if (!/^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(code)) {
    reject("CENTRO_CODIGO_FORMATO");
  }

  return code;
}

function validateCenter(input) {
  assertRecord(
    input,
    ["codigo", "nombre"],
    "CENTRO"
  );

  return Object.freeze({
    codigo: normalizeCenterCode(input.codigo),
    nombre: normalizedText(
      input.nombre,
      "CENTRO_NOMBRE",
      1,
      120
    )
  });
}

function positiveMoney(value) {
  let cents;

  try {
    cents = parseMoneyToCents(value);
  } catch {
    reject("COSTO_MONTO_INVALIDO");
  }

  if (cents <= 0n || cents > MAX_CENTS) {
    reject("COSTO_MONTO_RANGO");
  }

  return cents;
}

function validateOperationId(value) {
  if (
    typeof value !== "string" ||
    value.length !== 36 ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  ) {
    reject("OPERACION_ID_INVALIDO");
  }

  return value.toLowerCase();
}

function validateExpenseId(value) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{24}$/i.test(value)
  ) {
    reject("GASTO_ID_INVALIDO");
  }

  return value.toLowerCase();
}

function validatePeriod(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  ) {
    reject("PERIODO_INVALIDO");
  }

  const year = Number(value.slice(0, 4));

  if (year < 1900 || year > 9999) {
    reject("PERIODO_RANGO");
  }

  return value;
}

function validateAllocation(input) {
  assertRecord(
    input,
    [
      "operationId",
      "gastoId",
      "concepto",
      "tipo",
      "valor",
      "departamento",
      "metodo",
      "observacion",
      "periodo"
    ],
    "COSTO"
  );

  if (!TYPE_SET.has(input.tipo)) {
    reject("COSTO_TIPO_INVALIDO");
  }

  if (!METHOD_SET.has(input.metodo)) {
    reject("COSTO_METODO_INVALIDO");
  }

  const cents = positiveMoney(input.valor);

  return Object.freeze({
    operationId: validateOperationId(input.operationId),
    gastoId: validateExpenseId(input.gastoId),
    concepto: normalizedText(
      input.concepto,
      "COSTO_CONCEPTO",
      1,
      200
    ),
    tipo: input.tipo,
    montoCentavos: cents.toString(),
    valor: formatCents(cents),
    departamento: normalizeCenterCode(
      input.departamento
    ),
    metodo: input.metodo,
    observacion: normalizedText(
      input.observacion,
      "COSTO_OBSERVACION",
      0,
      MAX_OBSERVATION,
      true
    ),
    periodo: validatePeriod(input.periodo),
    moneda: "COP",
    naturaleza: "DISTRIBUCION_ANALITICA"
  });
}

function validateWeight(value) {
  if (
    typeof value !== "string" ||
    value.length > 12 ||
    !/^[1-9]\d*$/.test(value)
  ) {
    reject("DISTRIBUCION_PESO_INVALIDO");
  }

  return BigInt(value);
}

/*
 * Largest remainder method.
 *
 * Garantiza que la suma de las distribuciones
 * sea exactamente igual al monto original.
 *
 * Los empates se resuelven por codigo ASCII.
 */
function distributeExact(total, input) {
  const totalCents = positiveMoney(total);

  if (
    !Array.isArray(input) ||
    input.length === 0 ||
    input.length > MAX_DISTRIBUTIONS
  ) {
    reject("DISTRIBUCIONES_CANTIDAD_INVALIDA");
  }

  const seen = new Set();

  const rows = input.map(item => {
    assertRecord(
      item,
      ["codigo", "peso"],
      "DISTRIBUCION"
    );

    const codigo = normalizeCenterCode(item.codigo);

    if (seen.has(codigo)) {
      reject("DISTRIBUCION_CENTRO_DUPLICADO");
    }

    seen.add(codigo);

    return {
      codigo,
      peso: validateWeight(item.peso)
    };
  });

  const totalWeight = rows.reduce(
    (sum, row) => sum + row.peso,
    0n
  );

  for (const row of rows) {
    const numerator = totalCents * row.peso;

    row.centavos = numerator / totalWeight;
    row.remainder = numerator % totalWeight;
  }

  const assigned = rows.reduce(
    (sum, row) => sum + row.centavos,
    0n
  );

  let pending = totalCents - assigned;

  rows.sort((a, b) => {
    if (a.remainder !== b.remainder) {
      return a.remainder > b.remainder ? -1 : 1;
    }

    return a.codigo < b.codigo
      ? -1
      : a.codigo > b.codigo
        ? 1
        : 0;
  });

  for (let index = 0; pending > 0n; index++) {
    rows[index].centavos += 1n;
    pending -= 1n;
  }

  rows.sort((a, b) =>
    a.codigo < b.codigo
      ? -1
      : a.codigo > b.codigo
        ? 1
        : 0
  );

  return Object.freeze(
    rows.map(row => Object.freeze({
      codigo: row.codigo,
      montoCentavos: row.centavos.toString(),
      valor: formatCents(row.centavos)
    }))
  );
}

function verifyExpenseCoverage(
  expenseAmount,
  allocationAmounts
) {
  const expenseCents = positiveMoney(expenseAmount);

  if (
    !Array.isArray(allocationAmounts) ||
    allocationAmounts.length > 10000
  ) {
    reject("COBERTURA_INVALIDA");
  }

  let allocated = 0n;

  for (const amount of allocationAmounts) {
    allocated += positiveMoney(amount);

    if (allocated > expenseCents) {
      reject("COSTO_EXCEDE_GASTO_ORIGEN");
    }
  }

  return Object.freeze({
    gasto: formatCents(expenseCents),
    distribuido: formatCents(allocated),
    pendiente: formatCents(
      expenseCents - allocated
    ),
    completo: allocated === expenseCents,
    moneda: "COP"
  });
}

module.exports = Object.freeze({
  CostContractError,
  TYPES,
  METHODS,
  validateCenter,
  validateAllocation,
  validateOperationId,
  validateExpenseId,
  validatePeriod,
  normalizeCenterCode,
  distributeExact,
  verifyExpenseCoverage
});
