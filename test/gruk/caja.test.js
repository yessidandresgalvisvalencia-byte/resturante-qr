"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Venta = require("../../models/Venta");
const Gasto = require("../../models/Gasto");

const MovimientoCaja = require(
  "../../core/finanzas/models/MovimientoCaja"
);
const {
  construirCandidatoDesdeEvento,
  registrarMovimientoDesdeEvento,
  obtenerResumenCaja
} = require("../../core/finanzas/caja.service");

const EMPRESA_ID =
  "507f1f77bcf86cd799439001";
const SEDE_ID =
  "507f1f77bcf86cd799439002";

async function prepararGastoCaja({
  gastoId, monto, fecha, version,
  estadoPago = "pagado", referencia = null
}) {
  const filtro = {
    _id: new mongoose.Types.ObjectId(gastoId),
    empresaId: new mongoose.Types.ObjectId(EMPRESA_ID),
    sedeId: new mongoose.Types.ObjectId(SEDE_ID)
  };

  await Gasto.collection.updateOne(
    filtro,
    {
      $set: {
        concepto: "Gasto sintetico de prueba",
        categoria: "otros",
        monto,
        estado: "registrado",
        estadoPago,
        metodoPago: "",
        fecha: new Date(fecha),
        updatedAt: new Date(version),
        metadata: referencia
          ? { cajaReferencia: referencia }
          : {}
      },
      $setOnInsert: {
        createdAt: new Date(fecha)
      }
    },
    { upsert: true }
  );
}

test.before(async () => {
  const uri =
    process.env.TEST_MONGO_URI;

  if (!uri) {
    throw new Error(
      "TEST_MONGO_URI requerido"
    );
  }

  await mongoose.connect(
    uri,
    {
      dbName:
        "gruk_test_caja"
    }
  );

  await MovimientoCaja.deleteMany({});
});

test.after(async () => {
  await MovimientoCaja.deleteMany({});
  await Venta.deleteMany({ empresaId: EMPRESA_ID });
  await Gasto.deleteMany({ empresaId: EMPRESA_ID });
  await mongoose.disconnect();
});

test.beforeEach(async () => {
  await MovimientoCaja.deleteMany({});
  await Venta.deleteMany({ empresaId: EMPRESA_ID });
  await Gasto.deleteMany({ empresaId: EMPRESA_ID });
});

test("venta pagada crea una entrada canonica", () => {
  const candidato =
    construirCandidatoDesdeEvento({
      eventName:
        "VENTA_COMPLETADA",
      occurredAt:
        new Date(
          "2026-09-25T14:00:00Z"
        ),
      payload: {
        ventaId:
          "507f1f77bcf86cd799439011",
        empresaId:
          EMPRESA_ID,
        sedeId:
          SEDE_ID,
        total: 120000,
        metodoPago:
          "efectivo",
        fecha:
          "2026-09-25T13:55:00Z",
        sourceUpdatedAt:
          "2026-09-25T14:00:00Z"
      }
    });

  assert.ok(candidato);
  assert.equal(
    candidato.accion,
    "CONFIRMAR"
  );
  assert.equal(
    candidato.direccion,
    "ENTRADA"
  );
  assert.equal(
    candidato.monto,
    120000
  );
});

test("gasto pendiente no crea movimiento de caja", () => {
  const candidato =
    construirCandidatoDesdeEvento({
      eventName:
        "GASTO_REGISTRADO",
      occurredAt:
        new Date(
          "2026-09-25T15:00:00Z"
        ),
      payload: {
        gastoId:
          "507f1f77bcf86cd799439012",
        empresaId:
          EMPRESA_ID,
        monto: 300000,
        estadoPago:
          "pendiente"
      }
    });

  assert.equal(
    candidato,
    null
  );
});

test("pago tardio se contabiliza en la fecha de confirmacion y no en la fecha original", () => {
  const candidato =
    construirCandidatoDesdeEvento({
      eventName:
        "COMPRA_PAGO_ACTUALIZADO",
      occurredAt:
        new Date(
          "2026-09-25T16:00:00Z"
        ),
      payload: {
        compraId:
          "507f1f77bcf86cd799439013",
        empresaId:
          EMPRESA_ID,
        total: 210000,
        estadoPagoAnterior:
          "pendiente",
        estadoPago:
          "pagado",
        fecha:
          "2026-08-10T12:00:00Z",
        sourceUpdatedAt:
          "2026-09-25T15:59:30Z"
      }
    });

  assert.equal(
    candidato
      .confirmadoAt
      .toISOString(),
    "2026-09-25T15:59:30.000Z"
  );
});

