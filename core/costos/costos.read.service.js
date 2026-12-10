"use strict";

const mongoose = require("mongoose");

const Centro = require("./models/CentroCosto");
const Distribucion = require("./models/DistribucionCosto");

const Empresa = require("../../models/Empresa");
const Sede = require("../../models/sede");
const Usuario = require("../../models/usuario");
const Admin = require("../../models/admin");
const Restaurante = require("../../models/restaurante");
const Gasto = require("../../models/Gasto");

const {
  validateScope,
  verifyScopeInDatabase
} = require("./costos.security");

const {
  reconcileDistribution
} = require("./costos.reconciliation");

const {
  sourceExpenseCents
} = require("./costos.service");

const {
  formatCents
} = require("../finance/enterpriseMoney");

const { fail } = require("./costos.errors");

const dependencies = Object.freeze({
  Empresa,
  Sede,
  Usuario,
  Admin,
  Restaurante
});

function validatePagination(input = {}) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    fail("COSTOS_PAGINACION_INVALIDA");
  }

  const proto = Object.getPrototypeOf(input);

  if (
    proto !== Object.prototype &&
    proto !== null
  ) {
    fail("COSTOS_PAGINACION_INVALIDA");
  }

  const allowed = new Set([
    "limite",
    "cursor"
  ]);

  for (const key of Reflect.ownKeys(input)) {
    if (!allowed.has(key)) {
      fail("COSTOS_FILTRO_NO_PERMITIDO");
    }

    const descriptor =
      Object.getOwnPropertyDescriptor(input, key);

    if (!descriptor || !("value" in descriptor)) {
      fail("COSTOS_FILTRO_INVALIDO");
    }
  }

  const limit = Object.hasOwn(input, "limite")
    ? input.limite
    : "50";

  if (
    typeof limit !== "string" ||
    !/^(?:[1-9]|[1-9]\d|100)$/.test(limit)
  ) {
    fail("COSTOS_LIMITE_INVALIDO");
  }

  const cursor = Object.hasOwn(input, "cursor")
    ? input.cursor
    : null;

  if (
    cursor !== null &&
    (
      typeof cursor !== "string" ||
      !/^[a-f0-9]{24}$/i.test(cursor)
    )
  ) {
    fail("COSTOS_CURSOR_INVALIDO");
  }

  return Object.freeze({
    limite: Number(limit),
    cursor: cursor?.toLowerCase() ?? null
  });
}

function buildScopedFilter(scope, pagination) {
  const filter = {
    empresaId: scope.empresaId,
    sedeId: scope.sedeId
  };

  if (pagination.cursor !== null) {
    filter._id = {
      $gt: pagination.cursor
    };
  }

  return filter;
}

function paginate(rows, limit, projection) {
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);

  return {
    datos: page.map(projection),
    paginacion: {
      limite: limit,
      hayMas: hasMore,
      siguienteCursor:
        hasMore && page.length
          ? String(page[page.length - 1]._id)
          : null
    }
  };
}

async function readSnapshot(auth, callback) {
  const scope = validateScope(auth);

  if (mongoose.connection.readyState !== 1) {
    fail(
      "COSTOS_PERSISTENCIA_NO_DISPONIBLE",
      503
    );
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(
      async () => {
        result = undefined;

        await verifyScopeInDatabase(
          scope,
          dependencies,
          session
        );

        result = await callback(
          scope,
          session
        );
      },
      {
        readConcern: { level: "snapshot" },
        readPreference: "primary",
        writeConcern: { w: "majority" },
        maxCommitTimeMS: 10000
      }
    );

    if (!result) {
      fail(
        "COSTOS_LECTURA_NO_CONFIRMADA",
        503
      );
    }

    return result;

  } finally {
    await session.endSession();
  }
}

function centerProjection(row) {
  return {
    id: String(row._id),
    codigo: row.codigo,
    nombre: row.nombre,
    estado: row.estado,
    revision: row.revision,
    actualizadoAt: row.updatedAt ?? null,
    motivoArchivado: row.motivoArchivado ?? null,
    archivadoAt: row.archivadoAt ?? null,
    archivadoPor: row.archivadoPor
      ? String(row.archivadoPor)
      : null
  };
}

