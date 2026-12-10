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
  validateCenter,
  validateOperationId
} = require("./costos.contract");

const {
  canonicalId,
  validateScope,
  verifyScopeInDatabase
} = require("./costos.security");

const {
  sha256,
  requestFingerprint,
  verifyReplay
} = require("./costos.idempotency");

const {
  assertRequiredIndexes
} = require("./costos.indexes");

const { fail } = require("./costos.errors");

const ACTION = "CENTRO_ACTUALIZADO";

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

function validateCenterUpdate(input) {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    fail("COSTOS_CENTRO_ACTUALIZACION_INVALIDA");
  }

  const proto = Object.getPrototypeOf(input);

  if (
    proto !== Object.prototype &&
    proto !== null
  ) {
    fail("COSTOS_CENTRO_ACTUALIZACION_INVALIDA");
  }

  const fields = [
    "operationId",
    "centroId",
    "revisionEsperada",
    "nombre"
  ];

  const keys = Reflect.ownKeys(input);

  if (
    keys.length !== fields.length ||
    keys.some(key => !fields.includes(key))
  ) {
    fail("COSTOS_CAMPOS_ACTUALIZACION_INVALIDOS");
  }

  for (const key of fields) {

    const descriptor =
      Object.getOwnPropertyDescriptor(input, key);

    if (
      !descriptor ||
      !("value" in descriptor)
    ) {
      fail("COSTOS_CAMPO_ACTUALIZACION_INVALIDO");
    }
  }

  if (
    !Number.isSafeInteger(input.revisionEsperada) ||
    input.revisionEsperada < 0 ||
    input.revisionEsperada >= Number.MAX_SAFE_INTEGER
  ) {
    fail("COSTOS_REVISION_INVALIDA");
  }

  const validated = validateCenter({
    codigo: "VALIDACION",
    nombre: input.nombre
  });

  return Object.freeze({

    operationId:
      validateOperationId(input.operationId),

    centroId:
      canonicalId(input.centroId),

    revisionEsperada:
      input.revisionEsperada,

    nombre:
      validated.nombre
  });
}

function centerUpdateProjection(doc) {

  return {
    version: 1,

    id: String(doc._id),
    empresaId: String(doc.empresaId),
    sedeId: String(doc.sedeId),

    codigo: doc.codigo,
    nombre: doc.nombre,
    estado: doc.estado,
    revision: doc.revision,

    creadoPor:
      String(doc.creadoPor),

    creadoPorTipo:
      doc.creadoPorTipo,

    actualizadoPor:
      String(doc.actualizadoPor),

    actualizadoPorTipo:
      doc.actualizadoPorTipo
  };
}

async function updateCenter(auth, input) {

  const payload = validateCenterUpdate(input);
  const scope = validateScope(auth);

  if (mongoose.connection.readyState !== 1) {

    fail(
      "COSTOS_PERSISTENCIA_NO_DISPONIBLE",
      503
    );
  }

  await assertRequiredIndexes(dependencies);

  const requestHash = requestFingerprint(
    scope,
    ACTION,
    payload
  );

  const expected = {
    ...scope,
    action: ACTION,
    requestHash
  };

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

      const previousOperation =
        await Operacion.findOne({

          empresaId: scope.empresaId,
          operationId: payload.operationId

        }).session(session).lean();

      const replay = verifyReplay(
        previousOperation,
        expected
      );

      if (replay) {

        response = replay;
        return;
      }

      const center = await Centro.findOne({

        _id: payload.centroId,
        empresaId: scope.empresaId,
        sedeId: scope.sedeId

      }).session(session);

      if (!center) {

        fail(
          "COSTOS_CENTRO_NO_ENCONTRADO",
          404
        );
      }

      if (
        center.revision !==
        payload.revisionEsperada
      ) {

        fail(
          "COSTOS_REVISION_DESACTUALIZADA",
          409
        );
      }

      if (center.estado !== "ACTIVO") {

        fail(
          "COSTOS_CENTRO_NO_ACTIVO",
          409
        );
      }

      if (center.nombre === payload.nombre) {

        fail(
          "COSTOS_CENTRO_SIN_CAMBIOS",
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
        typeof prior.hashPosterior !== "string" ||
        !/^[a-f0-9]{64}$/.test(prior.hashPosterior)
      ) {

        fail(
          "COSTOS_EVIDENCIA_PREVIA_NO_ACREDITADA",
          409
        );
      }

      const previousRevision = center.revision;
      const previousCode = center.codigo;

      center.nombre = payload.nombre;

      center.actualizadoPor =
        scope.actorId;

      center.actualizadoPorTipo =
        scope.actorTipo;

      await center.save({ session });

      if (
        center.revision !== previousRevision + 1 ||
        center.codigo !== previousCode
      ) {

        fail(
          "COSTOS_ACTUALIZACION_NO_ACREDITADA",
          500
        );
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

        revisionAnterior: previousRevision,
        revisionPosterior: center.revision,

        hashAnterior: prior.hashPosterior,

        hashPosterior: sha256(
          centerUpdateProjection(center)
        ),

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

      fail(
        "COSTOS_RESULTADO_NO_CONFIRMADO",
        503
      );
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

      fail(
        "COSTOS_COMMIT_NO_CONFIRMADO",
        503
      );
    }

    throw error;

  } finally {

    await session.endSession();
  }
}

module.exports = Object.freeze({

  validateCenterUpdate,
  updateCenter,
  centerUpdateProjection

});