test("repetir el mismo evento no duplica caja", async () => {
  const event = {
    eventName:
      "VENTA_COMPLETADA",
    occurredAt:
      new Date(
        "2026-09-25T17:00:00Z"
      ),
    payload: {
      ventaId:
        "507f1f77bcf86cd799439014",
      empresaId:
        EMPRESA_ID,
      sedeId:
        SEDE_ID,
      total: 100000,
      metodoPago:
        "transferencia",
      fecha:
        "2026-09-25T17:00:00Z",
      sourceUpdatedAt:
        "2026-09-25T17:00:00Z"
    }
  };

  await Venta.create({
    _id: event.payload.ventaId, empresaId: EMPRESA_ID, sedeId: SEDE_ID,
    concepto: "Venta de prueba", precioUnitario: 100000, total: 100000,
    estado: "pagada", metodoPago: "transferencia", fecha: event.payload.fecha
  });

  const primero =
    await registrarMovimientoDesdeEvento(
      event,
      { emitirEvento: false }
    );

  const segundo =
    await registrarMovimientoDesdeEvento(
      event,
      { emitirEvento: false }
    );

  assert.equal(
    primero.creado,
    true
  );

  assert.equal(
    segundo.creado,
    false
  );

  assert.equal(
    await MovimientoCaja.countDocuments({}),
    1
  );
});

test("pasar de pagado a pendiente crea reversion y elimina el efecto neto", async () => {
  const gastoId =
    "507f1f77bcf86cd799439015";

  await prepararGastoCaja({
    gastoId, monto: 50000,
    fecha: "2026-09-25T18:00:00Z",
    version: "2026-09-25T18:00:00Z"
  });

  await registrarMovimientoDesdeEvento(
    {
      eventName:
        "GASTO_REGISTRADO",
      occurredAt:
        new Date(
          "2026-09-25T18:00:00Z"
        ),
      payload: {
        gastoId,
        empresaId:
          EMPRESA_ID,
        sedeId:
          SEDE_ID,
        monto: 50000,
        estadoPago:
          "pagado",
        fecha:
          "2026-09-25T18:00:00Z",
        sourceUpdatedAt:
          "2026-09-25T18:00:00Z"
      }
    },
    { emitirEvento: false }
  );

  await prepararGastoCaja({
    gastoId, monto: 50000,
    fecha: "2026-09-25T18:00:00Z",
    version: "2026-09-25T19:00:00Z",
    estadoPago: "pendiente"
  });

  await registrarMovimientoDesdeEvento(
    {
      eventName:
        "GASTO_PAGO_ACTUALIZADO",
      occurredAt:
        new Date(
          "2026-09-25T19:00:00Z"
        ),
      payload: {
        gastoId,
        empresaId:
          EMPRESA_ID,
        sedeId:
          SEDE_ID,
        monto: 50000,
        estadoPagoAnterior:
          "pagado",
        estadoPago:
          "pendiente",
        fecha:
          "2026-09-25T18:00:00Z",
        sourceUpdatedAt:
          "2026-09-25T19:00:00Z"
      }
    },
    { emitirEvento: false }
  );

  const resumen =
    await obtenerResumenCaja({
      empresaId:
        EMPRESA_ID,
      sedeId:
        SEDE_ID,
      desde:
        new Date(
          "2026-09-25T00:00:00Z"
        ),
      hasta:
        new Date(
          "2026-09-26T00:00:00Z"
        )
    });

  assert.equal(
    await MovimientoCaja.countDocuments({}),
    2
  );

  assert.equal(
    resumen.gastosPagados.monto,
    0
  );

  assert.equal(
    resumen.flujoConfirmadoParcial,
    0
  );
});

