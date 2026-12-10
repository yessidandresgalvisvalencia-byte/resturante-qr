"use strict";

/*
 * Activacion explicita.
 *
 * Sin variable, el modulo permanece deshabilitado.
 * No crea indices ni abre conexiones automaticamente.
 */

function costsEnabled(env = process.env) {

  return env.GRUK_COSTOS_ENTERPRISE_ENABLED ===
    "true";
}

function infrastructureGuard(
  verify = () => require("./costos.provision")
    .assertCostInfrastructure()
) {
  return async function costInfrastructureGuard(req, res, next) {
    res.set("Cache-Control", "private, no-store");

    try {
      if (await verify() !== true) {
        throw Error("COSTOS_INFRAESTRUCTURA_NO_ACREDITADA");
      }
    } catch {
      return res.status(503).json({
        ok: false,
        codigo: "COSTOS_INFRAESTRUCTURA_NO_DISPONIBLE"
      });
    }

    return next();
  };
}

function mountEnterpriseCosts(app, env = process.env) {

  if (!costsEnabled(env)) {
    return false;
  }

  if (!app || typeof app.use !== "function") {

    throw TypeError(
      "COSTOS_APLICACION_INVALIDA"
    );
  }

  const express = require("express");

  const router = express.Router();

  router.use(require("../auth/auth.middleware"));
  router.use(infrastructureGuard());

  router.use(
    require("../../routes/costos-empresarial")
  );

  router.use(
    require("../../routes/costos-empresarial-write")
  );

  app.use("/api/costos", router);

  return true;
}

module.exports = Object.freeze({

  costsEnabled,

  mountEnterpriseCosts,
  infrastructureGuard

});
