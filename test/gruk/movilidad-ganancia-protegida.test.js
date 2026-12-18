"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  crearServicio
} = require("../../core/movilidad/finanzas.service");

const scope = {
  empresaId: new mongoose.Types.ObjectId().toString(),
  sedeId: new mongoose.Types.ObjectId().toString(),
  usuarioId: new mongoose.Types.ObjectId().toString(),
  moneda: "COP"
};

function servicio(gastos) {
  return crearServicio({
    models: {
      MovilidadPerfil: {
        findOne() {
          return {
            async lean() {
              return {
                moneda: "COP",
                porcentajes: {
                  gananciaBps: 1000,
                  compensacionDuenoBps: 600,
                  impuestosBps: 600,
                  operacionBps: 7800
                }
              };
            }
          };
        }
      },
      MovilidadIngreso: {
        async aggregate() {
          return [{
            cantidad: 1,
            total: 10000000,
            ganancia: 1000000,
            dueno: 600000,
            impuestos: 600000,
            operacion: 7800000
          }];
        }
      },
      MovilidadGasto: {
        async aggregate() {
          return [{
            cantidad: 1,
            total: gastos
          }];
        }
      }
    }
  });
}

test("La ganancia permanece reservada ante deficit", async () => {
  const cuenta = await servicio(9000000).obtenerCuenta(scope);

  assert.equal(cuenta.saldos.gananciaMinor, 1000000);
  assert.equal(cuenta.saldos.operacionMinor, -1200000);

  assert.equal(
    cuenta.controlFinanciero.deficitOperativoMinor,
    1200000
  );

  assert.equal(
    cuenta.controlFinanciero.operacionDisponibleMinor,
    0
  );

  assert.equal(
    cuenta.controlFinanciero.estado,
    "DEFICIT_OPERATIVO"
  );
});

test("El saldo virtual no inventa dinero", async () => {
  const cuenta = await servicio(9000000).obtenerCuenta(scope);

  assert.equal(
    cuenta.controlFinanciero.saldoVirtualNetoMinor,
    1000000
  );

  assert.equal(
    cuenta.controlFinanciero.reservasProtegidasMinor,
    2200000
  );

  assert.equal(
    cuenta.controlFinanciero.reservasProtegidasMinor -
    cuenta.controlFinanciero.deficitOperativoMinor,
    cuenta.controlFinanciero.saldoVirtualNetoMinor
  );
});

test("Identifica insuficiencia total de recursos", async () => {
  const cuenta = await servicio(12000000).obtenerCuenta(scope);

  assert.equal(
    cuenta.controlFinanciero.saldoVirtualNetoMinor,
    -2000000
  );

  assert.equal(
    cuenta.controlFinanciero.gananciaProtegidaMinor,
    1000000
  );

  assert.equal(
    cuenta.controlFinanciero.deficitOperativoMinor,
    4200000
  );
});

test("Sin deficit conserva disponibilidad operativa", async () => {
  const cuenta = await servicio(3000000).obtenerCuenta(scope);

  assert.equal(
    cuenta.controlFinanciero.operacionDisponibleMinor,
    4800000
  );

  assert.equal(
    cuenta.controlFinanciero.deficitOperativoMinor,
    0
  );

  assert.equal(
    cuenta.controlFinanciero.estado,
    "SIN_DEFICIT_OPERATIVO"
  );
});

test("La cuenta virtual no se presenta como saldo bancario real", async () => {
  const cuenta = await servicio(3000000).obtenerCuenta(scope);

  assert.equal(cuenta.naturaleza, "DISTRIBUCION_VIRTUAL");

  assert.equal(
    cuenta.controlFinanciero.naturaleza,
    "RESERVAS_VIRTUALES_NO_BANCARIAS"
  );

  assert.equal(
    cuenta.controlFinanciero.requiereConciliacionBancaria,
    true
  );
});

test("La alerta no ordena consumir la ganancia", async () => {
  const cuenta = await servicio(9000000).obtenerCuenta(scope);

  assert.ok(cuenta.alertas.length > 0);

  assert.match(
    cuenta.alertas.join(" "),
    /no descontará automáticamente/
  );

  assert.doesNotMatch(
    cuenta.alertas.join(" "),
    /déficit sale de tu ganancia/
  );
});
