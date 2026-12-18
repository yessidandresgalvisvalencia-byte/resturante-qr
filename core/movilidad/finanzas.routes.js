"use strict";

// GRUK Movilidad · Rutas de finanzas del conductor.
// Se monta DENTRO del router de movilidad, por eso hereda su control de acceso
// (autenticación, DUEÑO/ADMIN_SEDE, actividad mensajeria_movilidad, sede y
// moneda) y recibe req.movilidadScope ya verificado.
//
//   GET  /api/movilidad/finanzas/perfil      PUT  /api/movilidad/finanzas/perfil
//   POST /api/movilidad/finanzas/ingresos    GET  /api/movilidad/finanzas/ingresos
//   POST /api/movilidad/finanzas/gastos      GET  /api/movilidad/finanzas/gastos
//   GET  /api/movilidad/finanzas/cuenta      GET  /api/movilidad/finanzas/tarifa
//   POST /api/movilidad/finanzas/cotizar

const express = require("express");
const Joi = require("joi");

const { crearServicio } = require("./finanzas.service");
const {
  buildOperationIdentity
} = require("../offline/offlineMovilidadIdentity.contract");

const MENSAJES = Object.freeze({
  GANANCIA_MINIMA_10_POR_CIENTO:
    "La ganancia del conductor es innegociable: mínimo 10 % de cada ingreso.",
  PORCENTAJES_SUPERAN_100: "Los porcentajes no pueden superar el 100 %.",
  OPERACION_NO_PUEDE_SER_CERO: "El porcentaje de gastos de operación no puede ser 0.",
  PERFIL_FINANCIERO_REQUERIDO:
    "Primero registra tus obligaciones y datos del vehículo.",
  AUTONOMIA_REQUERIDA: "Indica cuántos kilómetros te dura el combustible.",
  KILOMETRAJE_MENSUAL_REQUERIDO: "Indica cuántos kilómetros recorres al mes.",
  SIN_COSTOS_REGISTRADOS: "Registra tus costos para poder calcular la tarifa.",
  UBICACION_ACTUAL_REQUERIDA:
    "No tengo tu ubicación reciente. Activa el GPS o envía el origen.",
  COTIZACION_EN_CERO: "La cotización resultó en cero. Revisa los puntos.",
  MOVILIDAD_EVENT_CONFLICT:
    "Esta operación ya se registró con datos diferentes.",
  MOVILIDAD_OPERATION_MISMATCH: "Identidad de operación inconsistente.",
  MOVILIDAD_INVALID_EVENT: "Identidad de operación inválida.",
  MOVILIDAD_PROTECTED_FIELD: "Datos con campos protegidos."
});

const ESTADOS = Object.freeze({
  MOVILIDAD_EVENT_CONFLICT: 409,
  MOVILIDAD_OPERATION_MISMATCH: 409,
  UBICACION_ACTUAL_REQUERIDA: 409
});

const enteroSeguro = Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER);
const enteroPositivo = enteroSeguro.min(1);

const punto = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
  nombre: Joi.string().trim().max(120)
}).unknown(false);

const esquemaPerfil = Joi.object({
  propiedad: Joi.string().valid("propio", "financiado", "arrendado", "tercero").required(),
  arriendoMensualMinor: enteroSeguro.default(0),
  cuotaVehiculoMensualMinor: enteroSeguro.default(0),
  liquidacionTerceroMensualMinor: enteroSeguro.default(0),
  saldoPendienteMinor: enteroSeguro.default(0),
  acreedor: Joi.string().trim().max(120).allow("").default(""),
  costoRecargaMinor: enteroPositivo.required(),
  kilometrosAutonomia: enteroPositivo.required(),
  kilometrosMensuales: enteroPositivo.required(),
  porcentajes: Joi.object({
    gananciaBps: Joi.number().integer().min(1000).max(10000).default(1000),
    compensacionDuenoBps: Joi.number().integer().min(0).max(10000).default(600),
    impuestosBps: Joi.number().integer().min(0).max(10000).default(600)
  }).unknown(false).default(),
  tarifa: Joi.object({
    factorRecogidaBps: Joi.number().integer().min(2000).max(9000).default(5000),
    minimaViajeMinor: enteroSeguro.default(0),
    redondeoMinor: enteroPositivo.default(10000)
  }).unknown(false).default()
}).unknown(false).required();

