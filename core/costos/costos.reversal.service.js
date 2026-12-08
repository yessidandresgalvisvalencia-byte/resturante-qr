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
  reconcileDistribution
} = require("./costos.reconciliation");

const { fail } = require("./costos.errors");

const ACTION = "DISTRIBUCION_REVERSADA";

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

function validateReversal(input) {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    fail("COSTOS_REVERSO_INVALIDO");
  }

  const proto = Object.getPrototypeOf(input);

  if (
    proto !== Object.prototype &&
    proto !== null
  ) {
    fail("COSTOS_REVERSO_INVALIDO");
  }

  const fields = [
    "operationId",
    "distribucionId",
    "revisionEsperada",
    "motivo"
  ];

  const keys = Reflect.ownKeys(input);

  if (
    keys.length !== fields.length ||
    keys.some(key => !fields.includes(key))
  ) {
    fail("COSTOS_CAMPOS_REVERSO_INVALIDOS");
  }

  for (const key of fields) {

    const descriptor =
      Object.getOwnPropertyDescriptor(input, key);

    if (!descriptor || !("value" in descriptor)) {
      fail("COSTOS_CAMPO_REVERSO_INVALIDO");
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

    distribucionId:
      canonicalId(input.distribucionId),

    revisionEsperada:
      input.revisionEsperada,

    motivo
  });
}

function reversalProjection(document) {

  return {
    version: 1,

    id: String(document._id),
    empresaId: String(document.empresaId),
    sedeId: String(document.sedeId),
    gastoId: String(document.gastoId),

    concepto: document.concepto,
    tipo: document.tipo,
    metodo: document.metodo,
    periodo: document.periodo,
    moneda: document.moneda,
    naturaleza: document.naturaleza,

    montoOrigenCentavos:
      document.montoOrigenCentavos,

    origenActualizadoAt:
      document.origenActualizadoAt.toISOString(),

    montoDistribuidoCentavos:
      document.montoDistribuidoCentavos,

    lineas: document.lineas.map(line => ({

      centroId: String(line.centroId),
      codigo: line.codigo,
      nombreCentro: line.nombreCentro,
      montoCentavos: line.montoCentavos,
      observacion: line.observacion ?? ""

    })),

    estado: document.estado,
    revision: document.revision,

    reversadoAt:
      document.reversadoAt.toISOString(),

    reversadoPor:
      String(document.reversadoPor),

    reversadoPorTipo:
      document.reversadoPorTipo,

    motivoReversion:
      document.motivoReversion
  };
}

async function reverseDistribution(auth, input) {

  const payload = validateReversal(input);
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

      const replay = await Operacion.findOne({

        empresaId: scope.empresaId,
        operationId: payload.operationId

      }).session(session).lean();

      const repeated = verifyReplay(
        replay,
        expected
      );

      if (repeated) {
        response = repeated;
        return;
      }

      const document = await Distribucion.findOne({

        _id: payload.distribucionId,
        empresaId: scope.empresaId,
        sedeId: scope.sedeId

      }).session(session);

      if (!document) {

        fail(
          "COSTOS_DISTRIBUCION_NO_ENCONTRADA",
          404
        );
      }

      if (
        document.revision !==
        payload.revisionEsperada
      ) {

        fail(
          "COSTOS_REVISION_DESACTUALIZADA",
          409
        );
      }

      if (document.estado === "REVERSADA") {

        fail(
          "COSTOS_DISTRIBUCION_YA_REVERSADA",
          409
        );
      }

      if (
        !["BORRADOR", "PARCIAL", "COMPLETA"]
          .includes(document.estado)
      ) {

        fail(
          "COSTOS_ESTADO_NO_REVERSABLE",
          409
        );
      }

      const original = reconcileDistribution(
        document.toObject(),
        null
      );

      if (
        original.estadoConciliacion ===
        "INCONSISTENTE"
      ) {

        fail(
          "COSTOS_HISTORIAL_INCONSISTENTE",
          409
        );
      }

      const prior = await Operacion.findOne({

        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        resourceId: document._id,

        revisionPosterior:
          document.revision

      }).session(session).lean();

      if (
        !prior ||
        prior.resultado !== "CONFIRMADO" ||
        typeof prior.hashPosterior !== "string" ||
        !/^[a-f0-9]{64}$/.test(prior.hashPosterior)
      ) {

        fail(
          "COSTOS_EVIDENCIA_PREVIA_NO_ACREDITADA",
          409
        );
      }

      const previousRevision =
        document.revision;

      document.estado = "REVERSADA";

      document.reversadoAt = new Date();

      document.reversadoPor =
        scope.actorId;

      document.reversadoPorTipo =
        scope.actorTipo;

      document.motivoReversion =
        payload.motivo;

      document.actualizadoPor =
        scope.actorId;

      document.actualizadoPorTipo =
        scope.actorTipo;

      await document.save({ session });

      if (
        document.revision !==
        previousRevision + 1
      ) {

        fail(
          "COSTOS_REVISION_NO_INCREMENTADA",
          500
        );
      }

      const verified = reconcileDistribution(
        document.toObject(),
        null
      );

      if (
        verified.estadoConciliacion !== "REVERSADO" ||
        verified.montoDistribuidoVigente !== "0.00"
      ) {

        fail(
          "COSTOS_REVERSO_NO_ACREDITADO",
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

        resourceId: document._id,

        revisionAnterior: previousRevision,
        revisionPosterior: document.revision,

        hashAnterior: prior.hashPosterior,

        hashPosterior: sha256(
          reversalProjection(document)
        ),

        resultado: "CONFIRMADO"

      }], { session });

      response = Object.freeze({

        ok: true,
        confirmado: true,
        repetido: false,

        operationId: payload.operationId,
        resourceId: String(document._id),

        revision: document.revision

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
  validateReversal,
  reverseDistribution,
  reversalProjection
});
