"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validarSolicitud,
  pesosExactos,
  identidadCobro,
  confirmarCobro
} = require(
  "../../core/movilidad/cobro-contable.service"
);

const solicitud = {
  ingresoId: "a".repeat(24),
  confirmacionCobro: true,
  metodo: "efectivo",
  recibido: "100000.00"
};

const identidad = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  usuarioId: "c".repeat(24),
  ingresoId: "d".repeat(24)
};

test("Convierte importes sin perder centavos", () => {
  assert.equal(pesosExactos(1), "0.01");
  assert.equal(pesosExactos(10000001), "100000.01");
});

test("Rechaza importes invalidos", () => {
  for (const monto of [
    0, -1, 1.5, NaN, Infinity
  ]) {
    assert.throws(
      () => pesosExactos(monto),
      { code: "IMPORTE_CONTABLE_INVALIDO" }
    );
  }
});

test("Identidad determinista de cobro", () => {
  assert.equal(
    identidadCobro(identidad),
    identidadCobro(identidad)
  );
});

test("Identidad SHA256 completa", () => {
  assert.match(
    identidadCobro(identidad),
    /^[a-f0-9]{64}$/
  );
});

test("Aislamiento de identidades", () => {
  for (const campo of Object.keys(identidad)) {
    assert.notEqual(
      identidadCobro(identidad),
      identidadCobro({
        ...identidad,
        [campo]: "f".repeat(24)
      })
    );
  }
});

test("Exige confirmacion explicita", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      confirmacionCobro: false
    }),
    { code: "CONFIRMACION_COBRO_REQUERIDA" }
  );
});

test("Rechaza importe impuesto por cliente", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      total: 1
    }),
    { code: "SOLICITUD_COBRO_INVALIDA" }
  );
});

test("Rechaza alcance impuesto por cliente", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      empresaId: "b".repeat(24)
    }),
    { code: "SOLICITUD_COBRO_INVALIDA" }
  );
});

test("No admite medio de pago desconocido", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      metodo: "desconocido"
    }),
    { code: "METODO_PAGO_INVALIDO" }
  );
});

test("Exige efectivo recibido", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      recibido: undefined
    }),
    { code: "EFECTIVO_RECIBIDO_REQUERIDO" }
  );
});

test("No inventa cuenta bancaria", () => {
  assert.equal(
    validarSolicitud(solicitud).cuentaId,
    null
  );
});

test("Rechaza cuenta invalida", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      cuentaId: "invalida"
    }),
    { code: "IDENTIFICADOR_INVALIDO" }
  );
});

test("No acepta metadatos de origen externos", () => {
  assert.throws(
    () => validarSolicitud({
      ...solicitud,
      metadata: {}
    }),
    { code: "SOLICITUD_COBRO_INVALIDA" }
  );
});

test("Solicitud normalizada e inmutable", () => {
  assert.ok(
    Object.isFrozen(
      validarSolicitud(solicitud)
    )
  );
});

test("Bloquea usuario no autorizado", async () => {
  await assert.rejects(
    confirmarCobro(null, solicitud),
    { statusCode: 403 }
  );
});
