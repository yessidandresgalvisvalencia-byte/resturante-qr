"use strict";

const mongoose = require("mongoose");

const Centro = require("./models/CentroCosto");
const Distribucion = require("./models/DistribucionCosto");
const Operacion = require("./models/OperacionCosto");

const Empresa = require("../../models/Empresa");
const Sede = require("../../models/sede");
const Usuario = require("../../models/usuario");
const Admin = require("../../models/admin");
const Restaurante = require("../../models/restaurante");

const {
  validateOperationId
} = require("./costos.contract");

const {
  validateScope,
  verifyScopeInDatabase,
  canonicalId
} = require("./costos.security");

const {
  sha256,
  requestFingerprint,
  verifyReplay
} = require("./costos.idempotency");

const {
  assertRequiredIndexes
} = require("./costos.indexes");

const {
  guardActiveCenter
} = require("./costos.center.guard");

const {
  centerUpdateProjection
} = require("./costos.center.service");

const { fail } = require("./costos.errors");

const ACTION = "CENTRO_ARCHIVADO";

const dependencies = Object.freeze({
  Centro,
  Distribucion,
  Operacion,
  Empresa,
  Sede,
  Usuario,
  Admin,
  Restaurante
});

function validateArchive(input) {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    fail("COSTOS_ARCHIVO_INVALIDO");
  }

  const proto = Object.getPrototypeOf(input);

  if (
    proto !== Object.prototype &&
    proto !== null
  ) {
    fail("COSTOS_ARCHIVO_INVALIDO");
  }

  const fields = [
    "operationId",
    "centroId",
    "revisionEsperada",
    "motivo"
  ];

  const keys = Reflect.ownKeys(input);

  if (
    keys.length !== fields.length ||
    keys.some(key => !fields.includes(key))
  ) {
    fail("COSTOS_CAMPOS_ARCHIVO_INVALIDOS");
  }

  for (const key of fields) {

    const descriptor =
      Object.getOwnPropertyDescriptor(input, key);

    if (
      !descriptor ||
      !("value" in descriptor)
    ) {
      fail("COSTOS_CAMPO_ARCHIVO_INVALIDO");
    }
  }

  if (
    !Number.isSafeInteger(input.revisionEsperada) ||
    input.revisionEsperada < 0 ||
    input.revisionEsperada >= Number.MAX_SAFE_INTEGER
  ) {
    fail("COSTOS_REVISION_INVALIDA");
  }

  if (typeof input.motivo !== "string") {
    fail("COSTOS_MOTIVO_INVALIDO");
  }

  const motivo = input.motivo.trim();

  if (
    motivo.length < 5 ||
    motivo.length > 1000 ||
    /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u
      .test(motivo)
  ) {
    fail("COSTOS_MOTIVO_INVALIDO");
  }

  return Object.freeze({

    operationId:
      validateOperationId(input.operationId),

    centroId:
      canonicalId(input.centroId),

    revisionEsperada:
      input.revisionEsperada,

    motivo
  });
}

