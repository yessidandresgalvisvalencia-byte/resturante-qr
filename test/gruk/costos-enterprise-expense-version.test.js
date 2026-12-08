"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const Gasto = require("../../models/Gasto");

const {
  analyticalExpenseVersion,
  nextPaymentVersion
} = require(
  "../../core/costos/costos.expense.version"
);

const original = new Date(
  "2026-12-01T12:00:00.000Z"
);

const payment = new Date(
  "2026-12-02T12:00:00.000Z"
);

test("gasto historico conserva updatedAt original", () => {

  assert.deepEqual(

    analyticalExpenseVersion({
      updatedAt: original
    }),

    original
  );
});

test("pago acreditado conserva version analitica", () => {

  assert.deepEqual(

    analyticalExpenseVersion({

      updatedAt: payment,

      _grukCostosVersionPago: {

        origenAt: original,

        pagoAt: payment

      }
    }),

    original
  );
});

test("actualizacion externa invalida marcador de pago", () => {

  const external = new Date(
    payment.getTime() + 1000
  );

  assert.deepEqual(

    analyticalExpenseVersion({

      updatedAt: external,

      _grukCostosVersionPago: {

        origenAt: original,

        pagoAt: payment

      }
    }),

    external
  );
});

test("marcador corrupto no acredita version anterior", () => {

  assert.deepEqual(

    analyticalExpenseVersion({

      updatedAt: original,

      _grukCostosVersionPago: {

        origenAt: payment,

        pagoAt: original

      }
    }),

    original
  );
});

test("version de pago consecutivo conserva origen", () => {

  const result = nextPaymentVersion({

    updatedAt: payment,

    _grukCostosVersionPago: {

      origenAt: original,

      pagoAt: payment

    }

  }, payment);

  assert.deepEqual(
    result.marker.origenAt,
    original
  );

  assert.ok(
    result.updatedAt > payment
  );

  assert.deepEqual(

    result.marker.pagoAt,

    result.updatedAt
  );
});

test("fecha de pago es monotona", () => {

  const result = nextPaymentVersion({

    updatedAt: payment

  }, original);

  assert.equal(

    result.updatedAt.getTime(),

    payment.getTime() + 1
  );
});

test("version invalida se rechaza", () => {

  assert.equal(

    analyticalExpenseVersion({
      updatedAt: null
    }),

    null
  );

  assert.throws(() =>

    nextPaymentVersion({
      updatedAt: null
    })
  );
});

test("marcador de pago permanece privado", () => {

  const field = Gasto.schema.path(
    "_grukCostosVersionPago"
  );

  assert.ok(field);

  assert.equal(
    field.options.select,
    false
  );

  const row = Gasto.hydrate({

    _id:
      "507f1f77bcf86cd799439011",

    concepto: "Prueba",

    monto: 500.01,

    _grukCostosVersionPago: {

      origenAt: original,

      pagoAt: payment

    }
  });

  assert.equal(

    Object.hasOwn(

      row.toJSON(),

      "_grukCostosVersionPago"
    ),

    false
  );
});