function distributionProjection(row, expense) {
  return {
    id: String(row._id),
    gastoId: String(row.gastoId),

    concepto: row.concepto,
    tipo: row.tipo,
    metodo: row.metodo,
    periodo: row.periodo,
    estado: row.estado,
    revision: row.revision,

    lineas: Array.isArray(row.lineas)
      ? row.lineas.filter(Boolean).map(line => ({
          centroId: String(line.centroId),
          codigo: line.codigo,
          nombreCentro: line.nombreCentro,
          montoCentavos: line.montoCentavos,
          observacion: line.observacion
        }))
      : [],

    conciliacion:
      reconcileDistribution(row, expense)
  };
}

async function listCenters(auth, input = {}) {
  const pagination = validatePagination(input);

  return readSnapshot(
    auth,

    async (scope, session) => {
      const rows = await Centro.find(
        buildScopedFilter(scope, pagination)
      )
        .sort({ _id: 1 })
        .limit(pagination.limite + 1)
        .select(
          "_id codigo nombre estado revision updatedAt motivoArchivado archivadoAt archivadoPor"
        )
        .session(session)
        .maxTimeMS(5000)
        .lean();

      return {
        ok: true,
        ...paginate(
          rows,
          pagination.limite,
          centerProjection
        )
      };
    }
  );
}

async function listDistributions(auth, input = {}) {
  const pagination = validatePagination(input);

  return readSnapshot(
    auth,

    async (scope, session) => {
      const rows = await Distribucion.find(
        buildScopedFilter(scope, pagination)
      )
        .sort({ _id: 1 })
        .limit(pagination.limite + 1)
        .session(session)
        .maxTimeMS(5000)
        .lean();

      const visible = rows.slice(
        0,
        pagination.limite
      );

      const ids = visible.map(
        row => row.gastoId
      );

      const expenses = ids.length
        ? await Gasto.find({
            _id: { $in: ids },
            empresaId: scope.empresaId,
            sedeId: scope.sedeId
          })
            .select(
              "_id empresaId sedeId monto estado updatedAt _grukCostosVersionPago"
            )
            .session(session)
            .maxTimeMS(5000)
            .lean()
        : [];

      const byId = new Map(
        expenses.map(expense => [
          String(expense._id),
          expense
        ])
      );

      return {
        ok: true,
        naturaleza: "DISTRIBUCION_ANALITICA",

        ...paginate(
          rows,
          pagination.limite,

          row => distributionProjection(
            row,
            byId.get(String(row.gastoId))
          )
        )
      };
    }
  );
}

async function listEligibleExpenses(auth, input = {}) {
  const pagination = validatePagination(input);

  return readSnapshot(
    auth,

    async (scope, session) => {
      const rows = await Gasto.find({
        ...buildScopedFilter(scope, pagination),
        estado: "registrado"
      })
        .sort({ _id: 1 })
        .limit(pagination.limite + 1)
        .select(
          "_id empresaId sedeId concepto monto fecha estado updatedAt"
        )
        .session(session)
        .maxTimeMS(5000)
        .lean();

      const visible = rows.slice(
        0,
        pagination.limite
      );

      const existing = visible.length
        ? await Distribucion.find({
            empresaId: scope.empresaId,
            sedeId: scope.sedeId,
            gastoId: {
              $in: visible.map(row => row._id)
            }
          })
            .select("_id gastoId estado")
            .session(session)
            .maxTimeMS(5000)
            .lean()
        : [];

      const byExpense = new Map(
        existing.map(row => [
          String(row.gastoId),
          row
        ])
      );

      return {
        ok: true,

        ...paginate(
          rows,
          pagination.limite,

          row => {
            let amount = null;
            let valid = false;

            try {
              amount = formatCents(
                sourceExpenseCents(row)
              );
              valid = true;
            } catch {}

            const distribution =
              byExpense.get(String(row._id));

            return {
              id: String(row._id),
              concepto: row.concepto,
              fecha: row.fecha ?? null,
              moneda: "COP",
              monto: amount,
              precisionAcreditada: valid,

              distribucionId: distribution
                ? String(distribution._id)
                : null,

              estadoDistribucion:
                distribution?.estado ?? null,

              disponibleParaNuevaDistribucion:
                valid && !distribution
            };
          }
        )
      };
    }
  );
}

module.exports = Object.freeze({
  validatePagination,
  buildScopedFilter,
  paginate,
  centerProjection,
  distributionProjection,
  listCenters,
  listDistributions,
  listEligibleExpenses
});
