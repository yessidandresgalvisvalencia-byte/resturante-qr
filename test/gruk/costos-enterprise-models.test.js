"use strict";

/*
 * Pruebas locales de contratos Mongoose.
 *
 * No conectan a MongoDB.
 * No utilizan credenciales.
 * No inician la aplicacion.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Centro = require(
  "../../core/costos/models/CentroCosto"
);

const Distribucion = require(
  "../../core/costos/models/DistribucionCosto"
);

const Operacion = require(
  "../../core/costos/models/OperacionCosto"
);

function oid() {
  return new mongoose.Types.ObjectId();
}

const empresaId = oid();
const sedeId = oid();
const actorId = oid();
const gastoId = oid();

function center(overrides = {}) {
  return {
    empresaId,
    sedeId,

    codigo: "ADM-01",
    nombre: "Administracion",

    creadoPor: actorId,
    creadoPorTipo: "USUARIO",

    actualizadoPor: actorId,
    actualizadoPorTipo: "USUARIO",

    ...overrides
  };
}

function line(overrides = {}) {
  return {
    centroId: oid(),
    codigo: "ADM-01",
    nombreCentro: "Administracion",
    montoCentavos: "10001",
    ...overrides
  };
}

function distribution(overrides = {}) {
  return {
    empresaId,
    sedeId,
    gastoId,

    concepto: "Energia",
    tipo: "servicio_publico",
    metodo: "directo",
    periodo: "2026-12",

    montoOrigenCentavos: "20002",
    montoDistribuidoCentavos: "10001",

    origenActualizadoAt: new Date(),
    lineas: [line()],
    estado: "PARCIAL",

    creadoPor: actorId,
    creadoPorTipo: "USUARIO",

    actualizadoPor: actorId,
    actualizadoPorTipo: "USUARIO",

    ...overrides
  };
}

function operation(overrides = {}) {
  return {
    empresaId,
    sedeId,

    actorId,
    actorTipo: "USUARIO",

    operationId:
      "00000000-0000-4000-8000-000000000001",

    requestHash: "a".repeat(64),

    action: "CENTRO_CREADO",
    resourceId: oid(),

    revisionAnterior: null,
    revisionPosterior: 0,

    hashAnterior: null,
    hashPosterior: "b".repeat(64),

    ...overrides
  };
}

test("modelos no abren conexion MongoDB", () => {
  assert.equal(
    mongoose.connection.readyState,
    0
  );

  for (const model of [
    Centro,
    Distribucion,
    Operacion
  ]) {
    assert.equal(
      model.schema.options.autoIndex,
      false
    );

    assert.equal(
      model.schema.options.autoCreate,
      false
    );
  }
});

test("centro empresarial valido", async () => {
  const document = new Centro(center());

  await document.validate();

  assert.equal(document.estado, "ACTIVO");
  assert.equal(document.codigo, "ADM-01");
});

test("centro requiere empresa y sede", async () => {
  for (const field of [
    "empresaId",
    "sedeId"
  ]) {
    await assert.rejects(
      new Centro(
        center({
          [field]: undefined
        })
      ).validate()
    );
  }
});

test("centro rechaza codigo no canonico", async () => {
  await assert.rejects(
    new Centro(
      center({ codigo: "adm-01" })
    ).validate()
  );
});

test("centro rechaza campos no declarados", () => {
  assert.throws(
    () => new Centro(
      center({
        restaurantId: "legacy",
        saldo: 5000
      })
    ),
    /strict mode/i
  );
});

test("archivado requiere actor y fecha", async () => {
  await assert.rejects(
    new Centro(
      center({
        estado: "ARCHIVADO"
      })
    ).validate()
  );

  await new Centro(
    center({
      estado: "ARCHIVADO",
      archivadoAt: new Date(),
      archivadoPor: actorId,
      archivadoPorTipo: "USUARIO"
    })
  ).validate();
});

test("centro activo no admite evidencia de archivado", async () => {
  await assert.rejects(
    new Centro(
      center({
        archivadoAt: new Date(),
        archivadoPor: actorId,
        archivadoPorTipo: "USUARIO"
      })
    ).validate()
  );
});

test("identidad empresarial inmutable", () => {
  for (const model of [
    Centro,
    Distribucion,
    Operacion
  ]) {
    assert.equal(
      model.schema.path("empresaId")
        .options.immutable,
      true
    );

    assert.equal(
      model.schema.path("sedeId")
        .options.immutable,
      true
    );
  }
});

test("centros y distribuciones tienen version optimista", () => {
  for (const model of [
    Centro,
    Distribucion
  ]) {
    assert.equal(
      model.schema.options.optimisticConcurrency,
      true
    );

    assert.equal(
      model.schema.options.versionKey,
      "revision"
    );
  }
});

test("indice unico de centros por tenant y sede", () => {
  const index = Centro.schema.indexes()
    .find(
      ([keys, options]) =>
        options.name ===
        "uq_centro_costo_tenant_sede_codigo"
    );

  assert.ok(index);
  assert.equal(index[1].unique, true);

  assert.deepEqual(
    index[0],
    {
      empresaId: 1,
      sedeId: 1,
      codigo: 1
    }
  );
});

test("una distribucion por gasto y empresa", () => {
  const index = Distribucion.schema.indexes()
    .find(
      ([keys, options]) =>
        options.name ===
        "uq_distribucion_tenant_gasto"
    );

  assert.ok(index);
  assert.equal(index[1].unique, true);

  assert.deepEqual(
    index[0],
    {
      empresaId: 1,
      gastoId: 1
    }
  );
});

test("distribucion parcial exacta", async () => {
  const document = new Distribucion(
    distribution()
  );

  await document.validate();

  assert.deepEqual(
    document.resumenAnalitico(),
    {
      moneda: "COP",
      origen: "200.02",
      distribuidoHistorico: "100.01",
      distribuidoVigente: "100.01",
      pendiente: "100.01",
      estado: "PARCIAL"
    }
  );
});

test("distribucion completa", async () => {
  const document = new Distribucion(
    distribution({
      estado: "COMPLETA",
      montoDistribuidoCentavos: "20002",

      lineas: [
        line(),

        line({
          codigo: "OP-01",
          nombreCentro: "Operaciones"
        })
      ]
    })
  );

  await document.validate();

  assert.equal(
    document.resumenAnalitico().pendiente,
    "0.00"
  );
});

test("impide sobreasignacion", async () => {
  await assert.rejects(
    new Distribucion(
      distribution({
        montoDistribuidoCentavos: "30000",

        lineas: [
          line({
            montoCentavos: "30000"
          })
        ]
      })
    ).validate()
  );
});

test("impide discrepancias en total distribuido", async () => {
  await assert.rejects(
    new Distribucion(
      distribution({
        montoDistribuidoCentavos: "1"
      })
    ).validate()
  );
});

test("impide centros duplicados", async () => {
  const repeated = oid();

  await assert.rejects(
    new Distribucion(
      distribution({
        montoDistribuidoCentavos: "20002",
        estado: "COMPLETA",

        lineas: [
          line({
            centroId: repeated
          }),

          line({
            centroId: repeated,
            codigo: "OP-01"
          })
        ]
      })
    ).validate()
  );
});

test("impide codigos duplicados", async () => {
  await assert.rejects(
    new Distribucion(
      distribution({
        montoDistribuidoCentavos: "20002",
        estado: "COMPLETA",

        lineas: [
          line(),
          line()
        ]
      })
    ).validate()
  );
});

test("impide estado completo con cobertura parcial", async () => {
  await assert.rejects(
    new Distribucion(
      distribution({
        estado: "COMPLETA"
      })
    ).validate()
  );
});

test("rechaza montos fuera de rango", async () => {
  for (const value of [
    "-1",
    "0",
    "0.1",
    "1e5",
    "9007199254740992"
  ]) {
    await assert.rejects(
      new Distribucion(
        distribution({
          montoOrigenCentavos: value
        })
      ).validate()
    );
  }
});

test("borrador sin distribuciones valido", async () => {
  const document = new Distribucion(
    distribution({
      lineas: [],
      montoDistribuidoCentavos: "0",
      estado: "BORRADOR"
    })
  );

  await document.validate();

  assert.equal(
    document.resumenAnalitico().pendiente,
    "200.02"
  );
});

test("reversion conserva historial pero no saldo analitico vigente", async () => {
  const document = new Distribucion(
    distribution({
      estado: "REVERSADA",

      reversadoAt: new Date(),
      reversadoPor: actorId,
      reversadoPorTipo: "USUARIO",

      motivoReversion:
        "Correccion autorizada"
    })
  );

  await document.validate();

  const summary =
    document.resumenAnalitico();

  assert.equal(
    summary.distribuidoHistorico,
    "100.01"
  );

  assert.equal(
    summary.distribuidoVigente,
    "0.00"
  );

  assert.equal(
    summary.pendiente,
    "200.02"
  );
});

test("reversion sin justificacion rechazada", async () => {
  await assert.rejects(
    new Distribucion(
      distribution({
        estado: "REVERSADA"
      })
    ).validate()
  );
});

test("operacion inicial con evidencia valida", async () => {
  await new Operacion(
    operation()
  ).validate();
});

test("operacion rechaza identificador invalido", async () => {
  await assert.rejects(
    new Operacion(
      operation({
        operationId: "duplicado"
      })
    ).validate()
  );
});

test("operacion rechaza hash invalido", async () => {
  await assert.rejects(
    new Operacion(
      operation({
        requestHash: "incorrecto"
      })
    ).validate()
  );
});

test("operacion inicial requiere revision cero", async () => {
  await assert.rejects(
    new Operacion(
      operation({
        revisionPosterior: 3
      })
    ).validate()
  );
});

test("revision posterior debe continuar secuencia", async () => {
  const valid = operation({
    action: "CENTRO_ACTUALIZADO",
    revisionAnterior: 2,
    revisionPosterior: 3,
    hashAnterior: "c".repeat(64)
  });

  await new Operacion(valid).validate();

  await assert.rejects(
    new Operacion({
      ...valid,
      revisionPosterior: 5
    }).validate()
  );
});

test("indice de idempotencia empresarial declarado", () => {
  const index = Operacion.schema.indexes()
    .find(
      ([keys, options]) =>
        options.name ===
        "uq_operacion_costo_tenant_uuid"
    );

  assert.ok(index);
  assert.equal(index[1].unique, true);

  assert.deepEqual(
    index[0],
    {
      empresaId: 1,
      operationId: 1
    }
  );
});

test("registro de evidencia bloquea actualizacion por query", async () => {
  await assert.rejects(
    Operacion.updateOne(
      { _id: oid() },
      { $set: { resultado: "CONFIRMADO" } }
    ).exec(),
    /GRUK_COSTOS_EVIDENCIA_NO_MUTABLE/
  );
});

test("registro de evidencia bloquea eliminacion por query", async () => {
  await assert.rejects(
    Operacion.deleteOne({
      _id: oid()
    }).exec(),
    /GRUK_COSTOS_EVIDENCIA_NO_MUTABLE/
  );
});

test("validaciones no establecen conexion de datos", () => {
  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
