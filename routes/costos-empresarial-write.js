"use strict";

const express = require("express");

const auth = require(
  "../core/auth/auth.middleware"
);

const { createCenter } = require(
  "../core/costos/costos.service"
);

const { reverseDistribution } = require(
  "../core/costos/costos.reversal.service"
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

router.use(express.json({
  limit: "32kb",
  strict: true
}));

function safeWrite(handler, createdStatus = 200) {

  return async (req, res) => {

    try {

      const result = await handler(
        req.auth,
        req.body
      );

      if (result.confirmado !== true) {

        return res.status(503).json({

          ok: false,
          codigo: "COSTOS_RESULTADO_NO_CONFIRMADO"

        });
      }

      return res.status(
        result.repetido ? 200 : createdStatus
      ).json(result);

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

router.post(
  "/centros",
  safeWrite(createCenter, 201)
);

router.post(
  "/distribuciones/reversion",
  safeWrite(reverseDistribution)
);

const { updateCenter } = require(
  "../core/costos/costos.center.service"
);

router.patch(
  "/centros",
  safeWrite(updateCenter)
);

const { archiveCenter } = require(
  "../core/costos/costos.center.archive"
);

router.post(
  "/centros/archivo",
  safeWrite(archiveCenter)
);

const { createDistribution } = require(
  "../core/costos/costos.service"
);

const { redistribute } = require(
  "../core/costos/costos.redistribution.service"
);

router.post(
  "/distribuciones",
  safeWrite(createDistribution, 201)
);

router.patch(
  "/distribuciones",
  safeWrite(redistribute)
);

module.exports = router;
