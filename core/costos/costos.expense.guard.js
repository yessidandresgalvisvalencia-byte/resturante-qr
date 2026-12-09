"use strict";

const mongoose = require("mongoose");
const Gasto = require("../../models/Gasto");

const { fail } = require("./costos.errors");

const {
  cents
} = require("../finanzas/dineroExacto");

function validateExpenseGuard(scope, expense) {

  if (
    !scope ||
    !expense ||
    !expense._id
  ) {
    fail("COSTOS_ORIGEN_NO_ACREDITADO", 409);
  }

  const objectId = value => {

    const text = String(value);

    if (!/^[a-f0-9]{24}$/i.test(text)) {
      fail("COSTOS_ORIGEN_NO_ACREDITADO", 409);
    }

    return new mongoose.Types.ObjectId(text);
  };

  for (const key of ["empresaId", "sedeId"]) {

    if (
      !scope[key] ||
      String(scope[key]) !== String(expense[key])
    ) {
      fail("COSTOS_ORIGEN_NO_ACREDITADO", 409);
    }
  }

  if (
    expense.estado !== "registrado" ||
    !(expense.updatedAt instanceof Date) ||
    !Number.isFinite(expense.updatedAt.getTime()) ||
    typeof expense.monto !== "number" ||
    !Number.isFinite(expense.monto)
  ) {
    fail("COSTOS_ORIGEN_NO_ACREDITADO", 409);
  }

  try {

    const amount = cents(
      expense.monto,
      "gastoOrigen"
    );

    if (
      amount <= 0n ||
      amount > BigInt(Number.MAX_SAFE_INTEGER)
    ) {
      throw Error("IMPORTE_INVALIDO");
    }

  } catch {

    fail("COSTOS_ORIGEN_NO_ACREDITADO", 409);
  }

  return {

    _id: objectId(expense._id),

    empresaId: objectId(scope.empresaId),

    sedeId: objectId(scope.sedeId),

    estado: "registrado",

    monto: expense.monto,

    updatedAt: expense.updatedAt

  };
}

async function guardExpense(scope, expense, session) {

  if (
    !session ||
    typeof session.inTransaction !== "function" ||
    !session.inTransaction()
  ) {
    fail("COSTOS_GUARDIA_NO_TRANSACCIONAL", 503);
  }

  const filter = validateExpenseGuard(
    scope,
    expense
  );

  /*
   * Escritura tecnica dentro de la transaccion.
   * No modifica datos monetarios ni contables.
   */

  const result = await Gasto.collection.updateOne(

    {
      ...filter,

        $expr: {
          $cond: [
            {
              $eq: [
                { $type: "$_grukCostosFence" },
                "missing"
              ]
            },
            true,
            {
              $cond: [
                { $isNumber: "$_grukCostosFence" },
                {
                  $and: [
                    { $gte: ["$_grukCostosFence", 0] },
                    { $lt: [
                        "$_grukCostosFence",
                        Number.MAX_SAFE_INTEGER
                    ]},
                    { $eq: [
                        "$_grukCostosFence",
                        { $trunc: "$_grukCostosFence" }
                    ]}
                  ]
                },
                false
              ]
            }
          ]
        },


      $or: [

        {
          _grukCostosFence: {
            $exists: false
          }
        },

        {
          _grukCostosFence: {
            $type: "number",
            $gte: 0,
            $lt: Number.MAX_SAFE_INTEGER
          }
        }
      ]
    },

    {
      $inc: {
        _grukCostosFence: 1
      }
    },

    { session }
  );

  if (
    result.matchedCount !== 1 ||
    result.modifiedCount !== 1
  ) {
    fail("COSTOS_ORIGEN_MODIFICADO", 409);
  }

  return true;
}

module.exports = Object.freeze({
  validateExpenseGuard,
  guardExpense
});