test("referencia economica explicita evita doble conteo entre documentos distintos", async () => {
  const referencia =
    "PAGO-PROVEEDOR-ABC-001";

  const base = {
    empresaId:
      EMPRESA_ID,
    sedeId:
      SEDE_ID,
    monto: 70000,
    estadoPago:
      "pagado",
    cajaReferencia:
      referencia
  };

  await prepararGastoCaja({
    gastoId: "507f1f77bcf86cd799439016",
    monto: 70000,
    fecha: "2026-09-25T20:00:00Z",
    version: "2026-09-25T20:00:00Z",
    referencia
  });

  await registrarMovimientoDesdeEvento(
    {
      eventName:
        "GASTO_REGISTRADO",
      occurredAt:
        new Date(
          "2026-09-25T20:00:00Z"
        ),
      payload: {
        ...base,
        gastoId:
          "507f1f77bcf86cd799439016",
        fecha:
          "2026-09-25T20:00:00Z",
        sourceUpdatedAt:
          "2026-09-25T20:00:00Z"
      }
    },
    { emitirEvento: false }
  );

  const segundo =
    await registrarMovimientoDesdeEvento(
      {
        eventName:
          "COMPRA_REGISTRADA",
        occurredAt:
          new Date(
            "2026-09-25T20:01:00Z"
          ),
        payload: {
          empresaId:
            EMPRESA_ID,
          sedeId:
            SEDE_ID,
          compraId:
            "507f1f77bcf86cd799439017",
          total: 70000,
          estadoPago:
            "pagado",
          cajaReferencia:
            referencia,
          fecha:
            "2026-09-25T20:01:00Z",
          sourceUpdatedAt:
            "2026-09-25T20:01:00Z"
        }
      },
      { emitirEvento: false }
    );

  assert.equal(
    segundo.creado,
    false
  );

  assert.equal(
    segundo.deduplicado,
    true
  );

  assert.equal(
    await MovimientoCaja.countDocuments({}),
    1
  );
});


test("reversion posterior elimina el efecto del periodo original sin simular reembolso", async () => {
  const gastoId =
    "507f1f77bcf86cd799439018";

  await prepararGastoCaja({
    gastoId, monto: 90000,
    fecha: "2026-08-10T12:00:00Z",
    version: "2026-08-10T12:00:00Z"
  });

  await registrarMovimientoDesdeEvento(
    {
      eventName:
        "GASTO_REGISTRADO",
      occurredAt:
        new Date(
          "2026-08-10T12:00:00Z"
        ),
      payload: {
        gastoId,
        empresaId:
          EMPRESA_ID,
        sedeId:
          SEDE_ID,
        monto: 90000,
        estadoPago:
          "pagado",
        fecha:
          "2026-08-10T12:00:00Z",
        sourceUpdatedAt:
          "2026-08-10T12:00:00Z"
      }
    },
    { emitirEvento: false }
  );

  await prepararGastoCaja({
    gastoId, monto: 90000,
    fecha: "2026-08-10T12:00:00Z",
    version: "2026-09-25T12:00:00Z",
    estadoPago: "pendiente"
  });

  await registrarMovimientoDesdeEvento(
    {
      eventName:
        "GASTO_PAGO_ACTUALIZADO",
      occurredAt:
        new Date(
          "2026-09-25T12:00:00Z"
        ),
      payload: {
        gastoId,
        empresaId:
          EMPRESA_ID,
        sedeId:
          SEDE_ID,
        monto: 90000,
        estadoPagoAnterior:
          "pagado",
        estadoPago:
          "pendiente",
        fecha:
          "2026-08-10T12:00:00Z",
        sourceUpdatedAt:
          "2026-09-25T12:00:00Z"
      }
    },
    { emitirEvento: false }
  );

  const agosto =
    await obtenerResumenCaja({
      empresaId:
        EMPRESA_ID,
      sedeId:
        SEDE_ID,
      desde:
        new Date(
          "2026-08-01T00:00:00Z"
        ),
      hasta:
        new Date(
          "2026-09-01T00:00:00Z"
        )
    });

  const septiembre =
    await obtenerResumenCaja({
      empresaId:
        EMPRESA_ID,
      sedeId:
        SEDE_ID,
      desde:
        new Date(
          "2026-09-01T00:00:00Z"
        ),
      hasta:
        new Date(
          "2026-10-01T00:00:00Z"
        )
    });

  assert.equal(
    agosto.gastosPagados.monto,
    0
  );

  assert.equal(
    septiembre.entradasConfirmadas,
    0
  );

  assert.equal(
    septiembre.flujoConfirmadoParcial,
    0
  );
});

test("un evento de venta sin documento de origen no crea dinero", async () => {
  const result = await registrarMovimientoDesdeEvento({
    eventName: "VENTA_COMPLETADA",
    occurredAt: new Date("2026-09-25T17:00:00Z"),
    payload: { ventaId: "507f1f77bcf86cd799439099", empresaId: EMPRESA_ID, sedeId: SEDE_ID,
      total: 100000, metodoPago: "efectivo", fecha: "2026-09-25T17:00:00Z",
      sourceUpdatedAt: "2026-09-25T17:00:00Z" }
  }, { emitirEvento: false });
  assert.equal(result.creado, false);
  assert.equal(await MovimientoCaja.countDocuments({}), 0);
});


const bwVersion = "2026-12-08T12:00:00Z";
const bwGastoId = "507f1f77bcf86cd799439091";

