"use strict";

const express = require("express");
const mongoose = require("mongoose");
const Joi = require("joi");

const Empresa = require("../models/Empresa");
const Sede = require("../models/sede");
const Usuario = require("../models/usuario");

const authMiddleware = require(
  "../core/auth/auth.middleware"
);

const objectIdValido = value =>
  typeof value === "string" &&
  /^[a-f0-9]{24}$/i.test(value);

const MAX_VEHICULOS_SEDE = 500;

const enteroSeguro = Joi.number()
  .integer()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);

const schema = Joi.object({

  tipo: Joi.string()
    .valid("motocicleta", "automovil")
    .required(),

  marca: Joi.string()
    .trim().min(1).max(80).required(),

  modelo: Joi.string()
    .trim().min(1).max(100).required(),

  placa: Joi.string()
    .trim().uppercase()
    .pattern(/^[A-Z0-9]{5,8}$/)
    .required(),

  anio: Joi.number()
    .integer()
    .min(1900)
    .max(new Date().getUTCFullYear() + 1)
    .required(),

  combustible: Joi.string().valid(
    "gasolina",
    "diesel",
    "electrico",
    "hibrido",
    "gas",
    "otro"
  ).required(),

  cilindrajeCC: Joi.number()
    .integer().min(1).max(20000)
    .allow(null).default(null),

  propiedad: Joi.string().valid(
    "propio",
    "financiado",
    "arrendado",
    "tercero"
  ).required(),

  kilometrajeInicial: enteroSeguro.required(),

  kilometrajeActual: enteroSeguro
    .min(Joi.ref("kilometrajeInicial"))
    .required(),

  valorComercialMinor: enteroSeguro
    .allow(null).default(null),

  valorAdquisicionMinor: enteroSeguro
    .allow(null).default(null),

  fechaAdquisicion: Joi.date()
    .iso().max("now")
    .allow(null).default(null)

}).unknown(false).required();

function validarVehiculo(body) {
  return schema.validate(body, {
    abortEarly: false,
    stripUnknown: false,
    convert: true
  });
}