async function archiveCenter(auth, input) {

  const payload = validateArchive(input);
  const scope = validateScope(auth);

  if (mongoose.connection.readyState !== 1) {
    fail("COSTOS_PERSISTENCIA_NO_DISPONIBLE", 503);
  }

  await assertRequiredIndexes(dependencies);

  const requestHash = requestFingerprint(
    scope,
    ACTION,
    payload
  );

  const session = await mongoose.startSession();

  try {

    let response;

    await session.withTransaction(async () => {

      response = undefined;

      await verifyScopeInDatabase(
        scope,
        dependencies,
        session
      );

      const existing = await Operacion.findOne({

        empresaId: scope.empresaId,
        operationId: payload.operationId

      }).session(session).lean();

      const repeated = verifyReplay(
        existing,
        {
          ...scope,
          action: ACTION,
          requestHash
        }
      );

      if (repeated) {
        response = repeated;
        return;
      }

      const center = await Centro.findOne({

        _id: payload.centroId,
        empresaId: scope.empresaId,
        sedeId: scope.sedeId

      }).session(session);

      if (!center) {
        fail("COSTOS_CENTRO_NO_ENCONTRADO", 404);
      }

      if (
        center.revision !==
        payload.revisionEsperada
      ) {
        fail("COSTOS_REVISION_DESACTUALIZADA", 409);
      }

      if (center.estado !== "ACTIVO") {
        fail("COSTOS_CENTRO_NO_ACTIVO", 409);
      }

      /*
       * Comparte el mismo documento de bloqueo
       * con la creacion de distribuciones.
       */

      await guardActiveCenter(
        scope,
        center,
        session
      );

      const activeDistribution =
        await Distribucion.exists({

          empresaId: scope.empresaId,
          sedeId: scope.sedeId,

          estado: {
            $in: ["BORRADOR", "PARCIAL", "COMPLETA"]
          },

          "lineas.centroId": center._id

        }).session(session);

      if (activeDistribution) {
        fail(
          "COSTOS_CENTRO_CON_DISTRIBUCIONES_ACTIVAS",
          409
        );
      }

      const prior = await Operacion.findOne({

        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        resourceId: center._id,
        revisionPosterior: center.revision

      }).session(session).lean();

      if (
        !prior ||
        prior.resultado !== "CONFIRMADO" ||
        ![
          "CENTRO_CREADO",
          "CENTRO_ACTUALIZADO"
        ].includes(prior.action) ||
        !/^[a-f0-9]{64}$/.test(
          prior.hashPosterior ?? ""
        )
      ) {
        fail(
          "COSTOS_EVIDENCIA_PREVIA_NO_ACREDITADA",
          409
        );
      }

      const revisionAnterior = center.revision;

      center.estado = "ARCHIVADO";

      center.archivadoAt = new Date();

      center.archivadoPor = scope.actorId;

      center.archivadoPorTipo = scope.actorTipo;

      center.actualizadoPor = scope.actorId;

      center.actualizadoPorTipo = scope.actorTipo;

      center.motivoArchivado = payload.motivo;

      await center.save({ session });

      if (
        center.revision !== revisionAnterior + 1 ||
        center.estado !== "ARCHIVADO"
      ) {
        fail("COSTOS_ARCHIVO_NO_ACREDITADO", 500);
      }

      await Operacion.create([{

        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        actorId: scope.actorId,
        actorTipo: scope.actorTipo,

        operationId: payload.operationId,

        action: ACTION,
        requestHash,

        resourceId: center._id,

        revisionAnterior,
        revisionPosterior: center.revision,

        hashAnterior: prior.hashPosterior,

        hashPosterior: sha256({

          ...centerUpdateProjection(center),

          archivadoAt:
            center.archivadoAt.toISOString(),

          archivadoPor:
            String(center.archivadoPor),

          archivadoPorTipo:
            center.archivadoPorTipo,

          motivo: payload.motivo

        }),

        resultado: "CONFIRMADO"

      }], { session });

      response = Object.freeze({

        ok: true,
        confirmado: true,
        repetido: false,

        operationId: payload.operationId,
        resourceId: String(center._id),

        revision: center.revision

      });

    }, {

      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary",
      maxCommitTimeMS: 10000

    });

    if (!response) {
      fail("COSTOS_RESULTADO_NO_CONFIRMADO", 503);
    }

    return response;

  } catch (error) {

    if (
      error?.code === 11000 ||
      error?.name === "VersionError"
    ) {
      fail(
        "COSTOS_CONFLICTO_REINTENTAR_MISMO_UUID",
        409
      );
    }

    if (
      error?.hasErrorLabel?.(
        "UnknownTransactionCommitResult"
      )
    ) {
      fail("COSTOS_COMMIT_NO_CONFIRMADO", 503);
    }

    throw error;

  } finally {

    await session.endSession();
  }
}

module.exports = Object.freeze({
  validateArchive,
  archiveCenter
});