for (const [nombre, cambios] of [
  ["inexistente", {
    gastoId: "507f1f77bcf86cd799439092"
  }],
  ["otra empresa", {
    empresaId: "507f1f77bcf86cd799439093"
  }],
  ["otra sede", {
    sedeId: "507f1f77bcf86cd799439094"
  }],
  ["importe adulterado", {
    monto: 1000.26
  }],
  ["version antigua", {
    sourceUpdatedAt: "2026-12-08T11:00:00Z"
  }],
  ["referencia adulterada", {
    cajaReferencia: "REFERENCIA-INCORRECTA"
  }]
]) {
  test("BW origen financiero real: " + nombre,
  async () => {
    await prepararGastoCaja({
      gastoId: bwGastoId,
      monto: 1000.25,
      fecha: bwVersion,
      version: bwVersion
    });

    const antes = await MovimientoCaja.countDocuments({});
    const gastoAntes = await Gasto.findById(bwGastoId).lean();

    const resultado = await registrarMovimientoDesdeEvento({
      eventName: "GASTO_REGISTRADO",
      occurredAt: new Date(bwVersion),
      payload: {
        gastoId: bwGastoId,
        empresaId: EMPRESA_ID,
        sedeId: SEDE_ID,
        monto: 1000.25,
        estadoPago: "pagado",
        metodoPago: "",
        fecha: bwVersion,
        sourceUpdatedAt: bwVersion,
        ...cambios
      }
    }, { emitirEvento: false });

    assert.equal(resultado.creado, false);
    assert.equal(resultado.ignorado, true);
    assert.equal(resultado.movimiento, null);
    assert.equal(resultado.motivo,
      "GASTO_ORIGEN_NO_ACREDITADO");

    assert.equal(
      await MovimientoCaja.countDocuments({}),
      antes
    );

    assert.deepEqual(
      await Gasto.findById(bwGastoId).lean(),
      gastoAntes
    );
  });
}


const bxId = "507f1f77bcf86cd799439095";
const bxFecha = "2026-12-08T12:00:00Z";

function bxEvento(cambios = {}) {
  return {
    eventName: "GASTO_REGISTRADO",
    occurredAt: new Date(bxFecha),
    payload: {
      gastoId: bxId,
      empresaId: EMPRESA_ID,
      sedeId: SEDE_ID,
      monto: 1500.25,
      estadoPago: "pagado",
      metodoPago: "",
      fecha: bxFecha,
      sourceUpdatedAt: bxFecha,
      ...cambios
    }
  };
}

async function bxPreparar() {
  await prepararGastoCaja({
    gastoId: bxId,
    monto: 1500.25,
    fecha: bxFecha,
    version: bxFecha
  });
}

async function bxEjecutar(evento = bxEvento()) {
  return registrarMovimientoDesdeEvento(
    evento, { emitirEvento: false }
  );
}

test("BX confirmacion legitima conserva centavos",
async () => {
  await bxPreparar();

  const resultado = await bxEjecutar();

  assert.equal(resultado.creado, true);
  assert.equal(resultado.movimiento.monto, 1500.25);
  assert.equal(resultado.movimiento.direccion, "SALIDA");
  assert.equal(await MovimientoCaja.countDocuments({}), 1);
});

test("BX evento repetido no duplica dinero", async () => {
  await bxPreparar();

  assert.equal((await bxEjecutar()).creado, true);
  assert.equal((await bxEjecutar()).creado, false);

  assert.equal(await MovimientoCaja.countDocuments({}), 1);
});

test("BX evento antiguo no reactiva gasto revertido",
async () => {
  await bxPreparar();
  assert.equal((await bxEjecutar()).creado, true);

  const version = "2026-12-08T13:00:00Z";

  await prepararGastoCaja({
    gastoId: bxId,
    monto: 1500.25,
    fecha: bxFecha,
    version,
    estadoPago: "pendiente"
  });

  const reversado = await bxEjecutar({
    ...bxEvento({
      estadoPagoAnterior: "pagado",
      estadoPago: "pendiente",
      sourceUpdatedAt: version
    }),
    eventName: "GASTO_PAGO_ACTUALIZADO"
  });

  assert.equal(reversado.creado, true);

  const antiguo = await bxEjecutar();

  assert.equal(antiguo.creado, false);
  assert.equal(antiguo.ignorado, true);
  assert.equal(await MovimientoCaja.countDocuments({}), 2);
});

