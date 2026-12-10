"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  reconcileDistribution
} = require(
  "../../core/costos/costos.reconciliation"
);

const {
  validatePagination,
  buildScopedFilter,
  paginate,
  centerProjection,
  distributionProjection,
  listCenters,
  listDistributions,
  listEligibleExpenses
} = require(
  "../../core/costos/costos.read.service"
);

const tenant = "507f1f77bcf86cd799439011";
const site = "507f1f77bcf86cd799439012";
const actor = "507f1f77bcf86cd799439013";
const expenseId = "507f1f77bcf86cd799439014";
const centerId = "507f1f77bcf86cd799439015";

const timestamp = new Date(
  "2026-12-01T12:00:00Z"
);

function fixture() {
  return {
    distribution: {
      _id: "507f1f77bcf86cd799439016",
      gastoId: expenseId,
      empresaId: tenant,
      sedeId: site,
      moneda: "COP",
      estado: "PARCIAL",
      montoOrigenCentavos: "100001",
      montoDistribuidoCentavos: "50001",

      origenActualizadoAt: new Date(
        timestamp.getTime()
      ),

      lineas: [{
        centroId: centerId,
        codigo: "ADM",
        nombreCentro: "Administracion",
        montoCentavos: "50001"
      }]
    },

    expense: {
      _id: expenseId,
      empresaId: tenant,
      sedeId: site,
      estado: "registrado",
      monto: 1000.01,
      updatedAt: new Date(
        timestamp.getTime()
      )
    }
  };
}

test("conciliacion conserva importes exactos", () => {
  const { distribution, expense } = fixture();

  const result = reconcileDistribution(
    distribution,
    expense
  );

  assert.equal(
    result.estadoConciliacion,
    "CONCILIADO"
  );

  assert.equal(
    result.montoDistribuidoVigente,
    "500.01"
  );

  assert.equal(result.pendiente, "500.00");
  assert.equal(result.coberturaCompleta, false);
});

test("detecta cobertura completa", () => {
  const { distribution, expense } = fixture();

  distribution.estado = "COMPLETA";
  distribution.montoDistribuidoCentavos = "100001";
  distribution.lineas[0].montoCentavos = "100001";

  const result = reconcileDistribution(
    distribution,
    expense
  );

  assert.equal(result.coberturaCompleta, true);
  assert.equal(result.pendiente, "0.00");
});

test("detecta gasto inexistente sin inventar saldo", () => {
  const { distribution } = fixture();

  const result = reconcileDistribution(
    distribution,
    null
  );

  assert.equal(
    result.estadoConciliacion,
    "ORIGEN_NO_DISPONIBLE"
  );

  assert.equal(
    result.montoDistribuidoVigente,
    undefined
  );
});

test("detecta origen de otra empresa", () => {
  const { distribution, expense } = fixture();

  expense.empresaId = actor;

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "ORIGEN_NO_DISPONIBLE"
  );
});

test("detecta origen de otra sede", () => {
  const { distribution, expense } = fixture();

  expense.sedeId = actor;

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "ORIGEN_NO_DISPONIBLE"
  );
});

test("detecta gasto anulado", () => {
  const { distribution, expense } = fixture();

  expense.estado = "anulado";

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "ORIGEN_INVALIDO"
  );
});

test("detecta disminucion que produce sobreasignacion", () => {
  const { distribution, expense } = fixture();

  expense.monto = 400;

  const result = reconcileDistribution(
    distribution,
    expense
  );

  assert.equal(
    result.estadoConciliacion,
    "SOBREASIGNADO"
  );

  assert.equal(result.exceso, "100.01");
  assert.equal(result.acreditado, false);
});

test("detecta aumento del importe original", () => {
  const { distribution, expense } = fixture();

  expense.monto = 2000;

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "DESACTUALIZADO"
  );
});

test("detecta cambio de version del gasto", () => {
  const { distribution, expense } = fixture();

  expense.updatedAt = new Date(
    timestamp.getTime() + 1000
  );

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).motivo,
    "VERSION_ORIGINAL_MODIFICADA"
  );
});

test("detecta gasto con precision incompatible", () => {
  const { distribution, expense } = fixture();

  expense.monto = 1000.001;

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).motivo,
    "PRECISION_NO_ACREDITADA"
  );
});

test("detecta total de distribucion adulterado", () => {
  const { distribution, expense } = fixture();

  distribution.montoDistribuidoCentavos = "50002";

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});

test("detecta centros duplicados", () => {
  const { distribution, expense } = fixture();

  distribution.lineas.push({
    ...distribution.lineas[0]
  });

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});

test("detecta estado de cobertura inconsistente", () => {
  const { distribution, expense } = fixture();

  distribution.estado = "COMPLETA";

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});

test("reversion conserva historial y excluye importe vigente", () => {
  const { distribution, expense } = fixture();

  distribution.estado = "REVERSADA";
  distribution.reversadoAt = timestamp;
  distribution.reversadoPor = actor;
  distribution.reversadoPorTipo = "USUARIO";
  distribution.motivoReversion = "Correccion autorizada";

  const result = reconcileDistribution(
    distribution,
    expense
  );

  assert.equal(
    result.estadoConciliacion,
    "REVERSADO"
  );

  assert.equal(
    result.montoDistribuidoHistorico,
    "500.01"
  );

  assert.equal(
    result.montoDistribuidoVigente,
    "0.00"
  );
});

