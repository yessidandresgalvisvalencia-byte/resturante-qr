"use strict";

const express = require("express");

const auth = require(
  "../core/auth/auth.middleware"
);

const {
  listCenters,
  listDistributions,
  listEligibleExpenses
} = require(
  "../core/costos/costos.read.service"
);

const router = express.Router();

router.use((req, res, next) => {
  res.set(
    "Cache-Control",
    "private, no-store"
  );

  next();
});

router.use(auth);

function safeHandler(handler) {
  return async (req, res) => {
    try {
      const result = await handler(
        req.auth,
        req.query
      );

      return res.status(200).json(result);

    } catch (error) {
      const status =
        Number.isInteger(error?.statusCode) &&
        [400, 401, 403, 404, 409, 503]
          .includes(error.statusCode)
          ? error.statusCode
          : 500;

      const code =
        typeof error?.code === "string" &&
        /^COSTOS_[A-Z0-9_]+$/.test(error.code)
          ? error.code
          : "COSTOS_OPERACION_NO_DISPONIBLE";

      return res.status(status).json({
        ok: false,
        codigo: code
      });
    }
  };
}

router.get(
  "/centros",
  safeHandler(listCenters)
);

router.get(
  "/distribuciones",
  safeHandler(listDistributions)
);

router.get(
  "/gastos-elegibles",
  safeHandler(listEligibleExpenses)
);

const {
  listHistory
} = require(
  "../core/costos/costos.history.service"
);

router.get("/historial", async (req, res) => {

  res.set(
    "Cache-Control",
    "private, no-store"
  );

  try {

    const result = await listHistory(
      req.auth,
      req.query
    );

    return res.status(200).json(result);

  } catch (error) {

    const allowed = [
      400, 401, 403, 404, 409, 503
    ];

    const status = allowed.includes(
      error.statusCode
    )
      ? error.statusCode
      : 500;

    const candidate =
      error.code ?? error.message;

    const codigo =

      status !== 500 &&
      typeof candidate === "string" &&
      /^COSTOS_[A-Z0-9_]+$/.test(candidate)

        ? candidate

        : "COSTOS_HISTORIAL_NO_DISPONIBLE";

    return res.status(status).json({

      ok: false,
      codigo

    });
  }
});

module.exports = router;