test("BX concurrencia del mismo evento no duplica caja",
async () => {
  await bxPreparar();

  await MovimientoCaja.init();

  const resultados = await Promise.all(
    Array.from({length: 8}, () => bxEjecutar())
  );

  assert.equal(resultados.filter(r => r.creado).length, 1);

  assert.equal(await MovimientoCaja.countDocuments({
    origenId: bxId,
    empresaId: EMPRESA_ID,
    tipoAsiento: "CONFIRMACION"
  }), 1);
});


const { reconciliarPeriodoCaja } =
  require("../../core/finanzas/caja.service");

async function cfReconciliar() {
  return reconciliarPeriodoCaja({
    empresaId: EMPRESA_ID,
    desde: new Date("2026-12-01T00:00:00Z"),
    hasta: new Date("2027-01-01T00:00:00Z")
  });
}

test("CF recuperacion de gasto sin evento emitido",
async () => {
  await bxPreparar();

  assert.equal(await MovimientoCaja.countDocuments({}), 0);

  const resultado = await cfReconciliar();

  assert.equal(resultado.creados, 1);

  const movimiento = await MovimientoCaja.findOne({
    empresaId: EMPRESA_ID,
    sedeId: SEDE_ID,
    origenId: bxId,
    origenTipo: "GASTO"
  }).lean();

  assert.ok(movimiento);
  assert.equal(movimiento.monto, 1500.25);
  assert.equal(movimiento.direccion, "SALIDA");
  assert.equal(movimiento.tipoAsiento, "CONFIRMACION");
});

test("CF recuperacion repetida no duplica movimientos",
async () => {
  await bxPreparar();

  assert.equal((await cfReconciliar()).creados, 1);

  for (let i = 0; i < 3; i++) {
    assert.equal((await cfReconciliar()).creados, 0);
  }

  assert.equal(await MovimientoCaja.countDocuments({}), 1);
});

test("CF recuperacion de reversion sin evento emitido",
async () => {
  await bxPreparar();
  await cfReconciliar();

  await prepararGastoCaja({
    gastoId: bxId,
    monto: 1500.25,
    fecha: bxFecha,
    version: "2026-12-08T13:00:00Z",
    estadoPago: "pendiente"
  });

  assert.equal((await cfReconciliar()).creados, 1);
  assert.equal((await cfReconciliar()).creados, 0);

  const movimientos = await MovimientoCaja.find({
    empresaId: EMPRESA_ID,
    sedeId: SEDE_ID,
    origenId: bxId
  }).lean();

  assert.equal(movimientos.length, 2);

  const original = movimientos.find(
    m => m.tipoAsiento === "CONFIRMACION"
  );

  const reversado = movimientos.find(
    m => m.tipoAsiento === "REVERSION"
  );

  assert.ok(original && reversado);
  assert.equal(String(reversado.movimientoOriginalId),
    String(original._id));
  assert.equal(reversado.monto, original.monto);

  const resumen = await obtenerResumenCaja({
    empresaId: EMPRESA_ID,
    sedeId: SEDE_ID,
    desde: new Date("2026-12-01T00:00:00Z"),
    hasta: new Date("2027-01-01T00:00:00Z")
  });

  assert.equal(resumen.gastosPagados.monto, 0);
});


async function clSnapshot() {
  return Gasto.collection.findOne({
    _id: new mongoose.Types.ObjectId(bxId)
  });
}

test("CL rollback de confirmacion fallida", async t => {
  await bxPreparar();

  const antes = await clSnapshot();

  const mock = t.mock.method(
    MovimientoCaja, "create",
    async (docs, options) => {
      assert.ok(options.session.inTransaction());
      throw Error("CL_FALLO_ESCRITURA");
    }
  );

  await assert.rejects(
    () => bxEjecutar(),
    /CL_FALLO_ESCRITURA/
  );

  assert.equal(mock.mock.callCount(), 1);
  assert.deepEqual(await clSnapshot(), antes);
  assert.equal(await MovimientoCaja.countDocuments({}), 0);

  mock.mock.restore();

  const resultado = await bxEjecutar();
  assert.equal(resultado.creado, true);
  assert.equal(await MovimientoCaja.countDocuments({}), 1);
});

test("CL gasto empresarial sin sede", async () => {
  await bxPreparar();

  await Gasto.collection.updateOne({
    _id: new mongoose.Types.ObjectId(bxId)
  }, {
    $set: { sedeId: null }
  });

  const resultado = await bxEjecutar(
    bxEvento({ sedeId: null })
  );

  assert.equal(resultado.creado, true);
  assert.equal(resultado.movimiento.sedeId, null);
  assert.equal(resultado.movimiento.monto, 1500.25);
  assert.equal(await MovimientoCaja.countDocuments({}), 1);
});