test("reversion sin evidencia no es acreditada", () => {
  const { distribution, expense } = fixture();

  distribution.estado = "REVERSADA";

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});

test("paginacion predeterminada limitada", () => {
  assert.deepEqual(
    validatePagination({}),
    { limite: 50, cursor: null }
  );
});

test("paginacion acepta limite maximo", () => {
  assert.equal(
    validatePagination({
      limite: "100"
    }).limite,
    100
  );
});

test("rechaza paginaciones invalidas", () => {
  for (const limite of [
    "0", "-1", "101", "1000000",
    "1.5", "1e2", [], {}, 20
  ]) {
    assert.throws(
      () => validatePagination({ limite })
    );
  }
});

test("rechaza inyeccion de autoridad mediante filtros", () => {
  for (const field of [
    "empresaId", "sedeId", "restaurantId",
    "actorId", "$where"
  ]) {
    assert.throws(
      () => validatePagination({
        [field]: tenant
      })
    );
  }
});

test("rechaza operadores MongoDB en cursor", () => {
  assert.throws(
    () => validatePagination({
      cursor: { $ne: null }
    })
  );
});

test("filtro conserva empresa y sede", () => {
  assert.deepEqual(
    buildScopedFilter(
      {
        empresaId: tenant,
        sedeId: site
      },
      validatePagination({
        cursor: expenseId
      })
    ),
    {
      empresaId: tenant,
      sedeId: site,
      _id: { $gt: expenseId }
    }
  );
});

test("paginacion no devuelve mas registros del limite", () => {
  const rows = [
    { _id: tenant },
    { _id: site },
    { _id: actor }
  ];

  const result = paginate(
    rows,
    2,
    row => String(row._id)
  );

  assert.equal(result.datos.length, 2);
  assert.equal(result.paginacion.hayMas, true);
  assert.equal(result.paginacion.siguienteCursor, site);
});

test("ultima pagina no ofrece cursor inexistente", () => {
  const result = paginate(
    [{ _id: tenant }],
    10,
    row => row._id
  );

  assert.equal(result.paginacion.hayMas, false);
  assert.equal(result.paginacion.siguienteCursor, null);
});

test("proyeccion de centro no expone campos internos", () => {
  const projected = centerProjection({
    _id: centerId,
    codigo: "ADM",
    nombre: "Administracion",
    estado: "ACTIVO",
    creadoPor: actor,
    empresaId: tenant,
    sedeId: site,
    secretoInterno: "NO_EXPONER"
  });

  assert.equal(projected.secretoInterno, undefined);
  assert.equal(projected.creadoPor, undefined);
});

test("proyeccion de distribucion incorpora conciliacion", () => {
  const { distribution, expense } = fixture();

  const result = distributionProjection(
    distribution,
    expense
  );

  assert.equal(result.conciliacion.acreditado, true);
  assert.equal(result.empresaId, undefined);
});

const auth = {
  empresaId: tenant,
  sedeId: site,
  usuarioId: actor,
  rol: "DUEÑO",
  identityType: "USUARIO",
  tokenVersion: 0
};

test("centros no retornan exito sin persistencia", async () => {
  await assert.rejects(
    listCenters(auth),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("distribuciones no retornan exito sin persistencia", async () => {
  await assert.rejects(
    listDistributions(auth),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("gastos no retornan exito sin persistencia", async () => {
  await assert.rejects(
    listEligibleExpenses(auth),
    /PERSISTENCIA_NO_DISPONIBLE/
  );
});

test("consultas rechazan identidad no autenticada", async () => {
  await assert.rejects(
    listCenters(null),
    /AUTENTICACION_REQUERIDA/
  );
});

test("consultas rechazan empleados no autorizados", async () => {
  await assert.rejects(
    listDistributions({
      ...auth,
      rol: "EMPLEADO"
    }),
    /ROL_NO_AUTORIZADO/
  );
});

test("suite no conecta a MongoDB", () => {
  assert.equal(
    mongoose.connection.readyState,
    0
  );
});

test("fixture utiliza correctamente centerId", () => {
  const { distribution } = fixture();

  assert.equal(
    distribution.lineas[0].centroId,
    centerId
  );
});

test("rechaza moneda diferente de COP", () => {
  const { distribution, expense } = fixture();

  distribution.moneda = "USD";

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});

test("rechaza reversion con motivo no textual", () => {
  const { distribution, expense } = fixture();

  distribution.estado = "REVERSADA";
  distribution.reversadoAt = timestamp;
  distribution.reversadoPor = actor;
  distribution.reversadoPorTipo = "USUARIO";
  distribution.motivoReversion = 123;

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});

test("rechaza filtros con prototipo personalizado", () => {
  assert.throws(
    () => validatePagination(
      Object.create({ limite: "10" })
    )
  );
});

test("rechaza fechas de origen no acreditadas", () => {
  const { distribution, expense } = fixture();

  expense.updatedAt = null;

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "ORIGEN_INVALIDO"
  );
});

test("rechaza montos de distribucion negativos", () => {
  const { distribution, expense } = fixture();

  distribution.montoDistribuidoCentavos = "-1";

  assert.equal(
    reconcileDistribution(
      distribution,
      expense
    ).estadoConciliacion,
    "INCONSISTENTE"
  );
});
