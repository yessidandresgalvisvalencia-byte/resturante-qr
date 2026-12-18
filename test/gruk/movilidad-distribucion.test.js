"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  calcularCombustible,
  distribuir
} = require("../../core/movilidad/distribucion.service");

const obligaciones = [
  {
    id: "1",
    nombre: "Gasolina",
    pendienteMinor: 30000
  },
  {
    id: "2",
    nombre: "Arriendo",
    pendienteMinor: 40000
  },
  {
    id: "3",
    nombre: "Cuota vehiculo",
    pendienteMinor: 20000
  },
  {
    id: "4",
    nombre: "Mecanico",
    pendienteMinor: 10000
  }
];

test("distribuye obligaciones y conserva excedente", () => {
  const r = distribuir({
    saldoRealMinor: 150000,
    obligaciones
  });

  assert.equal(r.reservadoMinor, 100000);
  assert.equal(r.disponibleMinor, 50000);
  assert.equal(r.faltanteMinor, 0);
});

test("distribuye proporcionalmente cuando falta dinero", () => {
  const r = distribuir({
    saldoRealMinor: 50000,
    obligaciones
  });

  assert.equal(r.reservadoMinor, 50000);
  assert.equal(r.disponibleMinor, 0);
  assert.equal(r.faltanteMinor, 50000);

  assert.equal(
    r.fondos.reduce(
      (s, f) => s + f.reservadoMinor,
      0
    ),
    50000
  );
});

test("no inventa dinero cuando el saldo es cero", () => {
  const r = distribuir({
    saldoRealMinor: 0,
    obligaciones
  });

  assert.equal(r.reservadoMinor, 0);
  assert.equal(r.disponibleMinor, 0);
  assert.equal(r.faltanteMinor, 100000);
});

test("sin obligaciones conserva el saldo disponible", () => {
  const r = distribuir({
    saldoRealMinor: 50000,
    obligaciones: []
  });

  assert.equal(r.disponibleMinor, 50000);
  assert.equal(r.reservadoMinor, 0);
});

test("rechaza obligaciones duplicadas", () => {
  assert.throws(() => distribuir({
    saldoRealMinor: 50000,
    obligaciones: [
      obligaciones[0],
      obligaciones[0]
    ]
  }));
});

test("rechaza importes negativos", () => {
  assert.throws(() => distribuir({
    saldoRealMinor: -1,
    obligaciones
  }));
});

test("calcula consumo de combustible por kilometraje", () => {
  const r = calcularCombustible({
    costoRecargaMinor: 3000000,
    kilometrosAutonomia: 300,
    kilometrosRecorridos: 100
  });

  assert.equal(r.costoPorKmMinor, 10000);
  assert.equal(r.consumoEstimadoMinor, 1000000);
});

test("rechaza autonomia cero", () => {
  assert.throws(() => calcularCombustible({
    costoRecargaMinor: 3000000,
    kilometrosAutonomia: 0,
    kilometrosRecorridos: 100
  }));
});

test("conserva cada unidad monetaria durante el reparto", () => {
  const r = distribuir({
    saldoRealMinor: 2,
    obligaciones: [
      { id: "a", nombre: "A", pendienteMinor: 1 },
      { id: "b", nombre: "B", pendienteMinor: 1 },
      { id: "c", nombre: "C", pendienteMinor: 1 }
    ]
  });

  assert.equal(
    r.fondos.reduce(
      (s, f) => s + f.reservadoMinor,
      0
    ),
    2
  );
});