test("CL rollback de reversion fallida", async t => {
  await bxPreparar();

  assert.equal((await bxEjecutar()).creado, true);

  const version = "2026-12-08T13:00:00Z";

  await prepararGastoCaja({
    gastoId: bxId,
    monto: 1500.25,
    fecha: bxFecha,
    version,
    estadoPago: "pendiente"
  });

  const evento = {
    ...bxEvento({
      estadoPagoAnterior: "pagado",
      estadoPago: "pendiente",
      sourceUpdatedAt: version
    }),
    eventName: "GASTO_PAGO_ACTUALIZADO"
  };

  const antes = await clSnapshot();
  const movimientosAntes =
    await MovimientoCaja.find({}).lean();

  const mock = t.mock.method(
    MovimientoCaja, "create",
    async (docs, options) => {
      assert.ok(options.session.inTransaction());
      throw Error("CL_FALLO_REVERSION");
    }
  );

  await assert.rejects(
    () => bxEjecutar(evento),
    /CL_FALLO_REVERSION/
  );

  assert.deepEqual(await clSnapshot(), antes);
  assert.deepEqual(
    await MovimientoCaja.find({}).lean(),
    movimientosAntes
  );

  mock.mock.restore();

  assert.equal(
    (await bxEjecutar(evento)).creado, true
  );

  assert.equal(await MovimientoCaja.countDocuments({}), 2);
});


test("CN cambio concurrente invalida confirmacion antigua",
async t => {
  await bxPreparar();

  const updateOriginal =
    Gasto.collection.updateOne.bind(Gasto.collection);

  let interceptado = false;

  t.mock.method(Gasto.collection, "updateOne",
    async (filter, update, options) => {
      if (options?.session && !interceptado) {
        interceptado = true;

        const cambio = await updateOriginal({
          _id: new mongoose.Types.ObjectId(bxId)
        }, {
          $set: {
            estadoPago: "pendiente",
            updatedAt: new Date(
              "2026-12-08T13:00:00Z"
            )
          }
        });

        assert.equal(cambio.modifiedCount, 1);
      }

      return updateOriginal(filter, update, options);
    });

  const resultado = await bxEjecutar();

  assert.equal(interceptado, true);
  assert.equal(resultado.creado, false);
  assert.equal(resultado.ignorado, true);

  assert.equal(
    await MovimientoCaja.countDocuments({}), 0
  );

  const gasto = await clSnapshot();

  assert.equal(gasto.estadoPago, "pendiente");
  assert.equal(gasto._grukCostosFence, undefined);
});

test("CN contador tecnico corrupto bloquea escritura",
async () => {
  await bxPreparar();

  await Gasto.collection.updateOne({
    _id: new mongoose.Types.ObjectId(bxId)
  }, {
    $set: { _grukCostosFence: -1 }
  });

  const antes = await clSnapshot();

  await assert.rejects(
    () => bxEjecutar(),
    /CAJA_ORIGEN_MODIFICADO/
  );

  assert.deepEqual(await clSnapshot(), antes);

  assert.equal(
    await MovimientoCaja.countDocuments({}), 0
  );
});


for (const [nombre, valor] of [
  ["fraccionario", 0.5],
  ["texto", "1"],
  ["nulo", null],
  ["limite excedido", Number.MAX_SAFE_INTEGER],
  ["booleano", true]
]) {
  test("CO contador corrupto: " + nombre,
  async () => {
    await bxPreparar();

    await Gasto.collection.updateOne({
      _id: new mongoose.Types.ObjectId(bxId)
    }, {
      $set: { _grukCostosFence: valor }
    });

    const antes = await clSnapshot();

    await assert.rejects(
      () => bxEjecutar(),
      /CAJA_ORIGEN_MODIFICADO/
    );

    assert.deepEqual(await clSnapshot(), antes);
    assert.equal(
      await MovimientoCaja.countDocuments({}), 0
    );
  });
}


const csGastos = require(
  "../../core/gastos/gastos.service"
);

async function csPreparar() {
  await bxPreparar();
  await Gasto.deleteMany({
    empresaId: EMPRESA_ID
  });
}

async function csCrear(estadoPago = "pendiente") {
  return csGastos.registrarGasto({
    empresaId: EMPRESA_ID,
    sedeId: SEDE_ID,
    concepto: "Certificacion financiera CS",
    categoria: "operativo",
    monto: 1500.25,
    estadoPago,
    fecha: new Date(),
    metodoPago: ""
  });
}

