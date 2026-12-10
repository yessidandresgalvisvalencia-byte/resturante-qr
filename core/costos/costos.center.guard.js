"use strict";

const mongoose = require("mongoose");

const Centro = require("./models/CentroCosto");

const { fail } = require("./costos.errors");

/*
 * Obtiene un conflicto de escritura sobre el mismo
 * documento utilizado por el archivado.
 *
 * No modifica importes, codigo, nombre, estado
 * ni revision empresarial.
 *
 * updatedAt avanza estrictamente para evitar
 * que la escritura sea una operacion sin cambios.
 */

async function guardActiveCenter(
  scope,
  center,
  session
) {

  if (
    !session ||
    !session.inTransaction() ||
    !center?._id
  ) {
    fail("COSTOS_GUARDIA_NO_TRANSACCIONAL", 503);
  }

  const objectId = value =>
    new mongoose.Types.ObjectId(String(value));

  const result = await Centro.collection.updateOne(

    {
      _id: objectId(center._id),
      empresaId: objectId(scope.empresaId),
      sedeId: objectId(scope.sedeId),
      estado: "ACTIVO",
      updatedAt: { $type: "date" }
    },

    [{
      $set: {
        updatedAt: {
          $max: [
            { $add: ["$updatedAt", 1] },
            "$$NOW"
          ]
        }
      }
    }],

    { session }
  );

  if (
    result.matchedCount !== 1 ||
    result.modifiedCount !== 1
  ) {
    fail("COSTOS_CENTRO_NO_ACREDITADO", 409);
  }
}

module.exports = Object.freeze({
  guardActiveCenter
});
