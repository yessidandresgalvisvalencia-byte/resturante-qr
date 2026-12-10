"use strict";

/*
 * Version analitica de Gasto.
 *
 * Una actualizacion acreditada exclusivamente
 * como cambio de pago conserva la version
 * analitica anterior.
 *
 * Cualquier otra actualizacion vuelve a utilizar
 * updatedAt como referencia.
 */

function validDate(value) {

  return value instanceof Date &&
    Number.isFinite(value.getTime());
}

function analyticalExpenseVersion(expense) {

  if (
    !expense ||
    !validDate(expense.updatedAt)
  ) {
    return null;
  }

  const marker =
    expense._grukCostosVersionPago;

  if (
    !marker ||
    !validDate(marker.origenAt) ||
    !validDate(marker.pagoAt)
  ) {
    return new Date(
      expense.updatedAt.getTime()
    );
  }

  if (
    marker.pagoAt.getTime() !==
      expense.updatedAt.getTime() ||

    marker.origenAt.getTime() >
      marker.pagoAt.getTime()
  ) {
    return new Date(
      expense.updatedAt.getTime()
    );
  }

  return new Date(
    marker.origenAt.getTime()
  );
}

function nextPaymentVersion(expense, now = new Date()) {

  if (
    !expense ||
    !validDate(expense.updatedAt) ||
    !validDate(now)
  ) {
    throw Error("GASTO_VERSION_NO_ACREDITADA");
  }

  const origin =
    analyticalExpenseVersion(expense);

  const updatedAt = new Date(

    Math.max(

      now.getTime(),

      expense.updatedAt.getTime() + 1

    )
  );

  if (!validDate(updatedAt)) {
    throw Error("GASTO_VERSION_NO_ACREDITADA");
  }

  return {

    updatedAt,

    marker: {

      origenAt: origin,

      pagoAt: updatedAt

    }
  };
}

module.exports = Object.freeze({

  analyticalExpenseVersion,

  nextPaymentVersion

});