async function csPago(gasto, estadoPago) {
  return csGastos.actualizarEstadoPagoGasto({
    gastoId: gasto._id,
    empresaId: EMPRESA_ID,
    sedeId: SEDE_ID,
    estadoPago
  });
}

async function csMovimientos(gasto) {
  return MovimientoCaja.find({
    empresaId: EMPRESA_ID,
    origenTipo: "GASTO",
    origenId: gasto._id
  }).lean();
}

test("CS atomicidad: gasto pendiente sin salida",
async () => {
  await csPreparar();
  const gasto = await csCrear();

  assert.equal(gasto.estadoPago, "pendiente");
  assert.ok(await Gasto.exists({_id: gasto._id}));
  assert.equal((await csMovimientos(gasto)).length, 0);
});

test("CS atomicidad: gasto pagado contabilizado",
async () => {
  await csPreparar();
  const gasto = await csCrear("pagado");

  const movimientos = await csMovimientos(gasto);

  assert.equal(movimientos.length, 1);
  assert.equal(movimientos[0].monto, 1500.25);
  assert.equal(movimientos[0].direccion, "SALIDA");
  assert.equal(movimientos[0].tipoAsiento, "CONFIRMACION");
});

test("CS atomicidad: cambio de pago y reversion",
async () => {
  await csPreparar();
  const gasto = await csCrear();

  await csPago(gasto, "pagado");
  assert.equal((await csMovimientos(gasto)).length, 1);

  await csPago(gasto, "pagado");
  assert.equal((await csMovimientos(gasto)).length, 1);

  await csPago(gasto, "pendiente");

  const movimientos = await csMovimientos(gasto);

  assert.equal(movimientos.length, 2);
  assert.ok(movimientos.some(
    m => m.tipoAsiento === "REVERSION"
  ));

  assert.equal(
    (await Gasto.findById(gasto._id)).estadoPago,
    "pendiente"
  );
});

test("CS atomicidad: fallo revierte gasto nuevo",
async t => {
  await csPreparar();

  const antes = await Gasto.countDocuments({
    empresaId: EMPRESA_ID
  });

  t.mock.method(MovimientoCaja, "create",
    async (docs, options) => {
      assert.ok(options.session.inTransaction());
      throw Error("CS_FALLO_CONFIRMACION");
    });

  await assert.rejects(
    () => csCrear("pagado"),
    /CS_FALLO_CONFIRMACION/
  );

  assert.equal(await Gasto.countDocuments({
    empresaId: EMPRESA_ID
  }), antes);

  assert.equal(await MovimientoCaja.countDocuments({}), 0);
});

test("CS atomicidad: fallo revierte cambio de pago",
async t => {
  await csPreparar();
  const gasto = await csCrear();

  const antes = await Gasto.collection.findOne({
    _id: gasto._id
  });

  t.mock.method(MovimientoCaja, "create",
    async () => {
      throw Error("CS_FALLO_PAGO");
    });

  await assert.rejects(
    () => csPago(gasto, "pagado"),
    /CS_FALLO_PAGO/
  );

  assert.deepEqual(await Gasto.collection.findOne({
    _id: gasto._id
  }), antes);

  assert.equal((await csMovimientos(gasto)).length, 0);
});

test("CS atomicidad: fallo revierte cambio a pendiente",
async t => {
  await csPreparar();
  const gasto = await csCrear("pagado");

  const antes = await Gasto.collection.findOne({
    _id: gasto._id
  });

  const movimientos = await csMovimientos(gasto);

  t.mock.method(MovimientoCaja, "create",
    async () => {
      throw Error("CS_FALLO_REVERSION");
    });

  await assert.rejects(
    () => csPago(gasto, "pendiente"),
    /CS_FALLO_REVERSION/
  );

  assert.deepEqual(await Gasto.collection.findOne({
    _id: gasto._id
  }), antes);

  assert.deepEqual(
    await csMovimientos(gasto), movimientos
  );
});


const cwCuenta = require(
  "../../core/finanzas/models/CuentaTesoreria"
);
const cwTesoreria = require(
  "../../core/finanzas/tesoreria.service"
);
const cwBus = require("../../core/eventos/eventBus");

