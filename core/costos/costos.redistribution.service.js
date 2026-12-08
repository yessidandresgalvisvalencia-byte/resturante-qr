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
const Gasto = require("../../models/Gasto");

const {
  validateOperationId,
  normalizeCenterCode
} = require("./costos.contract");

const {
  canonicalId,
  validateScope,
  verifyScopeInDatabase
} = require("./costos.security");

const {
  parseMoneyToCents
} = require("../finance/enterpriseMoney");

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

const {
  guardActiveCenter
} = require("./costos.center.guard");

const { fail } = require("./costos.errors");

const ACTION = "DISTRIBUCION_ACTUALIZADA";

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

function exactFields(input, fields) {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    fail("COSTOS_SOLICITUD_INVALIDA");
  }

  const proto = Object.getPrototypeOf(input);

  if (
    proto !== Object.prototype &&
    proto !== null
  ) {
    fail("COSTOS_SOLICITUD_INVALIDA");
  }

  const keys = Reflect.ownKeys(input);

  if (
    keys.length !== fields.length ||
    keys.some(key => !fields.includes(key))
  ) {
    fail("COSTOS_CAMPOS_INVALIDOS");
  }

  for (const key of fields) {

    const descriptor =
      Object.getOwnPropertyDescriptor(input, key);

    if (!descriptor || !("value" in descriptor)) {
      fail("COSTOS_CAMPO_INVALIDO");
    }
  }
}

function cleanText(value, maximum, minimum = 0) {

  if (typeof value !== "string") {
    fail("COSTOS_TEXTO_INVALIDO");
  }

  const text = value.trim();

  if (
    text.length < minimum ||
    text.length > maximum ||
    /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u
      .test(text)
  ) {
    fail("COSTOS_TEXTO_INVALIDO");
  }

  return text;
}

function validateRedistribution(input) {

  exactFields(input, [
    "operationId",
    "distribucionId",
    "revisionEsperada",
    "motivo",
    "lineas"
  ]);

  if (
    !Number.isSafeInteger(input.revisionEsperada) ||
    input.revisionEsperada < 0 ||
    input.revisionEsperada >= Number.MAX_SAFE_INTEGER
  ) {
    fail("COSTOS_REVISION_INVALIDA");
  }

  if (
    !Array.isArray(input.lineas) ||
    input.lineas.length < 1 ||
    input.lineas.length > 100
  ) {
    fail("COSTOS_LINEAS_INVALIDAS");
  }

  const codes = new Set();
  const lines = [];
  let total = 0n;

  for (let i = 0; i < input.lineas.length; i++) {

    const entry =
      Object.getOwnPropertyDescriptor(
        input.lineas,
        String(i)
      );

    if (!entry || !("value" in entry)) {
      fail("COSTOS_LINEA_INVALIDA");
    }

    const line = entry.value;

    exactFields(line, [
      "codigo",
      "valor",
      "observacion"
    ]);

    const codigo =
      normalizeCenterCode(line.codigo);

    if (codes.has(codigo)) {
      fail("COSTOS_CENTROS_DUPLICADOS");
    }

    codes.add(codigo);

    if (typeof line.valor !== "string") {
      fail("COSTOS_VALOR_INVALIDO");
    }

    let amount;

    try {
      amount = parseMoneyToCents(line.valor);
    } catch {
      fail("COSTOS_VALOR_INVALIDO");
    }

    if (amount <= 0n) {
      fail("COSTOS_VALOR_INVALIDO");
    }

    total += amount;

    if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
      fail("COSTOS_TOTAL_FUERA_DE_RANGO");
    }

    lines.push(Object.freeze({

      codigo,

      montoCentavos: amount.toString(),

      observacion:
        cleanText(line.observacion, 1000)

    }));
  }

  lines.sort((a, b) =>
    a.codigo < b.codigo ? -1 :
    a.codigo > b.codigo ? 1 : 0
  );

  return Object.freeze({

    operationId:
      validateOperationId(input.operationId),

    distribucionId:
      canonicalId(input.distribucionId),

    revisionEsperada:
      input.revisionEsperada,

    motivo:
      cleanText(input.motivo, 1000, 5),

    montoDistribuidoCentavos:
      total.toString(),

    lineas: Object.freeze(lines)

  });
}

function snapshot(doc) {

  return {
    version: 1,

    id: String(doc._id),
    empresaId: String(doc.empresaId),
    sedeId: String(doc.sedeId),
    gastoId: String(doc.gastoId),

    concepto: doc.concepto,
    tipo: doc.tipo,
    metodo: doc.metodo,
    periodo: doc.periodo,

    moneda: doc.moneda,
    naturaleza: doc.naturaleza,

    estado: doc.estado,
    revision: doc.revision,

    montoOrigenCentavos:
      doc.montoOrigenCentavos,

    origenActualizadoAt:
      doc.origenActualizadoAt.toISOString(),

    montoDistribuidoCentavos:
      doc.montoDistribuidoCentavos,

    lineas: doc.lineas.map(line => ({

      centroId: String(line.centroId),
      codigo: line.codigo,
      nombreCentro: line.nombreCentro,
      montoCentavos: line.montoCentavos,
      observacion: line.observacion ?? ""

    }))
  };
}

