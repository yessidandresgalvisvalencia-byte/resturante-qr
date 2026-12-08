"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateCenter,
  validateAllocation,
  distributeExact,
  verifyExpenseCoverage
} = require("../../core/costos/costos.contract");

const base = Object.freeze({
  operationId: "00000000-0000-4000-8000-000000000001",
  gastoId: "507f1f77bcf86cd799439011",
  concepto: "Servicio de energia",
  tipo: "servicio_publico",
  valor: "1000000.01",
  departamento: "ADM-01",
  metodo: "directo",
  observacion: "Distribucion empresarial",
  periodo: "2026-12"
});

test("normaliza centros de costo", () => {
  assert.deepEqual(
    validateCenter({
      codigo: " adm-01 ",
      nombre: " Administracion "
    }),
    {
      codigo: "ADM-01",
      nombre: "Administracion"
    }
  );
});

test("rechaza centros sin identidad valida", () => {
  for (const codigo of [
    "",
    "../otro",
    "<script>",
    "A B",
    null,
    123,
    "x".repeat(100)
  ]) {
    assert.throws(() =>
      validateCenter({
        codigo,
        nombre: "Administracion"
      })
    );
  }
});

test("rechaza campos de autoridad provenientes del cliente", () => {
  for (const key of [
    "empresaId",
    "sedeId",
    "restaurantId",
    "rol",
    "actorId",
    "estadoPago",
    "cuentaId",
    "saldo",
    "__proto__",
    "constructor"
  ]) {
    assert.throws(
      () => validateAllocation({
        ...base,
        [key]: "manipulado"
      }),
      /CAMPO_NO_PERMITIDO/
    );
  }
});

test("rechaza propiedades accessor", () => {
  const input = { ...base };

  Object.defineProperty(input, "valor", {
    enumerable: true,
    get() {
      throw new Error("NO_DEBE_EJECUTARSE");
    }
  });

  assert.throws(
    () => validateAllocation(input),
    /ACCESOR_NO_PERMITIDO/
  );
});

test("preserva precision monetaria", () => {
  const result = validateAllocation(base);

  assert.equal(
    result.montoCentavos,
    "100000001"
  );

  assert.equal(result.valor, "1000000.01");
  assert.equal(result.moneda, "COP");

  assert.equal(
    result.naturaleza,
    "DISTRIBUCION_ANALITICA"
  );
});

test("rechaza numeros binarios y formatos ambiguos", () => {
  for (const valor of [
    100,
    0.1,
    NaN,
    Infinity,
    null,
    "",
    "0",
    "-1",
    "0.001",
    "1e5",
    "1,000",
    "01",
    "99999999999999999999999999"
  ]) {
    assert.throws(() =>
      validateAllocation({
        ...base,
        valor
      })
    );
  }
});

test("rechaza origen financiero inexistente en contrato", () => {
  for (const gastoId of [
    undefined,
    "",
    "no-es-object-id",
    { "$ne": null }
  ]) {
    assert.throws(() =>
      validateAllocation({
        ...base,
        gastoId
      })
    );
  }
});

test("rechaza periodos invalidos", () => {
  for (const periodo of [
    "2026-00",
    "2026-13",
    "26-12",
    "2026-1",
    "0000-01",
    null
  ]) {
    assert.throws(() =>
      validateAllocation({
        ...base,
        periodo
      })
    );
  }
});

test("rechaza identificadores de operacion ambiguos", () => {
  for (const operationId of [
    null,
    "",
    "123",
    "00000000-0000-1000-8000-000000000001"
  ]) {
    assert.throws(() =>
      validateAllocation({
        ...base,
        operationId
      })
    );
  }
});

test("valida catalogos de costos", () => {
  assert.throws(() =>
    validateAllocation({
      ...base,
      tipo: "inventado"
    })
  );

  assert.throws(() =>
    validateAllocation({
      ...base,
      metodo: "inventado"
    })
  );
});

test("preserva caracteres de texto sin ejecutarlos", () => {
  const concepto = "<img src=x onerror=alert(1)>";

  const result = validateAllocation({
    ...base,
    concepto
  });

  assert.equal(result.concepto, concepto);
});

test("distribuye un millon de pesos sin perder centavos", () => {
  const result = distributeExact("1000000.00", [
    { codigo: "A", peso: "1" },
    { codigo: "B", peso: "1" },
    { codigo: "C", peso: "1" }
  ]);

  assert.deepEqual(
    result.map(row => row.valor),
    [
      "333333.34",
      "333333.33",
      "333333.33"
    ]
  );
});

test("distribucion determinista independiente del orden", () => {
  const rows = [
    { codigo: "Z", peso: "3" },
    { codigo: "A", peso: "3" },
    { codigo: "M", peso: "3" }
  ];

  assert.deepEqual(
    distributeExact("1.00", rows),
    distributeExact("1.00", [...rows].reverse())
  );
});

test("rechaza centros duplicados normalizados", () => {
  assert.throws(
    () => distributeExact("100", [
      { codigo: "ADM", peso: "1" },
      { codigo: "adm", peso: "1" }
    ]),
    /CENTRO_DUPLICADO/
  );
});

test("rechaza ponderaciones invalidas", () => {
  for (const peso of [
    "0",
    "-1",
    "1.2",
    "1e3",
    "01",
    1,
    null
  ]) {
    assert.throws(() =>
      distributeExact("100", [
        { codigo: "A", peso }
      ])
    );
  }
});

test("limita la cantidad de distribuciones", () => {
  const rows = Array.from(
    { length: 101 },
    (_, index) => ({
      codigo: "C" + index,
      peso: "1"
    })
  );

  assert.throws(() =>
    distributeExact("1000", rows)
  );
});

test("reconciliacion de cobertura parcial", () => {
  assert.deepEqual(
    verifyExpenseCoverage(
      "1000000",
      ["300000", "200000"]
    ),
    {
      gasto: "1000000.00",
      distribuido: "500000.00",
      pendiente: "500000.00",
      completo: false,
      moneda: "COP"
    }
  );
});

test("reconciliacion de cobertura completa", () => {
  const result = verifyExpenseCoverage(
    "1000000",
    ["333333.34", "333333.33", "333333.33"]
  );

  assert.equal(result.completo, true);
  assert.equal(result.pendiente, "0.00");
});

test("impide distribuir mas dinero que el gasto original", () => {
  assert.throws(
    () => verifyExpenseCoverage(
      "1000000",
      ["800000", "300000"]
    ),
    /COSTO_EXCEDE_GASTO_ORIGEN/
  );
});

test("conservacion monetaria en escenarios deterministas", () => {
  for (let i = 1; i <= 500; i++) {
    const cents = BigInt(i * 7919);

    const total =
      (cents / 100n).toString() +
      "." +
      (cents % 100n).toString().padStart(2, "0");

    const result = distributeExact(total, [
      { codigo: "A", peso: String(i + 1) },
      { codigo: "B", peso: String(i + 3) },
      { codigo: "C", peso: String(i + 7) }
    ]);

    const observed = result.reduce(
      (sum, row) =>
        sum + BigInt(row.montoCentavos),
      0n
    );

    assert.equal(observed, cents);
  }
});

test("resultados del contrato son inmutables", () => {
  const result = validateAllocation(base);

  assert.equal(Object.isFrozen(result), true);

  assert.throws(() => {
    result.valor = "0.00";
  });

  const rows = distributeExact("10.00", [
    { codigo: "A", peso: "1" }
  ]);

  assert.equal(Object.isFrozen(rows), true);
  assert.equal(Object.isFrozen(rows[0]), true);
});
