"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  calcularTarifa,
  cotizarViaje
} = require("../../core/movilidad/tarifa.service");

const perfil = Object.freeze({
  costoRecargaMinor: 2000000,
  kilometrosAutonomia: 150,
  kilometrosMensuales: 2000,
  arriendoMensualMinor: 50000000,
  cuotaVehiculoMensualMinor: 30000000,
  liquidacionTerceroMensualMinor: 0,
  porcentajes: {
    gananciaBps: 1000,
    compensacionDuenoBps: 600,
    impuestosBps: 600,
    operacionBps: 7800
  },
  tarifa: {
    factorRecogidaBps: 5000,
    minimaViajeMinor: 0,
    redondeoMinor: 10000
  }
});

function tarifaBase() {
  return calcularTarifa({
    perfil,
    gastosVariables30dMinor: 10000000
  });
}

function verificarCotizacion(recogida, paquete) {
  const tarifa = tarifaBase();

  const viaje = cotizarViaje({
    tarifa,
    metrosRecogida: recogida,
    metrosPaquete: paquete
  });

  assert.equal(viaje.metrosRecogida, recogida);
  assert.equal(viaje.metrosPaquete, paquete);

  assert.ok(
    viaje.reparto.operacionMinor >=
      viaje.costoIntegralMinor
  );

  assert.ok(
    BigInt(viaje.reparto.gananciaMinor) * 10n >=
      BigInt(viaje.totalMinor)
  );

  assert.equal(
    viaje.reparto.gananciaMinor +
    viaje.reparto.compensacionDuenoMinor +
    viaje.reparto.impuestosMinor +
    viaje.reparto.operacionMinor,
    viaje.totalMinor
  );

  assert.equal(
    viaje.cobroRecogidaMinor +
    viaje.cobroPaqueteMinor +
    viaje.ajusteTotalMinor,
    viaje.totalMinor
  );

  assert.equal(
    viaje.coberturaOperativaGarantizada,
    true
  );

  return viaje;
}

test("Protege la rentabilidad de todos los kilometros", () => {
  verificarCotizacion(5000, 12000);
});

test("Protege recogidas largas y entregas cortas", () => {
  verificarCotizacion(25000, 1000);
});

test("Protege servicios sin desplazamiento previo", () => {
  verificarCotizacion(0, 15000);
});

test("Protege desplazamientos sin paquete", () => {
  verificarCotizacion(12000, 0);
});

test("Conserva tarifa diferenciada de recogida", () => {
  const tarifa = tarifaBase();

  assert.ok(tarifa.tarifaKmRecogidaMinor > 0);

  assert.ok(
    tarifa.tarifaKmRecogidaMinor <
    tarifa.tarifaKmMinor
  );
});

test("Rechaza cotizaciones sin distancia", () => {
  assert.throws(
    () => cotizarViaje({
      tarifa: tarifaBase(),
      metrosRecogida: 0,
      metrosPaquete: 0
    }),
    { code: "DISTANCIA_TOTAL_REQUERIDA" }
  );
});

test("Mantiene cobertura y reparto en 1000 recorridos", () => {
  for (let i = 1; i <= 1000; i++) {
    verificarCotizacion(
      (i * 173) % 50000,
      (i * 317) % 80000 + 1
    );
  }
});