function crearRouter({
  EmpresaModel = Empresa,
  SedeModel = Sede,
  UsuarioModel = Usuario,
  autenticar = authMiddleware,
  finanzasRouter = null
} = {}) {

  const router = express.Router();

  router.use(autenticar);

  router.use(async (req, res, next) => {

    res.set("Cache-Control", "no-store");

    try {

      const auth = req.auth;

      if (
        !auth ||
        auth.identityType !== "USUARIO" ||
        !["DUEÑO", "ADMIN_SEDE"].includes(auth.rol) ||
        !objectIdValido(auth.usuarioId) ||
        !objectIdValido(auth.empresaId) ||
        !objectIdValido(auth.sedeId)
      ) {
        return res.status(403).json({
          ok: false,
          error: "Acceso empresarial no autorizado"
        });
      }

      const identity = await UsuarioModel.findOne({
        _id: auth.usuarioId,
        empresaId: auth.empresaId,
        sedeId: auth.sedeId,
        estado: "activo",
        rol: auth.rol === "DUEÑO"
          ? "admin_general"
          : "admin_sede"
      }).select("_id").lean();

      if (!identity) {
        return res.status(403).json({
          ok: false,
          error: "Identidad empresarial no autorizada"
        });
      }

      const empresa = await EmpresaModel.findOne({
        _id: auth.empresaId,
        estado: "activa",
        tipoNegocio: "servicios",
        actividadEconomica: "mensajeria_movilidad"
      }).select("_id configuracion.moneda").lean();

      if (!empresa) {
        return res.status(403).json({
          ok: false,
          error: "Actividad de movilidad no autorizada"
        });
      }

      const sede = await SedeModel.findOne({
        _id: auth.sedeId,
        empresaId: auth.empresaId
      }).select("_id").lean();

      if (!sede) {
        return res.status(403).json({
          ok: false,
          error: "Sede no autorizada"
        });
      }

      const moneda = empresa.configuracion?.moneda;

      if (
        typeof moneda !== "string" ||
        !/^[A-Z]{3}$/.test(moneda)
      ) {
        return res.status(409).json({
          ok: false,
          error: "Moneda empresarial no configurada"
        });
      }

      // GRUK_V2000_AUTORIZACION_COBROS_12JR1
      // El rol procede del contexto autenticado.
      // Nunca se obtiene del cuerpo de la solicitud.
      req.movilidadScope = Object.freeze({
        empresaId: auth.empresaId,
        sedeId: auth.sedeId,
        usuarioId: auth.usuarioId,
        rol: auth.rol,
        identityType: auth.identityType,
        moneda
      });

      return next();

    } catch (error) {

      console.error(
        "[MOVILIDAD_AUTH]",
        error.name
      );

      return res.status(500).json({
        ok: false,
        error: "No fue posible verificar el acceso"
      });
    }
  });


  router.post("/presupuesto/calcular", async (req, res) => {
    const {
      calcularPresupuesto
    } = require("../core/movilidad/presupuesto.service");

    try {
      const scope = req.movilidadScope;

      if (!scope || !scope.empresaId || !scope.sedeId) {
        return res.status(403).json({
          ok: false,
          error: "Acceso no autorizado"
        });
      }

      const body = req.body;

      if (!body || typeof body !== "object" ||
          Array.isArray(body)) {
        return res.status(400).json({
          ok: false,
          error: "Datos invalidos"
        });
      }

      const permitidos = new Set([
        "saldoRealMinor",
        "propiedad",
        "arriendoMensualMinor",
        "cuotaVehiculoMensualMinor",
        "liquidacionTerceroMensualMinor",
        "costoRecargaMinor",
        "kilometrosAutonomia",
        "kilometrosMensuales",
        "gastosVehiculo"
      ]);

      if (Object.keys(body).some(
        key => !permitidos.has(key)
      )) {
        return res.status(400).json({
          ok: false,
          error: "Campos no permitidos"
        });
      }

      if (!Array.isArray(body.gastosVehiculo) ||
          body.gastosVehiculo.length > 100 ||
          body.gastosVehiculo.some(g =>
            !g || typeof g !== "object" ||
            typeof g.id !== "string" ||
            typeof g.nombre !== "string" ||
            g.id.length > 100 ||
            g.nombre.length > 100
          )) {
        return res.status(400).json({
          ok: false,
          error: "Gastos invalidos"
        });
      }

      const presupuesto = calcularPresupuesto(body);

      return res.json({
        ok: true,
        naturaleza: "SIMULACION_NO_CONTABLE",
        presupuesto
      });

    } catch (error) {
      return res.status(400).json({
        ok: false,
        error: "Revisa los valores de ingresos, kilometraje y obligaciones."
      });
    }
  });

  router.get("/vehiculos", async (req, res) => {

    try {

      const scope = req.movilidadScope;

      const sede = await SedeModel.findOne({
        _id: scope.sedeId,
        empresaId: scope.empresaId
      }).select("movilidad.vehiculos").lean();

      if (!sede) {
        return res.status(404).json({
          ok: false,
          error: "Sede no disponible"
        });
      }

      return res.json({
        ok: true,
        vehiculos: sede.movilidad?.vehiculos || []
      });

    } catch (error) {

      console.error(
        "[MOVILIDAD_LISTADO]",
        error.name
      );

      return res.status(500).json({
        ok: false,
        error: "No fue posible consultar vehículos"
      });
    }
  });

  router.post("/vehiculos", async (req, res) => {

    const {
      buildOperationIdentity,
      classifyReplay
    } = require("../core/offline/offlineMovilidadIdentity.contract");

    try {

      const scope = req.movilidadScope;

      const { value, error } =
        validarVehiculo(req.body);

      if (error) {
        return res.status(400).json({
          ok: false,
          error: "Datos vehiculares inválidos",
          campos: error.details.map(
            detail => detail.path.join(".")
          )
        });
      }

      const eventId = req.get("Idempotency-Key");

      let operation = null;

      if (eventId !== undefined) {
        try {
          operation = buildOperationIdentity({
            context: {
              empresaId: scope.empresaId,
              sedeId: scope.sedeId,
              actorId: scope.usuarioId
            },
            eventId,
            payload: req.body
          });
        } catch {
          return res.status(400).json({
            ok: false,
            error: "Identidad de operación inválida"
          });
        }
      }

      async function findReplay() {

        if (!operation) return null;

        const stored = await SedeModel.findOne({
          _id: scope.sedeId,
          empresaId: scope.empresaId,
          "movilidad.vehiculos.operationKey":
            operation.operationKey
        }).select("movilidad.vehiculos").lean();

        return stored?.movilidad?.vehiculos?.find(
          item =>
            item.operationKey === operation.operationKey &&
            String(item.creadoPor) === scope.usuarioId
        ) || null;
      }

      function replyReplay(previous) {

        if (!previous) return false;

        try {
          classifyReplay(previous, operation);
        } catch {
          res.status(409).json({
            ok: false,
            error: "MOVILIDAD_EVENT_CONFLICT"
          });
          return true;
        }

        res.status(200).json({
          ok: true,
          replayed: true,
          vehiculo: previous
        });

        return true;
      }

      if (operation && replyReplay(await findReplay())) {
        return;
      }

      const candidate = new SedeModel({
        empresaId: scope.empresaId,
        nombreSede: "Validación temporal",
        codigoSede: "validacion-temporal",
        movilidad: {
          vehiculos: [{
            ...value,
            ...(operation ? {
              operationKey: operation.operationKey,
              payloadHash: operation.payloadHash
            } : {}),
            moneda: scope.moneda,
            creadoPor: scope.usuarioId
          }]
        }
      });

      await candidate.validate();

      const vehiculo =
        candidate.movilidad.vehiculos[0].toObject();

      const ahora = new Date();

      vehiculo.createdAt = ahora;
      vehiculo.updatedAt = ahora;

      // Escritura atómica, limitada a la sede autenticada.
      // No acepta identificadores empresariales del cliente.

      const result = await SedeModel.updateOne({

        _id: scope.sedeId,
        empresaId: scope.empresaId,

        ...(operation ? {
          "movilidad.vehiculos.operationKey": {
            $ne: operation.operationKey
          }
        } : {}),

        "movilidad.vehiculos.placa": {
          $ne: vehiculo.placa
        },

        $expr: {
          $lt: [
            {
              $size: {
                $ifNull: [
                  "$movilidad.vehiculos",
                  []
                ]
              }
            },
            MAX_VEHICULOS_SEDE
          ]
        }

      }, {

        $push: {
          "movilidad.vehiculos": vehiculo
        }

      }, {

        runValidators: true

      });

      if (result.modifiedCount !== 1) {

        if (operation && replyReplay(await findReplay())) {
          return;
        }

        return res.status(409).json({
          ok: false,
          error:
            "Placa registrada, límite alcanzado o sede no disponible"
        });
      }

      return res.status(201).json({
        ok: true,
        vehiculo
      });

    } catch (error) {

      if (
        error.name === "ValidationError" ||
        error.name === "StrictModeError" ||
        error.name === "CastError"
      ) {
        return res.status(400).json({
          ok: false,
          error: "Datos vehiculares inválidos"
        });
      }

      console.error(
        "[MOVILIDAD_REGISTRO]",
        error.name
      );

      return res.status(500).json({
        ok: false,
        error: "No fue posible registrar el vehículo"
      });
    }
  });

  // Finanzas del conductor: se monta aquí para heredar el control de acceso
  // de arriba (autenticación, rol, actividad, sede y moneda).
  router.use(
    "/finanzas",
    finanzasRouter ||
      require("../core/movilidad/finanzas.routes").crearFinanzasRouter()
  );

  return router;
}

module.exports = crearRouter();

module.exports.crearRouter = crearRouter;
module.exports.validarVehiculo = validarVehiculo;