async function redistribute(auth, input) {

  const payload = validateRedistribution(input);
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

      const replay = verifyReplay(existing, {

        ...scope,
        action: ACTION,
        requestHash

      });

      if (replay) {
        response = replay;
        return;
      }

      const doc = await Distribucion.findOne({

        _id: payload.distribucionId,
        empresaId: scope.empresaId,
        sedeId: scope.sedeId

      }).session(session);

      if (!doc) {
        fail("COSTOS_DISTRIBUCION_NO_ENCONTRADA", 404);
      }

      if (
        doc.revision !== payload.revisionEsperada
      ) {
        fail("COSTOS_REVISION_DESACTUALIZADA", 409);
      }

      if (
        !["PARCIAL", "COMPLETA"].includes(doc.estado)
      ) {
        fail("COSTOS_ESTADO_NO_REDISTRIBUIBLE", 409);
      }

      const expense = await Gasto.findOne({

        _id: doc.gastoId,
        empresaId: scope.empresaId,
        sedeId: scope.sedeId

      }).select("+_grukCostosVersionPago").session(session).lean();

      const reconciliation =
        reconcileDistribution(doc.toObject(), expense);

      if (
        reconciliation.estadoConciliacion !==
        "CONCILIADO"
      ) {
        fail("COSTOS_ORIGEN_NO_CONCILIADO", 409);
      }

      await require(
        "./costos.expense.guard"
      ).guardExpense(
        scope,
        expense,
        session
      );

      const total = BigInt(
        payload.montoDistribuidoCentavos
      );

      const original = BigInt(
        doc.montoOrigenCentavos
      );

      if (total > original) {
        fail("COSTOS_SOBREASIGNACION", 409);
      }

      const prior = await Operacion.findOne({

        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        resourceId: doc._id,
        revisionPosterior: doc.revision

      }).session(session).lean();

      if (
        !prior ||
        prior.resultado !== "CONFIRMADO" ||
        ![
          "DISTRIBUCION_CREADA",
          ACTION
        ].includes(prior.action) ||
        !/^[a-f0-9]{64}$/.test(prior.hashPosterior ?? "")
      ) {
        fail(
          "COSTOS_EVIDENCIA_PREVIA_NO_ACREDITADA",
          409
        );
      }

      const before = snapshot(doc);
      const revisionAnterior = doc.revision;
      const lines = [];

      /*
       * Los centros se bloquean siempre en orden
       * canonico para reducir conflictos.
       */

      for (const requested of payload.lineas) {

        const center = await Centro.findOne({

          empresaId: scope.empresaId,
          sedeId: scope.sedeId,
          codigo: requested.codigo,
          estado: "ACTIVO"

        }).session(session);

        if (!center) {
          fail("COSTOS_CENTRO_NO_ACREDITADO", 409);
        }

        await guardActiveCenter(
          scope,
          center,
          session
        );

        lines.push({

          centroId: center._id,
          codigo: center.codigo,
          nombreCentro: center.nombre,

          montoCentavos:
            requested.montoCentavos,

          observacion:
            requested.observacion

        });
      }

      doc.lineas = lines;

      doc.montoDistribuidoCentavos =
        total.toString();

      doc.estado =
        total === original
          ? "COMPLETA"
          : "PARCIAL";

      doc.actualizadoPor = scope.actorId;
      doc.actualizadoPorTipo = scope.actorTipo;

      await doc.save({ session });

      if (
        doc.revision !== revisionAnterior + 1 ||
        doc.montoDistribuidoCentavos !== total.toString()
      ) {
        fail("COSTOS_REDISTRIBUCION_NO_ACREDITADA", 500);
      }

      const after = snapshot(doc);

      if (
        reconcileDistribution(
          doc.toObject(),
          expense
        ).estadoConciliacion !== "CONCILIADO"
      ) {
        fail("COSTOS_CONCILIACION_NO_ACREDITADA", 500);
      }

      const evidence = await Operacion.create([{

        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        actorId: scope.actorId,
        actorTipo: scope.actorTipo,

        operationId: payload.operationId,
        action: ACTION,
        requestHash,

        resourceId: doc._id,

        revisionAnterior,
        revisionPosterior: doc.revision,

        hashAnterior: prior.hashPosterior,
        hashPosterior: sha256(after),

        resultado: "CONFIRMADO"

      }], { session });

      /*
       * Historial detallado asociado al identificador
       * unico de evidencia. Se inserta dentro de la
       * misma transaccion, nunca se sobrescribe.
       */

      await mongoose.connection.db
        .collection("gruk_costos_historial_redistribucion")
        .insertOne({

          _id: evidence[0]._id,

          empresaId: doc.empresaId,
          sedeId: doc.sedeId,
          distribucionId: doc._id,

          operationId: payload.operationId,
          actorId: scope.actorId,

          motivo: payload.motivo,

          anterior: before,
          posterior: after,

          hashSnapshotAnterior: sha256(before),
          hashSnapshotPosterior: sha256(after),

          creadoAt: new Date()

        }, { session });

      response = Object.freeze({

        ok: true,
        confirmado: true,
        repetido: false,

        operationId: payload.operationId,
        resourceId: String(doc._id),
        revision: doc.revision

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
  validateRedistribution,
  redistribute
});