const esquemaIngreso = Joi.object({
  montoMinor: enteroPositivo.required(),
  tipo: Joi.string().valid("viaje", "propina", "otro").default("viaje"),
  descripcion: Joi.string().trim().max(300).allow("").default(""),
  fecha: Joi.date().iso().max("now")
}).unknown(false).required();

const CATEGORIAS = [
  "combustible", "mantenimiento", "repuestos", "llantas", "lavado",
  "parqueadero", "peajes", "seguro", "tecnomecanica", "multas", "otro"
];

const esquemaGasto = Joi.object({
  categoria: Joi.string().valid(...CATEGORIAS).default("otro"),
  valorMinor: enteroPositivo.required(),
  descripcion: Joi.string().trim().max(300).allow("").default(""),
  fecha: Joi.date().iso().max("now")
}).unknown(false).required();

const esquemaCotizar = Joi.object({
  origen: punto,
  recogida: punto.required(),
  destinos: Joi.array().items(punto).min(1).max(10).required(),
  modo: Joi.string().valid("opciones", "ruta").default("opciones")
}).unknown(false).required();

function validar(esquema, cuerpo) {
  return esquema.validate(cuerpo, { abortEarly: false, convert: true });
}

// Mismas reglas que el presupuesto existente (presupuesto.service.js).
function reglasDePropiedad(perfil) {
  if (perfil.propiedad !== "financiado" && perfil.cuotaVehiculoMensualMinor !== 0) {
    return "La cuota solo aplica a vehículos financiados.";
  }
  if (perfil.propiedad !== "tercero" && perfil.liquidacionTerceroMensualMinor !== 0) {
    return "La liquidación a otra persona solo aplica si el vehículo es de un tercero.";
  }
  if (perfil.propiedad === "financiado" && perfil.cuotaVehiculoMensualMinor === 0) {
    return "Indica cuánto pagas al mes por el vehículo financiado.";
  }
  if (perfil.propiedad === "tercero" && perfil.liquidacionTerceroMensualMinor === 0) {
    return "Indica cuánto debes liquidar al mes a la otra persona.";
  }
  return null;
}

function responderError(res, error, etiqueta) {
  if (error?.isJoi) {
    return res.status(400).json({
      ok: false,
      error: "Datos inválidos",
      campos: error.details.map(d => d.path.join("."))
    });
  }

  if (["ValidationError", "CastError", "StrictModeError"].includes(error?.name)) {
    return res.status(400).json({ ok: false, error: "Datos inválidos" });
  }

  const codigo = error?.code;
  if (typeof codigo === "string" && (MENSAJES[codigo] || codigo.startsWith("COORDENADAS_INVALIDAS"))) {
    const estado = error.estado || ESTADOS[codigo] || 400;
    return res.status(estado).json({
      ok: false,
      error: MENSAJES[codigo] || "Coordenadas inválidas.",
      codigo
    });
  }

  if (typeof codigo === "string" && /^[A-Z_]+$/.test(codigo) && !error.estado) {
    return res.status(400).json({
      ok: false,
      error: "Revisa los valores ingresados.",
      codigo
    });
  }

  console.error(`[MOVILIDAD_FINANZAS:${etiqueta}]`, error?.name, error?.code);
  return res.status(500).json({
    ok: false,
    error: "No fue posible completar la operación."
  });
}

function identidadOperacion(req, scope) {
  const eventId = req.get("Idempotency-Key");
  if (eventId === undefined) return null;
  return buildOperationIdentity({
    context: {
      empresaId: scope.empresaId,
      sedeId: scope.sedeId,
      actorId: scope.usuarioId
    },
    eventId,
    payload: req.body
  });
}

const limite = valor => {
  const n = Number(valor);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, 200) : 50;
};