async function cwPreparar(t) {
  await csPreparar();
  assert.equal(mongoose.connection.name, "gruk_test_caja");
  await cwCuenta.init();

  const ids = [];
  t.after(async () => {
    await cwCuenta.deleteMany({_id: {$in: ids}});
  });

  return async (overrides = {}) => {
    const cuenta = await cwCuenta.create({
      empresaId: EMPRESA_ID,
      sedeId: SEDE_ID,
      nombre: "CW " + new mongoose.Types.ObjectId(),
      tipo: "BANCO",
      saldoInicial: 10000.50,
      saldoInicialAt: new Date("2020-01-01"),
      metodosPagoAsociados: ["transferencia"],
      createdBy: new mongoose.Types.ObjectId(),
      ...overrides
    });
    ids.push(cuenta._id);
    return cuenta;
  };
}

async function cwGasto() {
  return csGastos.registrarGasto({
    empresaId: EMPRESA_ID,
    sedeId: SEDE_ID,
    concepto: "Certificacion CW",
    categoria: "operativo",
    monto: 1500.25,
    metodoPago: "transferencia",
    estadoPago: "pagado"
  });
}

test("CW tesoreria descuenta saldo exacto", async t => {
  const crear = await cwPreparar(t);
  const cuenta = await crear();
  const gasto = await cwGasto();
  const [m] = await csMovimientos(gasto);

  assert.equal(String(m.cuentaTesoreriaId), String(cuenta._id));
  assert.equal(m.estadoAsignacionCuenta, "ASIGNADA");

  const saldo = await cwTesoreria.calcularSaldoCuenta(cuenta);
  assert.equal(saldo.salidas, 1500.25);
  assert.equal(saldo.saldoDisponible, 8500.25);
});

test("CW tesoreria recupera saldo tras reversion", async t => {
  const crear = await cwPreparar(t);
  const cuenta = await crear();
  const gasto = await cwGasto();

  await csPago(gasto, "pendiente");

  const saldo = await cwTesoreria.calcularSaldoCuenta(cuenta);
  assert.equal(saldo.salidas, 0);
  assert.equal(saldo.saldoDisponible, 10000.50);
});

test("CW tesoreria protege otras empresas y sedes", async t => {
  const crear = await cwPreparar(t);
  const ajena = await crear({
    empresaId: new mongoose.Types.ObjectId()
  });
  const otraSede = await crear({
    sedeId: new mongoose.Types.ObjectId()
  });

  const gasto = await cwGasto();
  const [m] = await csMovimientos(gasto);

  assert.equal(m.cuentaTesoreriaId, null);
  assert.equal(m.estadoAsignacionCuenta, "SIN_ASIGNAR");

  for (const cuenta of [ajena, otraSede]) {
    assert.equal(
      (await cwTesoreria.calcularSaldoCuenta(cuenta))
        .saldoDisponible, 10000.50
    );
  }
});

test("CW tesoreria asigna cuenta empresarial global", async t => {
  const crear = await cwPreparar(t);
  const cuenta = await crear({sedeId: null});
  const gasto = await cwGasto();
  const [m] = await csMovimientos(gasto);

  assert.equal(String(m.cuentaTesoreriaId), String(cuenta._id));
  assert.equal(
    (await cwTesoreria.calcularSaldoCuenta(cuenta))
      .saldoDisponible, 8500.25
  );
});

test("CW tesoreria evita asignacion ambigua", async t => {
  const crear = await cwPreparar(t);
  const cuentas = [await crear(), await crear()];
  const gasto = await cwGasto();
  const [m] = await csMovimientos(gasto);

  assert.equal(m.cuentaTesoreriaId, null);
  assert.equal(m.estadoAsignacionCuenta, "SIN_ASIGNAR");

  for (const cuenta of cuentas) {
    assert.equal(
      (await cwTesoreria.calcularSaldoCuenta(cuenta))
        .saldoDisponible, 10000.50
    );
  }

  const resumen = await cwTesoreria.obtenerResumenTesoreria({
    empresaId: EMPRESA_ID
  });
  assert.equal(resumen.estadoConfiabilidad, "PARCIAL");
  assert.equal(resumen.movimientosSinAsignar.salidas.monto, 1500.25);
});

test("CW tesoreria notifica despues del commit", async t => {
  const crear = await cwPreparar(t);
  await crear();

  const consultas = [];
  const listener = event => {
    const p = event.payload;
    consultas.push(Promise.all([
      Gasto.exists({_id: p.origenId}),
      MovimientoCaja.exists({_id: p.movimientoId})
    ]));
  };

  cwBus.on("CAJA_MOVIMIENTO_REGISTRADO", listener);
  t.after(() => cwBus.off("CAJA_MOVIMIENTO_REGISTRADO", listener));

  await cwGasto();

  assert.equal(consultas.length, 1);
  const [gasto, movimiento] = await consultas[0];
  assert.ok(gasto);
  assert.ok(movimiento);
});
