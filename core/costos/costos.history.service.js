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
  canonicalId,
  validateScope,
  verifyScopeInDatabase
} = require("./costos.security");

const {
  sha256
} = require("./costos.idempotency");

const { fail } = require("./costos.errors");

const {
  assertHistoryIndex
} = require("./costos.provision");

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

function validateHistoryQuery(input) {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    fail("COSTOS_FILTRO_INVALIDO");
  }

  const prototype = Object.getPrototypeOf(input);

  if (
    prototype !== null &&
    prototype !== Object.prototype
  ) {
    fail("COSTOS_FILTRO_INVALIDO");
  }

  const allowed = [
    "distribucionId",
    "limite",
    "cursor"
  ];

  for (const key of Reflect.ownKeys(input)) {

    if (!allowed.includes(key)) {
      fail("COSTOS_FILTRO_INVALIDO");
    }

    const descriptor =
      Object.getOwnPropertyDescriptor(input, key);

    if (!descriptor || !("value" in descriptor)) {
      fail("COSTOS_FILTRO_INVALIDO");
    }
  }

  const distribucionId =
    canonicalId(input.distribucionId);

  const rawLimit = input.limite ?? "20";

  if (
    typeof rawLimit !== "string" ||
    !/^[1-9][0-9]{0,2}$/.test(rawLimit) ||
    Number(rawLimit) > 50
  ) {
    fail("COSTOS_LIMITE_INVALIDO");
  }

  return Object.freeze({

    distribucionId,

    limite: Number(rawLimit),

    cursor: input.cursor === undefined
      ? null
      : canonicalId(input.cursor)

  });
}

function verifyHistoryRecord(row, evidence, scope) {

  try {

    if (
      !row ||
      !evidence ||
      !scope
    ) {
      return false;
    }

    const same = (a, b) =>
      a != null && b != null &&
      String(a) === String(b);

    if (
      !same(row._id, evidence._id) ||
      !same(row.empresaId, scope.empresaId) ||
      !same(row.sedeId, scope.sedeId) ||
      !same(evidence.empresaId, scope.empresaId) ||
      !same(evidence.sedeId, scope.sedeId) ||
      !same(row.distribucionId, evidence.resourceId) ||
      !same(row.actorId, evidence.actorId) ||
      row.operationId !== evidence.operationId ||
      evidence.action !== "DISTRIBUCION_ACTUALIZADA" ||
      evidence.resultado !== "CONFIRMADO"
    ) {
      return false;
    }

    if (
      !row.anterior ||
      !row.posterior ||
      typeof row.motivo !== "string" ||
      row.motivo.length < 5 ||
      row.motivo.length > 1000
    ) {
      return false;
    }

    for (const snapshot of [
      row.anterior,
      row.posterior
    ]) {

      if (
        !same(snapshot.id, row.distribucionId) ||
        !same(snapshot.empresaId, scope.empresaId) ||
        !same(snapshot.sedeId, scope.sedeId)
      ) {
        return false;
      }
    }

    return (

      row.anterior.revision ===
        evidence.revisionAnterior &&

      row.posterior.revision ===
        evidence.revisionPosterior &&

      row.posterior.revision ===
        row.anterior.revision + 1 &&

      sha256(row.anterior) ===
        row.hashSnapshotAnterior &&

      sha256(row.posterior) ===
        row.hashSnapshotPosterior &&

      row.hashSnapshotPosterior ===
        evidence.hashPosterior
    );

  } catch {

    return false;
  }
}

function historySnapshot(row) {

  return {

    revision: row.revision,
    estado: row.estado,

    montoOrigenCentavos:
      row.montoOrigenCentavos,

    montoDistribuidoCentavos:
      row.montoDistribuidoCentavos,

    lineas: row.lineas.map(line => ({

      centroId: String(line.centroId),
      codigo: line.codigo,
      nombreCentro: line.nombreCentro,
      montoCentavos: line.montoCentavos,
      observacion: line.observacion ?? ""

    }))
  };
}

async function listHistory(auth, input) {

  const scope = validateScope(auth);
  const query = validateHistoryQuery(input);

  if (mongoose.connection.readyState !== 1) {
    fail("COSTOS_PERSISTENCIA_NO_DISPONIBLE", 503);
  }

  const objectId = value =>
    new mongoose.Types.ObjectId(String(value));

  await assertHistoryIndex();

  const session = await mongoose.startSession();

  try {

    let response;

    await session.withTransaction(async () => {

      await verifyScopeInDatabase(
        scope,
        dependencies,
        session
      );

      const filter = {

        empresaId: objectId(scope.empresaId),

        sedeId: objectId(scope.sedeId),

        distribucionId:
          objectId(query.distribucionId)

      };

      const distribution =
        await Distribucion.findOne({

          _id: filter.distribucionId,
          empresaId: filter.empresaId,
          sedeId: filter.sedeId

        }).session(session).lean();

      if (!distribution) {
        fail(
          "COSTOS_DISTRIBUCION_NO_ENCONTRADA",
          404
        );
      }

      if (query.cursor) {

        filter._id = {
          $gt: objectId(query.cursor)
        };
      }

      const rows = await mongoose.connection.db

        .collection(
          "gruk_costos_historial_redistribucion"
        )

        .find(filter, { session })

        .sort({ _id: 1 })

        .limit(query.limite + 1)

        .toArray();

      const page = rows.slice(
        0,
        query.limite
      );

      const evidence = await Operacion.find({

        empresaId: scope.empresaId,
        sedeId: scope.sedeId,

        _id: {
          $in: page.map(row => row._id)
        }

      }).session(session).lean();

      const byId = new Map(

        evidence.map(row => [
          String(row._id), row
        ])
      );

      const data = page.map(row => {

        const operation =
          byId.get(String(row._id));

        if (
          !verifyHistoryRecord(
            row, operation, scope
          )
        ) {
          fail(
            "COSTOS_HISTORIAL_INCONSISTENTE",
            409
          );
        }

        return {

          id: String(row._id),

          operationId: row.operationId,

          distribucionId:
            String(row.distribucionId),

          responsableId:
            String(row.actorId),

          responsableTipo:
            operation.actorTipo,

          motivo: row.motivo,

          creadoAt: row.creadoAt,

          anterior:
            historySnapshot(row.anterior),

          posterior:
            historySnapshot(row.posterior),

          integridadSnapshotVerificada: true

        };
      });

      response = {

        ok: true,

        datos: data,

        siguienteCursor:
          rows.length > query.limite
            ? String(page[page.length - 1]._id)
            : null

      };

    }, {

      readConcern: { level: "snapshot" },

      writeConcern: { w: "majority" },

      readPreference: "primary"

    });

    if (!response) {
      fail("COSTOS_RESULTADO_NO_CONFIRMADO", 503);
    }

    return response;

  } finally {

    await session.endSession();
  }
}

module.exports = Object.freeze({

  validateHistoryQuery,
  verifyHistoryRecord,
  listHistory

});
