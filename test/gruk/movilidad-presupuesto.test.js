"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  calcularPresupuesto
} = require("../../core/movilidad/presupuesto.service");

test("vehiculo propio sin cuota financiera", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 100000000,
    propiedad: "propio"
  });

  assert.equal(r.disponibleMinor, 100000000);
});

test("distribuye arriendo, combustible, cuota y mecanico", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 200000000,
    propiedad: "financiado",
    arriendoMensualMinor: 50000000,
    cuotaVehiculoMensualMinor: 40000000,
    costoRecargaMinor: 3000000,
    kilometrosAutonomia: 300,
    kilometrosMensuales: 2000,
    gastosVehiculo: [{
      id: "1",
      nombre: "Mecanico",
      valorMinor: 10000000
    }]
  });

  assert.equal(r.reservadoMinor, 120000000);
  assert.equal(r.disponibleMinor, 80000000);
});

test("vehiculo de tercero", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 50000000,
    propiedad: "tercero",
    liquidacionTerceroMensualMinor: 30000000
  });

  assert.equal(r.reservadoMinor, 30000000);
  assert.equal(r.disponibleMinor, 20000000);
});

test("vehiculo arrendado", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 100000000,
    propiedad: "arrendado",
    arriendoMensualMinor: 40000000
  });

  assert.equal(r.disponibleMinor, 60000000);
});

test("no reserva nuevamente una obligacion pagada", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 50000000,
    propiedad: "propio",
    arriendoMensualMinor: 40000000,
    pagosConfirmados: {
      arriendo: 40000000
    }
  });

  assert.equal(r.reservadoMinor, 0);
  assert.equal(r.disponibleMinor, 50000000);
});

test("descuenta pagos parciales", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 50000000,
    propiedad: "financiado",
    cuotaVehiculoMensualMinor: 40000000,
    pagosConfirmados: {
      financiacion: 15000000
    }
  });

  assert.equal(r.reservadoMinor, 25000000);
});

test("detecta insuficiencia de ingresos", () => {
  const r = calcularPresupuesto({
    saldoRealMinor: 10000000,
    propiedad: "arrendado",
    arriendoMensualMinor: 40000000
  });

  assert.equal(r.disponibleMinor, 0);
  assert.equal(r.faltanteMinor, 30000000);
});

test("rechaza cuota financiera de vehiculo propio", () => {
  assert.throws(() => calcularPresupuesto({
    saldoRealMinor: 10000000,
    propiedad: "propio",
    cuotaVehiculoMensualMinor: 5000000
  }));
});

test("rechaza gastos duplicados", () => {
  const gasto = {
    id: "1",
    nombre: "Mecanico",
    valorMinor: 100000
  };

  assert.throws(() => calcularPresupuesto({
    saldoRealMinor: 10000000,
    propiedad: "propio",
    gastosVehiculo: [gasto, gasto]
  }));
});
