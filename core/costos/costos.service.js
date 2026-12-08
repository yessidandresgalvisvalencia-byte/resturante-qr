"use strict";

/*
 * GRUK V2000: servicio transaccional inicial.
 *
 * No registra gastos.
 * No mueve dinero.
 * No actualiza Tesoreria.
 * No emite confirmaciones antes del commit.
 *
 * No se habilita automaticamente en app.js.
 */

const mongoose = require("mongoose");

const {
  analyticalExpenseVersion
} = require("./costos.expense.version");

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
  validateCenter,
  validateAllocation,
  validateOperationId
} = require("./costos.contract");

const {
  cents
} = require("../finanzas/dineroExacto");

const {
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

const {
  fail
} = require("./costos.errors");

const dependencies = Object.freeze({
  Centro,
  Distribucion,
  Operacion,
  Empresa,
  Sede,
  Usuario,
  Admin,
  Restaurante,
  Gasto
});

function validateCreateCenter(input) {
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

  const allowed = new Set([
    "operationId",
    "codigo",
    "nombre"
  ]);

  for (const key of Reflect.ownKeys(input)) {
    if (!allowed.has(key)) {
      fail("COSTOS_CAMPO_NO_PERMITIDO");
    }

    const property =
      Object.getOwnPropertyDescriptor(input, key);

    if (!property || !("value" in property)) {
      fail("COSTOS_ACCESOR_NO_PERMITIDO");
    }
  }

  const center = validateCenter({
    codigo: input.codigo,
    nombre: input.nombre
  });

  return Object.freeze({
    operationId: validateOperationId(input.operationId),
    ...center
  });
}

function sourceExpenseCents(expense) {
  if (
    !expense ||
    expense.estado !== "registrado" ||
    !(expense.updatedAt instanceof Date) ||
    !Number.isFinite(expense.updatedAt.getTime())
  ) {
    fail("COSTOS_GASTO_NO_ACREDITADO", 409);
  }

  let amount;

  try {
    amount = cents(expense.monto, "gastoOrigen");
  } catch {
    fail("COSTOS_GASTO_PRECISION_NO_ACREDITADA", 409);
  }

  if (amount <= 0n) {
    fail("COSTOS_GASTO_MONTO_INVALIDO", 409);
  }

  return amount;
}

function allocationState(source, requested) {
  const allocated = BigInt(requested);

  if (allocated <= 0n || allocated > source) {
    fail("COSTOS_EXCEDE_GASTO_ORIGEN", 409);
  }

  return allocated === source
    ? "COMPLETA"
    : "PARCIAL";
}

function actorFields(scope) {
  return {
    creadoPor: scope.actorId,
    creadoPorTipo: scope.actorTipo,
    actualizadoPor: scope.actorId,
    actualizadoPorTipo: scope.actorTipo
  };
}

async function transact(auth, payload, action, handler) {
  const scope = validateScope(auth);

  if (mongoose.connection.readyState !== 1) {
    fail("COSTOS_PERSISTENCIA_NO_DISPONIBLE", 503);
  }

  await assertRequiredIndexes(dependencies);

  const requestHash = requestFingerprint(
    scope,
    action,
    payload
  );

  const expected = Object.freeze({
    ...scope,
    requestHash,
    action
  });

  const session = await mongoose.startSession();

  try {
    let response;

    await session.withTransaction(
      async () => {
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

        const replay = verifyReplay(
          existing,
          expected
        );

        if (replay) {
          response = replay;
          return;
        }

        const resource = await handler(
          scope,
          payload,
          session
        );

        const revision =
          resource.document.revision;

        if (revision !== 0) {
          fail("COSTOS_REVISION_INICIAL_INVALIDA", 500);
        }

        await Operacion.create(
          [{
            empresaId: scope.empresaId,
            sedeId: scope.sedeId,
            actorId: scope.actorId,
            actorTipo: scope.actorTipo,

            operationId: payload.operationId,
            requestHash,
            action,

            resourceId: resource.document._id,
            revisionAnterior: null,
            revisionPosterior: revision,

            hashAnterior: null,
            hashPosterior: sha256(resource.projection),

            resultado: "CONFIRMADO"
          }],

          { session }
        );

        response = Object.freeze({
          ok: true,
          confirmado: true,
          repetido: false,
          operationId: payload.operationId,
          resourceId: String(resource.document._id),
          revision
        });
      },

      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
        maxCommitTimeMS: 10000
      }
    );

    if (!response) {
      fail("COSTOS_RESULTADO_NO_CONFIRMADO", 503);
    }

    return response;

  } catch (error) {
    /*
     * No se confirma un resultado incierto.
     * El consumidor debera reintentar con el mismo UUID.
     */
    if (error?.code === 11000) {
      fail("COSTOS_CONFLICTO_REINTENTAR_MISMO_UUID", 409);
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

async function createCenter(auth, input) {
  const payload = validateCreateCenter(input);

  return transact(
    auth,
    payload,
    "CENTRO_CREADO",

    async (scope, data, session) => {
      const existing = await Centro.findOne({
        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        codigo: data.codigo
      }).session(session).lean();

      if (existing) {
        fail("COSTOS_CENTRO_YA_EXISTE", 409);
      }

      const document = new Centro({
        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        codigo: data.codigo,
        nombre: data.nombre,
        estado: "ACTIVO",
        ...actorFields(scope)
      });

      await document.save({ session });

      return {
        document,
        projection: {
          id: String(document._id),
          empresaId: scope.empresaId,
          sedeId: scope.sedeId,
          codigo: document.codigo,
          nombre: document.nombre,
          estado: document.estado,
          revision: document.revision
        }
      };
    }
  );
}

async function createDistribution(auth, input) {
  const payload = validateAllocation(input);

  return transact(
    auth,
    payload,
    "DISTRIBUCION_CREADA",

    async (scope, data, session) => {
      const existing = await Distribucion.findOne({
        empresaId: scope.empresaId,
        gastoId: data.gastoId
      }).session(session).lean();

      if (existing) {
        fail("COSTOS_DISTRIBUCION_YA_EXISTE", 409);
      }

      const expense = await Gasto.findOne({
        _id: data.gastoId,
        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        estado: "registrado"
      }).select("+_grukCostosVersionPago").session(session).lean();



      if (!expense) {
        fail("COSTOS_GASTO_NO_ENCONTRADO", 404);
      }

      const source = sourceExpenseCents(expense);

      if (expense) {
        await require("./costos.expense.guard").guardExpense(
          scope, expense, session
        );
      }


      const state = allocationState(
        source,
        data.montoCentavos
      );

      const center = await Centro.findOne({
        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        codigo: data.departamento,
        estado: "ACTIVO"
      }).session(session).lean();

      if (center) {
        await require("./costos.center.guard").guardActiveCenter(
          scope, center, session
        );
      }


      if (!center) {
        fail("COSTOS_CENTRO_NO_ENCONTRADO", 404);
      }

      const document = new Distribucion({
        empresaId: scope.empresaId,
        sedeId: scope.sedeId,
        gastoId: data.gastoId,

        concepto: data.concepto,
        tipo: data.tipo,
        metodo: data.metodo,
        periodo: data.periodo,

        moneda: "COP",
        naturaleza: "DISTRIBUCION_ANALITICA",

        montoOrigenCentavos: source.toString(),
        origenActualizadoAt: analyticalExpenseVersion(expense),

        montoDistribuidoCentavos: data.montoCentavos,

        lineas: [{
          centroId: center._id,
          codigo: center.codigo,
          nombreCentro: center.nombre,
          montoCentavos: data.montoCentavos,
          observacion: data.observacion
        }],

        estado: state,
        ...actorFields(scope)
      });

      await document.save({ session });

      return {
        document,

        projection: {
          id: String(document._id),
          empresaId: scope.empresaId,
          sedeId: scope.sedeId,
          gastoId: data.gastoId,

          concepto: data.concepto,
          tipo: data.tipo,
          metodo: data.metodo,
          periodo: data.periodo,
          moneda: "COP",

          montoOrigenCentavos: source.toString(),
          origenActualizadoAt: analyticalExpenseVersion(expense).toISOString(),
          montoDistribuidoCentavos: data.montoCentavos,

          lineas: [{
            centroId: String(center._id),
            codigo: center.codigo,
            nombreCentro: center.nombre,
            montoCentavos: data.montoCentavos,
            observacion: data.observacion
          }],

          estado: state,
          revision: document.revision
        }
      };
    }
  );
}

module.exports = Object.freeze({
  createCenter,
  createDistribution,
  validateCreateCenter,
  sourceExpenseCents,
  allocationState
});