function crearFinanzasRouter({
  models = require("../../models/MovilidadFinanzas"),
  servicio = crearServicio({ models }),
  ubicaciones = require("./ubicacion.socket").store,
  confirmarCobro = (...args) =>
    require("./cobro-contable.service")
      .confirmarCobro(...args)
} = {}) {
  const router = express.Router();

  const alcance = (req, res) => {
    const scope = req.movilidadScope;
    if (!scope?.empresaId || !scope?.sedeId || !scope?.usuarioId || !scope?.moneda) {
      res.status(403).json({ ok: false, error: "Acceso no autorizado" });
      return null;
    }
    return scope;
  };

  router.get("/perfil", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      return res.json({ ok: true, perfil: await servicio.obtenerPerfil(scope) });
    } catch (error) {
      return responderError(res, error, "PERFIL_GET");
    }
  });

  router.put("/perfil", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      const { value, error } = validar(esquemaPerfil, req.body);
      if (error) return responderError(res, error, "PERFIL_PUT");

      const regla = reglasDePropiedad(value);
      if (regla) return res.status(400).json({ ok: false, error: regla });

      const perfil = await servicio.guardarPerfil(scope, value);
      const tarifa = await servicio.obtenerTarifa(scope).catch(() => null);
      return res.json({ ok: true, perfil, tarifa });
    } catch (error) {
      return responderError(res, error, "PERFIL_PUT");
    }
  });

  router.post("/ingresos", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      const { value, error } = validar(esquemaIngreso, req.body);
      if (error) return responderError(res, error, "INGRESO");

      const operacion = identidadOperacion(req, scope);
      const resultado = await servicio.registrarIngreso(scope, value, operacion);

      return res.status(resultado.repetida ? 200 : 201).json({
        ok: true,
        naturaleza: "DISTRIBUCION_VIRTUAL",
        replayed: resultado.repetida,
        ingreso: resultado.ingreso,
        explicacion: resultado.explicacion
      });
    } catch (error) {
      return responderError(res, error, "INGRESO");
    }
  });

  // GRUK_V2000_COBROS_HTTP_12J
  // Operacion exclusivamente online.
  // Nunca confirma cobros desde una cola offline.

  router.post(
    "/ingresos/confirmar-cobro",
    async (req, res) => {
      res.set("Cache-Control", "no-store");

      if (
        process.env.GRUK_MOVILIDAD_COBROS_ENABLED
          !== "true"
      ) {
        return res.status(503).json({
          ok: false,
          codigo: "COBROS_NO_HABILITADOS",
          error:
            "La integracion de cobros no esta habilitada."
        });
      }

      const scope = alcance(req, res);
      if (!scope) return;

      if (
        scope.identityType !== "USUARIO" ||
        !["DUEÑO", "ADMIN_SEDE"].includes(scope.rol)
      ) {
        return res.status(403).json({
          ok: false,
          codigo: "ACCESO_NO_AUTORIZADO",
          error: "Acceso no autorizado."
        });
      }

      if (scope.moneda !== "COP") {
        return res.status(400).json({
          ok: false,
          codigo: "MONEDA_NO_COMPATIBLE",
          error: "Moneda no compatible."
        });
      }

      try {
        const resultado = await confirmarCobro(
          {
            empresaId: String(scope.empresaId),
            sedeId: String(scope.sedeId),
            usuarioId: String(scope.usuarioId),
            rol: scope.rol,
            identityType: scope.identityType
          },
          req.body
        );

        return res
          .status(resultado.repetida ? 200 : 201)
          .json({
            ok: true,
            naturaleza: "COBRO_CENTRAL_DECLARADO",
            replayed: resultado.repetida,
            cobro: resultado
          });

      } catch (error) {
        const estado =
          error?.statusCode || error?.estado;

        const mensajes = {
          400: "Revisa los datos del cobro.",
          403: "Acceso no autorizado.",
          404: "Ingreso no encontrado.",
          409: "El cobro requiere revision o conciliacion."
        };

        if (Object.hasOwn(mensajes, estado)) {
          return res.status(estado).json({
            ok: false,
            codigo:
              typeof error.code === "string" &&
              /^[A-Z_]{1,80}$/.test(error.code)
                ? error.code
                : "COBRO_NO_PROCESADO",
            error: mensajes[estado]
          });
        }

        console.error(
          "[MOVILIDAD_COBROS]",
          error?.name,
          error?.code
        );

        return res.status(500).json({
          ok: false,
          codigo: "ERROR_INTERNO_COBRO",
          error:
            "No fue posible confirmar el cobro."
        });
      }
    }
  );

  router.get("/ingresos", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      return res.json({
        ok: true,
        ingresos: await servicio.listarIngresos(scope, limite(req.query.limit))
      });
    } catch (error) {
      return responderError(res, error, "INGRESOS_GET");
    }
  });

  router.post("/gastos", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      const { value, error } = validar(esquemaGasto, req.body);
      if (error) return responderError(res, error, "GASTO");

      const operacion = identidadOperacion(req, scope);
      const resultado = await servicio.registrarGasto(scope, value, operacion);

      return res.status(resultado.repetida ? 200 : 201).json({
        ok: true,
        replayed: resultado.repetida,
        gasto: resultado.gasto
      });
    } catch (error) {

      // GRUK_V2000_HTTP_CONTABILIDAD_R2
      const erroresContablesGRUK = {
        IDENTIDAD_CONTABLE_REQUERIDA: [
          400,
          "La clave de idempotencia es obligatoria."
        ],
        IDENTIDAD_CONTABLE_INVALIDA: [
          400,
          "Identidad de operacion invalida."
        ],
        MONTO_CONTABLE_INVALIDO: [
          400,
          "Importe del gasto invalido."
        ],
        PRECISION_CONTABLE_INVALIDA: [
          400,
          "Precision monetaria invalida."
        ],
        FECHA_CONTABLE_INVALIDA: [
          400,
          "Fecha del gasto invalida."
        ],
        MONEDA_CONTABLE_NO_COMPATIBLE: [
          400,
          "Moneda no compatible."
        ],
        MOVILIDAD_EVENT_CONFLICT: [
          409,
          "La operacion existe con datos diferentes."
        ],
        CONCILIACION_CONTABLE_REQUERIDA: [
          409,
          "La operacion requiere conciliacion."
        ],
        CONCILIACION_CONTABLE_INCONSISTENTE: [
          409,
          "La operacion requiere revision contable."
        ]
      };

      if (
        Object.hasOwn(
          erroresContablesGRUK,
          error?.code
        )
      ) {
        const [estado, mensaje] =
          erroresContablesGRUK[error.code];

        return res.status(estado).json({
          ok: false,
          code: error.code,
          error: mensaje
        });
      }


      return responderError(res, error, "GASTO");
    }
  });

  router.get("/gastos", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      return res.json({
        ok: true,
        gastos: await servicio.listarGastos(scope, limite(req.query.limit))
      });
    } catch (error) {
      return responderError(res, error, "GASTOS_GET");
    }
  });

  router.get("/cuenta", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      return res.json({ ok: true, cuenta: await servicio.obtenerCuenta(scope) });
    } catch (error) {
      return responderError(res, error, "CUENTA");
    }
  });

  router.get("/proyeccion", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;

    try {
      res.set("Cache-Control", "no-store");

      const proyeccion =
        await servicio.obtenerProyeccion(scope);

      return res.json({
        ok: true,
        proyeccion
      });
    } catch (error) {
      return responderError(
        res, error, "PROYECCION"
      );
    }
  });

  router.get("/tarifa", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      return res.json({ ok: true, tarifa: await servicio.obtenerTarifa(scope) });
    } catch (error) {
      return responderError(res, error, "TARIFA");
    }
  });

  router.post("/cotizar", async (req, res) => {
    const scope = alcance(req, res);
    if (!scope) return;
    try {
      const { value, error } = validar(esquemaCotizar, req.body);
      if (error) return responderError(res, error, "COTIZAR");

      const origenEnVivo = value.origen ? null : ubicaciones.obtener(scope);
      const cotizacion = await servicio.cotizar(scope, value, { origenEnVivo });
      return res.json({ ok: true, ...cotizacion });
    } catch (error) {
      return responderError(res, error, "COTIZAR");
    }
  });

  return router;
}

module.exports = {
  crearFinanzasRouter,
  reglasDePropiedad,
  esquemaPerfil,
  esquemaIngreso,
  esquemaGasto,
  esquemaCotizar
};
