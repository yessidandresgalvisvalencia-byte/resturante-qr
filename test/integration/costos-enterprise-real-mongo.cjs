"use strict";

/*
 * GRUK EMPRESARIAL V2000.
 *
 * Suite de integracion aislada.
 *
 * No utiliza dotenv.
 * No importa app.js.
 * No abre servidores HTTP.
 * No ejecuta schedulers.
 * No admite MongoDB Atlas.
 * No admite conexiones fuera de loopback.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const crypto = require("node:crypto");
const mongoose = require("mongoose");

mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);
mongoose.set("bufferCommands", false);

const Centro = require(
  "../../core/costos/models/CentroCosto"
);

const Distribucion = require(
  "../../core/costos/models/DistribucionCosto"
);

const Operacion = require(
  "../../core/costos/models/OperacionCosto"
);

const Empresa = require("../../models/Empresa");
const Sede = require("../../models/sede");
const Usuario = require("../../models/usuario");
const Gasto = require("../../models/Gasto");

const {
  createCenter,
  createDistribution
} = require("../../core/costos/costos.service");

const {
  assertRequiredIndexes
} = require("../../core/costos/costos.indexes");

const URI = process.env.GRUK_TEST_MONGO_URI;

const DB = process.env.GRUK_TEST_DATABASE;

const CONFIRMATION =
  process.env.GRUK_ISOLATED_TEST_CONFIRMATION;

if (
  CONFIRMATION !== "LOCAL_EPHEMERAL_ONLY" ||
  !/^gruk_costos_test_[a-f0-9]{32}$/.test(DB || "") ||
  typeof URI !== "string"
) {
  throw Error("GRUK_TEST_CONTEXT_INVALIDO");
}

if (
  !/^mongodb:\/\/127\.0\.0\.1:[0-9]{1,5}\/\?directConnection=true&replicaSet=grukrs$/.test(URI)
) {
  throw Error("GRUK_TEST_URI_NO_AUTORIZADA");
}

if (
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  process.env.JWT_SECRET ||
  process.env.MONGO_DB
) {
  throw Error("GRUK_TEST_ENVIRONMENT_CONTAMINADO");
}

function oid() {
  return new mongoose.Types.ObjectId();
}

function uuid() {
  return crypto.randomUUID();
}

function authFor(empresaId, sedeId, actorId) {
  return Object.freeze({
    empresaId: String(empresaId),
    sedeId: String(sedeId),
    usuarioId: String(actorId),
    rol: "DUEÑO",
    identityType: "USUARIO",
    tokenVersion: 0
  });
}

async function createCollection(Model) {
  try {
    await Model.createCollection();
  } catch (error) {
    if (error.code !== 48) throw error;
  }
}

async function createFixture() {

  const empresaId = oid();
  const sedeId = oid();
  const segundaSede = oid();
  const actorId = oid();

  const now = new Date();

  await Empresa.collection.insertOne({
    _id: empresaId,
    empresaId: "TEST-" + uuid(),
    nombre: "Empresa sintetica de pruebas",
    correo: "test@example.invalid",
    estado: "activa",
    tipoNegocio: "servicios",
    configuracion: {
      moneda: "COP"
    },
    createdAt: now,
    updatedAt: now
  });

  await Sede.collection.insertMany([
    {
      _id: sedeId,
      empresaId,
      nombreSede: "Sede A",
      codigoSede: uuid()
    },
    {
      _id: segundaSede,
      empresaId,
      nombreSede: "Sede B",
      codigoSede: uuid()
    }
  ]);

  await Usuario.collection.insertOne({
    _id: actorId,
    empresaId,
    sedeId,
    nombre: "Actor sintetico",
    usuario: uuid(),
    password: "FIXTURE_NOT_A_REAL_PASSWORD",
    rol: "admin_general",
    tokenVersion: 0,
    estado: "activo"
  });

  return {
    empresaId,
    sedeId,
    segundaSede,
    actorId,
    auth: authFor(
      empresaId,
      sedeId,
      actorId
    )
  };
}

async function createExpense(
  fixture,
  monto = 1000.01,
  overrides = {}
) {

  const _id = oid();

  await Gasto.collection.insertOne({
    _id,

    empresaId: fixture.empresaId,
    sedeId: fixture.sedeId,

    concepto: "Gasto sintetico",
    categoria: "servicios",
    monto,

    estado: "registrado",
    estadoPago: "pendiente",

    fecha: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),

    ...overrides
  });

  return _id;
}

function centerRequest(
  codigo = "ADM-01"
) {
  return {
    operationId: uuid(),
    codigo,
    nombre: "Administracion de pruebas"
  };
}

function allocationRequest(
  gastoId,
  overrides = {}
) {
  return {
    operationId: uuid(),
    gastoId: String(gastoId),
    concepto: "Distribucion de pruebas",
    tipo: "servicio_publico",
    valor: "1000.01",
    departamento: "ADM-01",
    metodo: "directo",
    observacion: "",
    periodo: "2026-12",

    ...overrides
  };
}

let first;
let second;

test.before(async () => {

  await mongoose.connect(URI, {
    dbName: DB,
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 10000,
    autoCreate: false,
    autoIndex: false,
    maxPoolSize: 10
  });

  assert.equal(
    mongoose.connection.name,
    DB
  );

  const hello = await mongoose.connection.db
    .admin()
    .command({ hello: 1 });

  assert.equal(
    hello.setName,
    "grukrs"
  );

  assert.equal(
    hello.isWritablePrimary,
    true
  );

  for (const Model of [
    Empresa,
    Sede,
    Usuario,
    Gasto,
    Centro,
    Distribucion,
    Operacion
  ]) {
    await createCollection(Model);
  }

  /*
   * Indices exclusivos de la base temporal.
   * No se llama syncIndexes.
   * No se eliminan indices existentes.
   */

  await Centro.createIndexes();
  await Distribucion.createIndexes();
  await Operacion.createIndexes();

  await assertRequiredIndexes({
    Centro,
    Distribucion,
    Operacion
  });

  first = await createFixture();
  second = await createFixture();
});

test.after(async () => {

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  /*
   * No se ejecuta dropDatabase.
   * El controlador externo elimina unicamente
   * el contenedor temporal creado por esta suite.
   */
});

test("indices unicos acreditados en MongoDB real", async () => {

  assert.equal(
    await assertRequiredIndexes({
      Centro,
      Distribucion,
      Operacion
    }),
    true
  );
});

test("creacion transaccional de centro y evidencia", async () => {

  const request = centerRequest();

  const result = await createCenter(
    first.auth,
    request
  );

  assert.equal(result.confirmado, true);
  assert.equal(result.repetido, false);
  assert.equal(result.revision, 0);

  const center = await Centro.findOne({
    _id: result.resourceId,
    empresaId: first.empresaId,
    sedeId: first.sedeId
  }).lean();

  assert.ok(center);
  assert.equal(center.codigo, "ADM-01");

  const evidence = await Operacion.findOne({
    empresaId: first.empresaId,
    operationId: request.operationId
  }).lean();

  assert.ok(evidence);

  assert.equal(
    String(evidence.resourceId),
    String(center._id)
  );

  assert.equal(
    evidence.resultado,
    "CONFIRMADO"
  );
});

test("reintento identico no duplica centros ni evidencia", async () => {

  const request = centerRequest("OP-02");

  const initial = await createCenter(
    first.auth,
    request
  );

  const repeated = await createCenter(
    first.auth,
    request
  );

  assert.equal(repeated.repetido, true);

  assert.equal(
    repeated.resourceId,
    initial.resourceId
  );

  assert.equal(
    await Centro.countDocuments({
      empresaId: first.empresaId,
      sedeId: first.sedeId,
      codigo: "OP-02"
    }),
    1
  );

  assert.equal(
    await Operacion.countDocuments({
      empresaId: first.empresaId,
      operationId: request.operationId
    }),
    1
  );
});

test("UUID reutilizado con contenido diferente se rechaza", async () => {

  const request = centerRequest("OP-03");

  await createCenter(
    first.auth,
    request
  );

  await assert.rejects(
    createCenter(
      first.auth,
      {
        ...request,
        nombre: "Contenido modificado"
      }
    ),
    /CONFLICTO_IDEMPOTENCIA/
  );
});

test("empresas distintas pueden utilizar el mismo codigo", async () => {

  const result = await createCenter(
    second.auth,
    centerRequest("ADM-01")
  );

  assert.equal(result.confirmado, true);

  const rows = await Centro.find({
    codigo: "ADM-01"
  }).lean();

  assert.equal(rows.length, 2);

  const identities = new Set(
    rows.map(row => String(row.empresaId))
  );

  assert.equal(identities.size, 2);
});

test("rechaza sede perteneciente a otra empresa", async () => {

  await assert.rejects(
    createCenter(
      {
        ...first.auth,
        sedeId: second.auth.sedeId
      },
      centerRequest("NO-AUTORIZADO")
    ),
    /SEDE_NO_AUTORIZADA/
  );

  assert.equal(
    await Centro.countDocuments({
      codigo: "NO-AUTORIZADO"
    }),
    0
  );
});

test("rechaza cambio de sede sin actor autorizado", async () => {

  await assert.rejects(
    createCenter(
      {
        ...first.auth,
        sedeId: String(first.segundaSede)
      },
      centerRequest("SEDE-NO-AUT")
    ),
    /ACTOR_NO_AUTORIZADO/
  );
});

test("rechaza manipulacion de empresa en solicitud", async () => {

  await assert.rejects(
    createCenter(
      first.auth,
      {
        ...centerRequest("INYECCION"),
        empresaId: String(second.empresaId)
      }
    ),
    /CAMPO_NO_PERMITIDO/
  );
});

test("distribucion monetaria persistida exactamente", async () => {

  const gastoId = await createExpense(first);

  const request = allocationRequest(gastoId);

  const result = await createDistribution(
    first.auth,
    request
  );

  assert.equal(result.confirmado, true);

  const doc = await Distribucion.findById(
    result.resourceId
  );

  assert.ok(doc);

  assert.equal(
    doc.montoOrigenCentavos,
    "100001"
  );

  assert.equal(
    doc.montoDistribuidoCentavos,
    "100001"
  );

  assert.equal(
    doc.resumenAnalitico().pendiente,
    "0.00"
  );

  assert.equal(
    doc.estado,
    "COMPLETA"
  );

  const evidence = await Operacion.findOne({
    empresaId: first.empresaId,
    operationId: request.operationId
  }).lean();

  assert.ok(evidence);

  assert.equal(
    evidence.action,
    "DISTRIBUCION_CREADA"
  );
});

test("distribucion no crea un segundo gasto financiero", async () => {

  const gastoId = await createExpense(first);

  const before = await Gasto.countDocuments({
    empresaId: first.empresaId
  });

  await createDistribution(
    first.auth,
    allocationRequest(gastoId)
  );

  const after = await Gasto.countDocuments({
    empresaId: first.empresaId
  });

  assert.equal(before, after);

  const expense = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  assert.equal(expense.monto, 1000.01);

  assert.equal(
    expense.estadoPago,
    "pendiente"
  );
});

test("impide distribuir gastos de otra empresa", async () => {

  const gastoId = await createExpense(second);

  await assert.rejects(
    createDistribution(
      first.auth,
      allocationRequest(gastoId)
    ),
    /GASTO_NO_ENCONTRADO/
  );

  assert.equal(
    await Distribucion.countDocuments({
      gastoId
    }),
    0
  );
});

test("impide distribuir gastos de otra sede", async () => {

  const gastoId = await createExpense(
    first,
    1000.01,
    {
      sedeId: first.segundaSede
    }
  );

  await assert.rejects(
    createDistribution(
      first.auth,
      allocationRequest(gastoId)
    ),
    /GASTO_NO_ENCONTRADO/
  );
});

test("impide sobreasignacion en persistencia real", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const request = allocationRequest(
    gastoId,
    {
      valor: "1000.02"
    }
  );

  await assert.rejects(
    createDistribution(
      first.auth,
      request
    ),
    /EXCEDE_GASTO_ORIGEN/
  );

  assert.equal(
    await Distribucion.countDocuments({
      gastoId
    }),
    0
  );

  assert.equal(
    await Operacion.countDocuments({
      operationId: request.operationId
    }),
    0
  );
});

test("rechaza gasto anulado", async () => {

  const gastoId = await createExpense(
    first,
    1000.01,
    {
      estado: "anulado"
    }
  );

  await assert.rejects(
    createDistribution(
      first.auth,
      allocationRequest(gastoId)
    ),
    /GASTO_NO_ENCONTRADO/
  );
});

test("rechaza precision historica no acreditada", async () => {

  const gastoId = await createExpense(
    first,
    1000.001
  );

  await assert.rejects(
    createDistribution(
      first.auth,
      allocationRequest(gastoId)
    ),
    /GASTO_PRECISION_NO_ACREDITADA/
  );
});

test("concurrencia no permite duplicar un centro", async () => {

  const requests = Array.from(
    { length: 6 },
    () => centerRequest("CONCURRENCIA-01")
  );

  const outcomes = await Promise.allSettled(
    requests.map(
      request => createCenter(
        first.auth,
        request
      )
    )
  );

  assert.equal(
    outcomes.filter(
      item => item.status === "fulfilled"
    ).length,
    1
  );

  assert.equal(
    await Centro.countDocuments({
      empresaId: first.empresaId,
      sedeId: first.sedeId,
      codigo: "CONCURRENCIA-01"
    }),
    1
  );

  const center = await Centro.findOne({
    empresaId: first.empresaId,
    sedeId: first.sedeId,
    codigo: "CONCURRENCIA-01"
  }).lean();

  assert.equal(
    await Operacion.countDocuments({
      resourceId: center._id
    }),
    1
  );
});

test("concurrencia no permite duplicar distribuciones del mismo gasto", async () => {

  const gastoId = await createExpense(first);

  const requests = Array.from(
    { length: 6 },
    () => allocationRequest(gastoId)
  );

  const outcomes = await Promise.allSettled(
    requests.map(
      request => createDistribution(
        first.auth,
        request
      )
    )
  );

  assert.equal(
    outcomes.filter(
      item => item.status === "fulfilled"
    ).length,
    1
  );

  assert.equal(
    await Distribucion.countDocuments({
      empresaId: first.empresaId,
      gastoId
    }),
    1
  );

  const record = await Distribucion.findOne({
    empresaId: first.empresaId,
    gastoId
  }).lean();

  assert.equal(
    record.montoDistribuidoCentavos,
    "100001"
  );

  assert.equal(
    await Operacion.countDocuments({
      resourceId: record._id
    }),
    1
  );
});

test("reintento concurrente del mismo UUID se puede reconciliar", async () => {

  const request = centerRequest(
    "UUID-CONCURRENTE"
  );

  await Promise.allSettled(
    Array.from(
      { length: 6 },
      () => createCenter(
        first.auth,
        request
      )
    )
  );

  const reconciled = await createCenter(
    first.auth,
    request
  );

  assert.equal(
    reconciled.confirmado,
    true
  );

  assert.equal(
    reconciled.repetido,
    true
  );

  assert.equal(
    await Centro.countDocuments({
      empresaId: first.empresaId,
      codigo: request.codigo
    }),
    1
  );

  assert.equal(
    await Operacion.countDocuments({
      empresaId: first.empresaId,
      operationId: request.operationId
    }),
    1
  );
});

test("sesion revocada no permite nuevas operaciones", async () => {

  const fixture = await createFixture();

  await Usuario.collection.updateOne(
    { _id: fixture.actorId },
    { $set: { tokenVersion: 1 } }
  );

  await assert.rejects(
    createCenter(
      fixture.auth,
      centerRequest("REVOCADO")
    ),
    /ACTOR_NO_AUTORIZADO/
  );

  assert.equal(
    await Centro.countDocuments({
      empresaId: fixture.empresaId
    }),
    0
  );
});

test("empresa suspendida no permite nuevas operaciones", async () => {

  const fixture = await createFixture();

  await Empresa.collection.updateOne(
    { _id: fixture.empresaId },
    { $set: { estado: "suspendida" } }
  );

  await assert.rejects(
    createCenter(
      fixture.auth,
      centerRequest("SUSPENDIDA")
    ),
    /EMPRESA_NO_AUTORIZADA/
  );
});

test("todos los registros creados tienen evidencia correspondiente", async () => {

  for (const Model of [
    Centro,
    Distribucion
  ]) {

    const records = await Model.find({}).lean();

    for (const record of records) {

      const evidence = await Operacion.findOne({
        empresaId: record.empresaId,
        sedeId: record.sedeId,
        resourceId: record._id,
        revisionPosterior: 0
      }).lean();

      assert.ok(
        evidence,
        "Registro empresarial sin evidencia"
      );
    }
  }
});



/*
 * GRUK V2000-P0-01F.
 * Consultas reales y conciliacion analitica.
 */

const {
  listCenters,
  listDistributions,
  listEligibleExpenses
} = require(
  "../../core/costos/costos.read.service"
);

async function readAll(
  handler,
  auth,
  limit = "2"
) {
  const rows = [];
  let cursor = null;
  const seen = new Set();

  for (let page = 0; page < 100; page++) {
    const query = { limite: limit };

    if (cursor !== null) {
      query.cursor = cursor;
    }

    const response = await handler(
      auth,
      query
    );

    assert.equal(response.ok, true);

    assert.ok(
      response.datos.length <= Number(limit)
    );

    for (const row of response.datos) {
      assert.ok(!seen.has(row.id));
      seen.add(row.id);
      rows.push(row);
    }

    if (!response.paginacion.hayMas) {
      assert.equal(
        response.paginacion.siguienteCursor,
        null
      );

      return rows;
    }

    const next =
      response.paginacion.siguienteCursor;

    assert.ok(next);
    assert.notEqual(next, cursor);

    cursor = next;
  }

  throw Error("PAGINACION_NO_FINALIZADA");
}

test(
  "lectura real de centros empresariales",
  async () => {

    const response = await listCenters(
      first.auth,
      { limite: "100" }
    );

    assert.equal(response.ok, true);

    const rows = response.datos;

    assert.ok(
      rows.some(row => row.codigo === "ADM-01")
    );

    for (const row of rows) {
      assert.equal(row.empresaId, undefined);
      assert.equal(row.sedeId, undefined);
      assert.equal(row.creadoPor, undefined);
    }
  }
);

test(
  "paginacion MongoDB sin duplicados ni omisiones",
  async () => {

    const rows = await readAll(
      listCenters,
      first.auth,
      "1"
    );

    const count = await Centro.countDocuments({
      empresaId: first.empresaId,
      sedeId: first.sedeId
    });

    assert.equal(rows.length, count);

    assert.equal(
      new Set(rows.map(row => row.id)).size,
      count
    );
  }
);

test(
  "lecturas reales aisladas entre empresas",
  async () => {

    const a = await readAll(
      listCenters,
      first.auth
    );

    const b = await readAll(
      listCenters,
      second.auth
    );

    const idsA = new Set(
      a.map(row => row.id)
    );

    for (const row of b) {
      assert.ok(!idsA.has(row.id));
    }
  }
);

test(
  "lectura rechaza sede de otra empresa",
  async () => {

    await assert.rejects(
      listCenters({
        ...first.auth,
        sedeId: second.auth.sedeId
      }),
      /SEDE_NO_AUTORIZADA/
    );
  }
);

test(
  "lectura rechaza sede sin actor autorizado",
  async () => {

    await assert.rejects(
      listDistributions({
        ...first.auth,
        sedeId: String(first.segundaSede)
      }),
      /ACTOR_NO_AUTORIZADO/
    );
  }
);

test(
  "gasto elegible conserva monto exacto",
  async () => {

    const gastoId = await createExpense(
      first,
      1234.56
    );

    const rows = await readAll(
      listEligibleExpenses,
      first.auth
    );

    const row = rows.find(
      item => item.id === String(gastoId)
    );

    assert.ok(row);

    assert.equal(row.monto, "1234.56");

    assert.equal(
      row.precisionAcreditada,
      true
    );

    assert.equal(
      row.disponibleParaNuevaDistribucion,
      true
    );
  }
);

test(
  "gasto ya distribuido no se ofrece como nuevo",
  async () => {

    const gastoId = await createExpense(
      first,
      1000.01
    );

    const distribution =
      await createDistribution(
        first.auth,
        allocationRequest(gastoId)
      );

    const rows = await readAll(
      listEligibleExpenses,
      first.auth
    );

    const row = rows.find(
      item => item.id === String(gastoId)
    );

    assert.ok(row);

    assert.equal(
      row.disponibleParaNuevaDistribucion,
      false
    );

    assert.equal(
      row.distribucionId,
      distribution.resourceId
    );
  }
);

test(
  "consulta acredita distribucion parcial exacta",
  async () => {

    const gastoId = await createExpense(
      first,
      1000.01
    );

    const created =
      await createDistribution(
        first.auth,
        allocationRequest(gastoId, {
          valor: "500.01"
        })
      );

    const rows = await readAll(
      listDistributions,
      first.auth
    );

    const row = rows.find(
      item => item.id === created.resourceId
    );

    assert.ok(row);

    assert.equal(
      row.conciliacion.estadoConciliacion,
      "CONCILIADO"
    );

    assert.equal(
      row.conciliacion.montoDistribuidoVigente,
      "500.01"
    );

    assert.equal(
      row.conciliacion.pendiente,
      "500.00"
    );
  }
);

test(
  "reduccion del gasto invalida distribucion excesiva",
  async () => {

    const gastoId = await createExpense(
      first,
      1000.01
    );

    const created =
      await createDistribution(
        first.auth,
        allocationRequest(gastoId)
      );

    await Gasto.collection.updateOne(
      { _id: gastoId },
      {
        $set: {
          monto: 800.00,
          updatedAt: new Date()
        }
      }
    );

    const rows = await readAll(
      listDistributions,
      first.auth
    );

    const row = rows.find(
      item => item.id === created.resourceId
    );

    assert.ok(row);

    assert.equal(
      row.conciliacion.estadoConciliacion,
      "SOBREASIGNADO"
    );

    assert.equal(
      row.conciliacion.exceso,
      "200.01"
    );

    assert.equal(
      row.conciliacion.acreditado,
      false
    );

    assert.equal(
      row.conciliacion.montoDistribuidoVigente,
      undefined
    );
  }
);

test(
  "aumento del gasto exige nueva conciliacion",
  async () => {

    const gastoId = await createExpense(
      first,
      1000.01
    );

    const created =
      await createDistribution(
        first.auth,
        allocationRequest(gastoId)
      );

    await Gasto.collection.updateOne(
      { _id: gastoId },
      {
        $set: {
          monto: 1500.01,
          updatedAt: new Date()
        }
      }
    );

    const rows = await readAll(
      listDistributions,
      first.auth
    );

    const row = rows.find(
      item => item.id === created.resourceId
    );

    assert.ok(row);

    assert.equal(
      row.conciliacion.estadoConciliacion,
      "DESACTUALIZADO"
    );

    assert.equal(
      row.conciliacion.acreditado,
      false
    );
  }
);

test(
  "gasto anulado no acredita importe analitico vigente",
  async () => {

    const gastoId = await createExpense(
      first,
      1000.01
    );

    const created =
      await createDistribution(
        first.auth,
        allocationRequest(gastoId)
      );

    await Gasto.collection.updateOne(
      { _id: gastoId },
      {
        $set: {
          estado: "anulado",
          updatedAt: new Date()
        }
      }
    );

    const rows = await readAll(
      listDistributions,
      first.auth
    );

    const row = rows.find(
      item => item.id === created.resourceId
    );

    assert.ok(row);

    assert.equal(
      row.conciliacion.estadoConciliacion,
      "ORIGEN_INVALIDO"
    );

    assert.equal(
      row.conciliacion.acreditado,
      false
    );
  }
);

test(
  "consultas no permiten sesiones revocadas",
  async () => {

    const fixture = await createFixture();

    await Usuario.collection.updateOne(
      { _id: fixture.actorId },
      { $set: { tokenVersion: 1 } }
    );

    for (const handler of [
      listCenters,
      listDistributions,
      listEligibleExpenses
    ]) {
      await assert.rejects(
        handler(fixture.auth),
        /ACTOR_NO_AUTORIZADO/
      );
    }
  }
);



/*
 * GRUK V2000-P0-01G-R2.
 */

const {
  reverseDistribution
} = require(
  "../../core/costos/costos.reversal.service"
);

async function reversalFixture() {

  const gastoId =
    await createExpense(first);

  const created =
    await createDistribution(
      first.auth,
      allocationRequest(gastoId)
    );

  return {
    gastoId,
    created,

    request: {

      operationId: uuid(),

      distribucionId:
        created.resourceId,

      revisionEsperada: 0,

      motivo:
        "Correccion analitica autorizada"
    }
  };
}

test("hidratacion MongoDB real conserva campos inmutables", async () => {

  const fixture = await reversalFixture();

  const doc = await Distribucion.findById(
    fixture.created.resourceId
  );

  assert.ok(doc);

  assert.equal(doc.isNew, false);

  assert.equal(doc.moneda, "COP");

  assert.equal(
    doc.naturaleza,
    "DISTRIBUCION_ANALITICA"
  );

  assert.equal(doc.esquemaVersion, 1);

  await doc.validate();

  try {
    doc.moneda = "USD";
  } catch {}

  assert.equal(doc.moneda, "COP");
});

test("reversion real conserva historial monetario", async () => {

  const fixture = await reversalFixture();

  const result = await reverseDistribution(
    first.auth,
    fixture.request
  );

  assert.equal(result.confirmado, true);
  assert.equal(result.revision, 1);

  const row = await Distribucion.findById(
    fixture.created.resourceId
  ).lean();

  assert.equal(row.estado, "REVERSADA");
  assert.equal(row.revision, 1);

  assert.equal(
    row.montoDistribuidoCentavos,
    "100001"
  );

  assert.equal(
    row.lineas[0].montoCentavos,
    "100001"
  );

  const all = await readAll(
    listDistributions,
    first.auth
  );

  const reversed = all.find(
    item => item.id === fixture.created.resourceId
  );

  assert.ok(reversed);

  assert.equal(
    reversed.conciliacion.estadoConciliacion,
    "REVERSADO"
  );

  assert.equal(
    reversed.conciliacion.montoDistribuidoVigente,
    "0.00"
  );
});

test("reversion conserva gasto financiero intacto", async () => {

  const fixture = await reversalFixture();

  const before = await Gasto.findById(
    fixture.gastoId
  ).select("+_grukCostosFence").lean();

  await reverseDistribution(
    first.auth,
    fixture.request
  );

  const after = await Gasto.findById(
    fixture.gastoId
  ).select("+_grukCostosFence").lean();

  assert.deepEqual(after, before);
});

test("reversion enlaza evidencia anterior y nueva", async () => {

  const fixture = await reversalFixture();

  await reverseDistribution(
    first.auth,
    fixture.request
  );

  const records = await Operacion.find({

    empresaId: first.empresaId,

    resourceId:
      fixture.created.resourceId

  })
    .sort({ revisionPosterior: 1 })
    .lean();

  assert.equal(records.length, 2);

  assert.equal(records[1].revisionAnterior, 0);
  assert.equal(records[1].revisionPosterior, 1);

  assert.equal(
    records[1].hashAnterior,
    records[0].hashPosterior
  );

  assert.notEqual(
    records[1].hashPosterior,
    records[0].hashPosterior
  );
});

test("reversion repetida no crea doble evidencia", async () => {

  const fixture = await reversalFixture();

  const original = await reverseDistribution(
    first.auth,
    fixture.request
  );

  const repeated = await reverseDistribution(
    first.auth,
    fixture.request
  );

  assert.equal(repeated.repetido, true);

  assert.equal(
    repeated.resourceId,
    original.resourceId
  );

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      operationId: fixture.request.operationId

    }),
    1
  );
});

test("reversion rechaza UUID reutilizado con otro motivo", async () => {

  const fixture = await reversalFixture();

  await reverseDistribution(
    first.auth,
    fixture.request
  );

  await assert.rejects(
    reverseDistribution(first.auth, {

      ...fixture.request,
      motivo: "Otro motivo diferente"

    }),

    /CONFLICTO_IDEMPOTENCIA/
  );
});

test("reversion rechaza revision desactualizada", async () => {

  const fixture = await reversalFixture();

  await assert.rejects(
    reverseDistribution(first.auth, {

      ...fixture.request,
      revisionEsperada: 8

    }),

    /REVISION_DESACTUALIZADA/
  );

  const row = await Distribucion.findById(
    fixture.created.resourceId
  ).lean();

  assert.equal(row.estado, "COMPLETA");
  assert.equal(row.revision, 0);
});

test("reversion rechaza distribucion de otra empresa", async () => {

  const fixture = await reversalFixture();

  await assert.rejects(
    reverseDistribution(
      second.auth,
      fixture.request
    ),

    /DISTRIBUCION_NO_ENCONTRADA/
  );
});

test("reversion concurrente confirma una unica modificacion", async () => {

  const fixture = await reversalFixture();

  const requests = Array.from(
    { length: 6 },

    () => ({
      ...fixture.request,
      operationId: uuid()
    })
  );

  const outcomes = await Promise.allSettled(
    requests.map(request =>
      reverseDistribution(first.auth, request)
    )
  );

  const confirmed = outcomes.filter(
    item => item.status === "fulfilled"
  );

  assert.equal(
    confirmed.length,

    1,

    JSON.stringify(
      outcomes.map(item =>
        item.status === "rejected"
          ? item.reason?.message
          : "CONFIRMADO"
      )
    )
  );

  const row = await Distribucion.findById(
    fixture.created.resourceId
  ).lean();

  assert.equal(row.estado, "REVERSADA");
  assert.equal(row.revision, 1);

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      resourceId: row._id

    }),
    2
  );
});



/*
 * GRUK V2000-P0-01H.
 */

const {
  updateCenter
} = require(
  "../../core/costos/costos.center.service"
);

async function centerUpdateFixture() {

  const created = await createCenter(
    first.auth,
    {
      operationId: uuid(),

      codigo:
        "ED-" +
        uuid().replace(/-/g, "")
          .slice(0, 20).toUpperCase(),

      nombre: "Administracion original"
    }
  );

  return {

    created,

    request: {

      operationId: uuid(),

      centroId: created.resourceId,

      revisionEsperada: 0,

      nombre: "Gestion Corporativa"

    }
  };
}

test("edicion real conserva codigo e identidad", async () => {

  const fixture = await centerUpdateFixture();

  const before = await Centro.findById(
    fixture.created.resourceId
  ).lean();

  const result = await updateCenter(
    first.auth,
    fixture.request
  );

  const after = await Centro.findById(
    fixture.created.resourceId
  ).lean();

  assert.equal(result.confirmado, true);
  assert.equal(result.revision, 1);
  assert.equal(after.revision, 1);

  assert.equal(
    after.nombre,
    fixture.request.nombre
  );

  assert.equal(after.codigo, before.codigo);
  assert.equal(after.estado, before.estado);

  for (const field of [
    "_id", "empresaId", "sedeId", "creadoPor"
  ]) {

    assert.equal(
      String(after[field]),
      String(before[field])
    );
  }
});

test("edicion enlaza evidencia anterior", async () => {

  const fixture = await centerUpdateFixture();

  await updateCenter(
    first.auth,
    fixture.request
  );

  const records = await Operacion.find({

    empresaId: first.empresaId,
    resourceId: fixture.created.resourceId

  }).sort({
    revisionPosterior: 1
  }).lean();

  assert.equal(records.length, 2);
  assert.equal(records[1].revisionAnterior, 0);
  assert.equal(records[1].revisionPosterior, 1);

  assert.equal(
    records[1].action,
    "CENTRO_ACTUALIZADO"
  );

  assert.equal(
    records[1].hashAnterior,
    records[0].hashPosterior
  );

  assert.notEqual(
    records[1].hashPosterior,
    records[0].hashPosterior
  );
});

test("edicion repetida no duplica evidencia", async () => {

  const fixture = await centerUpdateFixture();

  await updateCenter(
    first.auth,
    fixture.request
  );

  const result = await updateCenter(
    first.auth,
    fixture.request
  );

  assert.equal(result.repetido, true);
  assert.equal(result.revision, 1);

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      operationId: fixture.request.operationId

    }),

    1
  );
});

test("edicion rechaza UUID con contenido diferente", async () => {

  const fixture = await centerUpdateFixture();

  await updateCenter(
    first.auth,
    fixture.request
  );

  await assert.rejects(

    updateCenter(first.auth, {

      ...fixture.request,
      nombre: "Otro nombre"

    }),

    /CONFLICTO_IDEMPOTENCIA/
  );
});

test("edicion rechaza revision anterior", async () => {

  const fixture = await centerUpdateFixture();

  await updateCenter(
    first.auth,
    fixture.request
  );

  await assert.rejects(

    updateCenter(first.auth, {

      ...fixture.request,

      operationId: uuid(),
      nombre: "Nueva denominacion"

    }),

    /REVISION_DESACTUALIZADA/
  );
});

test("edicion rechaza centros de otra empresa", async () => {

  const fixture = await centerUpdateFixture();

  await assert.rejects(

    updateCenter(
      second.auth,
      fixture.request
    ),

    /CENTRO_NO_ENCONTRADO/
  );
});

test("edicion concurrente acredita un unico cambio", async () => {

  const fixture = await centerUpdateFixture();

  const outcomes = await Promise.allSettled(

    Array.from({ length: 6 }, (_, index) =>

      updateCenter(first.auth, {

        ...fixture.request,
        operationId: uuid(),
        nombre: "Centro actualizado " + index

      })
    )
  );

  assert.equal(

    outcomes.filter(
      row => row.status === "fulfilled"
    ).length,

    1,

    JSON.stringify(
      outcomes.map(row =>
        row.status === "rejected"
          ? row.reason?.message
          : "CONFIRMADO"
      )
    )
  );

  const center = await Centro.findById(
    fixture.created.resourceId
  ).lean();

  assert.equal(center.revision, 1);

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      resourceId: center._id

    }),

    2
  );
});

test("edicion no altera distribuciones historicas", async () => {

  const fixture = await centerUpdateFixture();

  const center = await Centro.findById(
    fixture.created.resourceId
  ).lean();

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const distribution = await createDistribution(

    first.auth,

    allocationRequest(gastoId, {

      departamento: center.codigo

    })
  );

  const before = await Distribucion.findById(
    distribution.resourceId
  ).lean();

  assert.equal(
    String(before.lineas[0].centroId),
    String(center._id)
  );

  assert.equal(
    before.lineas[0].nombreCentro,
    center.nombre
  );

  await updateCenter(
    first.auth,
    fixture.request
  );

  const after = await Distribucion.findById(
    distribution.resourceId
  ).lean();

  assert.deepEqual(after, before);
});

test("edicion sin cambios no incrementa revision", async () => {

  const fixture = await centerUpdateFixture();

  await assert.rejects(

    updateCenter(first.auth, {

      ...fixture.request,
      nombre: "Administracion original"

    }),

    /CENTRO_SIN_CAMBIOS/
  );

  const center = await Centro.findById(
    fixture.created.resourceId
  ).lean();

  assert.equal(center.revision, 0);
});



/*
 * GRUK V2000-P0-01I-R1.
 * Archivado real y concurrencia empresarial.
 */

const {
  archiveCenter
} = require(
  "../../core/costos/costos.center.archive"
);

async function archiveFixture() {

  const created = await createCenter(
    first.auth,
    {
      operationId: uuid(),

      codigo:
        "AR-" +
        uuid().replace(/-/g, "")
          .slice(0, 20).toUpperCase(),

      nombre: "Centro para archivado"
    }
  );

  const center = await Centro.findById(
    created.resourceId
  ).lean();

  return {

    center,
    created,

    request: {

      operationId: uuid(),

      centroId: created.resourceId,

      revisionEsperada: 0,

      motivo:
        "Departamento fuera de operacion"
    }
  };
}

test("archivado real conserva identidad y evidencia", async () => {

  const f = await archiveFixture();

  const result = await archiveCenter(
    first.auth,
    f.request
  );

  assert.equal(result.confirmado, true);
  assert.equal(result.revision, 1);

  const after = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(after.estado, "ARCHIVADO");
  assert.equal(after.revision, 1);
  assert.equal(after.codigo, f.center.codigo);
  assert.equal(after.nombre, f.center.nombre);

  assert.equal(
    String(after.empresaId),
    String(f.center.empresaId)
  );

  assert.equal(
    String(after.sedeId),
    String(f.center.sedeId)
  );

  assert.ok(
    after.archivadoAt instanceof Date
  );

  const evidence = await Operacion.find({

    empresaId: first.empresaId,
    resourceId: f.center._id

  }).sort({
    revisionPosterior: 1
  }).lean();

  assert.equal(evidence.length, 2);

  assert.equal(
    evidence[1].action,
    "CENTRO_ARCHIVADO"
  );

  assert.equal(
    evidence[1].hashAnterior,
    evidence[0].hashPosterior
  );
});

test("archivado repetido no duplica evidencia", async () => {

  const f = await archiveFixture();

  await archiveCenter(first.auth, f.request);

  const replay = await archiveCenter(
    first.auth,
    f.request
  );

  assert.equal(replay.repetido, true);
  assert.equal(replay.revision, 1);

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      operationId: f.request.operationId

    }),
    1
  );
});

test("archivado rechaza cambios en UUID existente", async () => {

  const f = await archiveFixture();

  await archiveCenter(first.auth, f.request);

  await assert.rejects(

    archiveCenter(first.auth, {

      ...f.request,
      motivo: "Justificacion diferente"

    }),

    /CONFLICTO_IDEMPOTENCIA/
  );
});

test("archivado rechaza centros de otra empresa", async () => {

  const f = await archiveFixture();

  await assert.rejects(

    archiveCenter(second.auth, f.request),

    /CENTRO_NO_ENCONTRADO/
  );

  const after = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(after.estado, "ACTIVO");
  assert.equal(after.revision, 0);
});

test("archivado bloquea centros con distribuciones activas", async () => {

  const f = await archiveFixture();

  const gastoId = await createExpense(
    first,
    1000.01
  );

  await createDistribution(

    first.auth,

    allocationRequest(gastoId, {
      departamento: f.center.codigo
    })
  );

  await assert.rejects(

    archiveCenter(first.auth, f.request),

    /CENTRO_CON_DISTRIBUCIONES_ACTIVAS/
  );

  const after = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(after.estado, "ACTIVO");
  assert.equal(after.revision, 0);

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      resourceId: f.center._id

    }),
    1
  );
});

test("centro archivado rechaza nuevas distribuciones", async () => {

  const f = await archiveFixture();

  await archiveCenter(first.auth, f.request);

  const gastoId = await createExpense(
    first,
    1000.01
  );

  await assert.rejects(
    createDistribution(

      first.auth,

      allocationRequest(gastoId, {
        departamento: f.center.codigo
      })
    )
  );

  assert.equal(
    await Distribucion.countDocuments({

      empresaId: first.empresaId,
      gastoId

    }),
    0
  );
});

test("archivado conserva distribuciones reversadas", async () => {

  const f = await archiveFixture();

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const distribution = await createDistribution(

    first.auth,

    allocationRequest(gastoId, {
      departamento: f.center.codigo
    })
  );

  await reverseDistribution(
    first.auth,
    {

      operationId: uuid(),
      distribucionId: distribution.resourceId,
      revisionEsperada: 0,
      motivo: "Reversion analitica autorizada"

    }
  );

  const before = await Distribucion.findById(
    distribution.resourceId
  ).lean();

  await archiveCenter(first.auth, f.request);

  const after = await Distribucion.findById(
    distribution.resourceId
  ).lean();

  assert.deepEqual(after, before);

  const center = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(center.estado, "ARCHIVADO");
});

test("archivado y distribucion concurrentes son excluyentes", async () => {

  for (let attempt = 0; attempt < 8; attempt++) {

    const f = await archiveFixture();

    const gastoId = await createExpense(
      first,
      1000.01
    );

    const request = allocationRequest(
      gastoId,
      {
        departamento: f.center.codigo
      }
    );

    const archive = () =>
      archiveCenter(first.auth, f.request);

    const allocate = () =>
      createDistribution(first.auth, request);

    const operations = attempt % 2 === 0
      ? [archive, allocate]
      : [allocate, archive];

    const results = await Promise.allSettled(
      operations.map(operation => operation())
    );

    const confirmed = results.filter(
      item => item.status === "fulfilled"
    );

    assert.equal(
      confirmed.length,
      1,
      JSON.stringify(
        results.map(item =>
          item.status === "fulfilled"
            ? "CONFIRMADO"
            : item.reason?.message
        )
      )
    );

    const center = await Centro.findById(
      f.center._id
    ).lean();

    const distributions =
      await Distribucion.countDocuments({

        empresaId: first.empresaId,
        sedeId: first.sedeId,
        "lineas.centroId": f.center._id,

        estado: {
          $in: ["BORRADOR", "PARCIAL", "COMPLETA"]
        }

      });

    if (center.estado === "ARCHIVADO") {

      assert.equal(distributions, 0);

    } else {

      assert.equal(center.estado, "ACTIVO");
      assert.equal(distributions, 1);
    }
  }
});

test("edicion rechaza centro archivado", async () => {

  const f = await archiveFixture();

  await archiveCenter(first.auth, f.request);

  await assert.rejects(

    updateCenter(first.auth, {

      operationId: uuid(),
      centroId: f.created.resourceId,
      revisionEsperada: 1,
      nombre: "Cambio no permitido"

    }),

    /CENTRO_NO_ACTIVO/
  );
});

test("archivado concurrente confirma una sola operacion", async () => {

  const f = await archiveFixture();

  const results = await Promise.allSettled(

    Array.from({ length: 6 }, () =>

      archiveCenter(first.auth, {

        ...f.request,
        operationId: uuid()

      })
    )
  );

  assert.equal(
    results.filter(
      item => item.status === "fulfilled"
    ).length,

    1
  );

  const center = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(center.estado, "ARCHIVADO");
  assert.equal(center.revision, 1);

  assert.equal(
    await Operacion.countDocuments({

      empresaId: first.empresaId,
      resourceId: f.center._id

    }),

    2
  );
});



/*
 * GRUK V2000-P0-01I-R2.
 * Trazabilidad persistente del archivado.
 */

test("archivado conserva motivo consultable", async () => {

  const f = await archiveFixture();

  const request = {
    ...f.request,
    motivo: "Departamento integrado a operaciones"
  };

  await archiveCenter(first.auth, request);

  const saved = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(
    saved.motivoArchivado,
    request.motivo
  );

  assert.equal(
    String(saved.archivadoPor),
    String(first.auth.usuarioId)
  );

  assert.ok(saved.archivadoAt instanceof Date);

  const rows = await readAll(
    listCenters,
    first.auth
  );

  const row = rows.find(
    item => item.id === String(f.center._id)
  );

  assert.ok(row);

  assert.equal(
    row.motivoArchivado,
    request.motivo
  );

  assert.equal(
    row.archivadoPor,
    String(first.auth.usuarioId)
  );

  assert.ok(row.archivadoAt instanceof Date);
});

test("reintento de archivado conserva motivo original", async () => {

  const f = await archiveFixture();

  await archiveCenter(first.auth, f.request);
  await archiveCenter(first.auth, f.request);

  const saved = await Centro.findById(
    f.center._id
  ).lean();

  assert.equal(
    saved.motivoArchivado,
    f.request.motivo
  );

  assert.equal(saved.revision, 1);

  await assert.rejects(
    archiveCenter(first.auth, {
      ...f.request,
      motivo: "Motivo adulterado"
    }),
    /CONFLICTO_IDEMPOTENCIA/
  );

  const after = await Centro.findById(
    f.center._id
  ).lean();

  assert.deepEqual(after, saved);
});

test("centro activo no inventa motivo de archivado", async () => {

  const f = await archiveFixture();

  const rows = await readAll(
    listCenters,
    first.auth
  );

  const row = rows.find(
    item => item.id === String(f.center._id)
  );

  assert.ok(row);
  assert.equal(row.estado, "ACTIVO");
  assert.equal(row.motivoArchivado, null);
  assert.equal(row.archivadoAt, null);
  assert.equal(row.archivadoPor, null);
});



/*
 * GRUK V2000-P0-01J.
 */

const {
  redistribute
} = require(
  "../../core/costos/costos.redistribution.service"
);

async function redistributionFixture() {

  const f = await reversalFixture();

  const center = await centerUpdateFixture();

  const row = await Centro.findById(
    center.created.resourceId
  ).lean();

  return {

    ...f,

    center: row,

    redistribution: {

      operationId: uuid(),
      distribucionId: f.created.resourceId,
      revisionEsperada: 0,
      motivo: "Redistribucion empresarial",

      lineas: [{
        codigo: row.codigo,
        valor: "600.01",
        observacion: "Asignacion corregida"
      }]
    }
  };
}

test("redistribucion real conserva gasto e historial", async () => {

  const f = await redistributionFixture();

  const expenseBefore = await Gasto.findById(
    f.gastoId
  ).select("+_grukCostosFence").lean();

  const original = await Distribucion.findById(
    f.created.resourceId
  ).lean();

  const result = await redistribute(
    first.auth,
    f.redistribution
  );

  assert.equal(result.confirmado, true);
  assert.equal(result.revision, 1);

  const current = await Distribucion.findById(
    f.created.resourceId
  ).lean();

  assert.equal(current.estado, "PARCIAL");

  assert.equal(
    current.montoDistribuidoCentavos,
    "60001"
  );

  assert.equal(
    current.montoOrigenCentavos,
    original.montoOrigenCentavos
  );

  assert.equal(
    String(current.lineas[0].centroId),
    String(f.center._id)
  );

  const expenseAfter = await Gasto.findById(
    f.gastoId
  ).select("+_grukCostosFence").lean();

  assert.deepEqual(
    financialExpenseSnapshot(expenseAfter),
    financialExpenseSnapshot(expenseBefore)
  );

  assert.equal(
    expenseAfter._grukCostosFence,
    (expenseBefore._grukCostosFence ?? 0) + 1
  );

  const history = await Centro.db.db
    .collection("gruk_costos_historial_redistribucion")
    .findOne({
      operationId: f.redistribution.operationId
    });

  assert.ok(history);

  assert.equal(
    history.anterior.montoDistribuidoCentavos,
    original.montoDistribuidoCentavos
  );

  assert.equal(
    history.posterior.montoDistribuidoCentavos,
    "60001"
  );

  assert.equal(
    history.motivo,
    f.redistribution.motivo
  );
});

test("redistribucion rechaza sobreasignacion", async () => {

  const f = await redistributionFixture();

  await assert.rejects(

    redistribute(first.auth, {

      ...f.redistribution,

      lineas: [{
        ...f.redistribution.lineas[0],
        valor: "1000.02"
      }]

    }),

    /SOBREASIGNACION/
  );

  const after = await Distribucion.findById(
    f.created.resourceId
  ).lean();

  assert.equal(after.revision, 0);
});

test("redistribucion repetida conserva una sola evidencia", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  const replay = await redistribute(
    first.auth,
    f.redistribution
  );

  assert.equal(replay.repetido, true);
  assert.equal(replay.revision, 1);

  assert.equal(

    await Operacion.countDocuments({
      empresaId: first.empresaId,
      operationId: f.redistribution.operationId
    }),

    1
  );

  assert.equal(

    await Centro.db.db
      .collection("gruk_costos_historial_redistribucion")
      .countDocuments({
        operationId: f.redistribution.operationId
      }),

    1
  );
});

test("redistribucion rechaza otra empresa", async () => {

  const f = await redistributionFixture();

  await assert.rejects(

    redistribute(second.auth, f.redistribution),

    /DISTRIBUCION_NO_ENCONTRADA/
  );
});

test("redistribucion rechaza centro archivado", async () => {

  const f = await redistributionFixture();

  await archiveCenter(first.auth, {

    operationId: uuid(),
    centroId: String(f.center._id),
    revisionEsperada: 0,
    motivo: "Centro fuera de operacion"

  });

  await assert.rejects(

    redistribute(first.auth, f.redistribution),

    /CENTRO_NO_ACREDITADO/
  );
});

test("redistribucion rechaza gasto anulado", async () => {

  const f = await redistributionFixture();

  await Gasto.collection.updateOne({

    _id: f.gastoId

  }, {

    $set: {
      estado: "anulado",
      updatedAt: new Date()
    }

  });

  await assert.rejects(

    redistribute(first.auth, f.redistribution),

    /ORIGEN_NO_CONCILIADO/
  );
});

test("redistribucion concurrente conserva revision unica", async () => {

  const f = await redistributionFixture();

  const results = await Promise.allSettled(

    Array.from({ length: 6 }, (_, index) =>

      redistribute(first.auth, {

        ...f.redistribution,
        operationId: uuid(),
        motivo: "Redistribucion concurrente " + index

      })
    )
  );

  assert.equal(

    results.filter(
      item => item.status === "fulfilled"
    ).length,

    1,

    JSON.stringify(
      results.map(item =>
        item.status === "fulfilled"
          ? "CONFIRMADO"
          : item.reason?.message
      )
    )
  );

  const after = await Distribucion.findById(
    f.created.resourceId
  ).lean();

  assert.equal(after.revision, 1);
});



/*
 * GRUK V2000-P0-01K-R1
 */

const {
  guardExpense
} = require(
  "../../core/costos/costos.expense.guard"
);

function financialExpenseSnapshot(row) {

  const {
    _grukCostosFence,
    ...financial
  } = row;

  return financial;
}

test("guardia conserva campos financieros originales", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const before = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  await createDistribution(
    first.auth,
    allocationRequest(gastoId)
  );

  const after = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  assert.equal(

    after._grukCostosFence,

    (before._grukCostosFence ?? 0) + 1
  );

  assert.deepEqual(

    financialExpenseSnapshot(after),

    financialExpenseSnapshot(before)
  );
});

test("guardia rechaza lectura financiera obsoleta", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const original = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  const update = await Gasto.collection.updateOne(

    { _id: gastoId },

    {
      $set: {
        monto: 500,
        updatedAt: new Date(
          original.updatedAt.getTime() + 1000
        )
      }
    }
  );

  assert.equal(update.modifiedCount, 1);

  const session = await Gasto.db.startSession();

  try {

    await assert.rejects(

      session.withTransaction(async () => {

        await guardExpense(
          first.auth,
          original,
          session
        );
      }),

      /ORIGEN_MODIFICADO/
    );

  } finally {

    await session.endSession();
  }
});

test("guardia revierte contador al abortar transaccion", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const before = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  const session = await Gasto.db.startSession();

  try {

    await assert.rejects(

      session.withTransaction(async () => {

        await guardExpense(
          first.auth,
          before,
          session
        );

        throw Error("GRUK_ABORTO_CONTROLADO");
      }),

      /GRUK_ABORTO_CONTROLADO/
    );

  } finally {

    await session.endSession();
  }

  const after = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  assert.deepEqual(after, before);
});

test("guardia detecta conflicto real de escritura", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const session = await Gasto.db.startSession();

  try {

    session.startTransaction({
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" }
    });

    const original = await Gasto.findById(
      gastoId
    ).session(session).select("+_grukCostosFence").lean();

    const update = await Gasto.collection.updateOne(

      { _id: gastoId },

      {
        $set: {
          monto: 700.01,
          updatedAt: new Date(
            original.updatedAt.getTime() + 1000
          )
        }
      }
    );

    assert.equal(update.modifiedCount, 1);

    await assert.rejects(

      guardExpense(
        first.auth,
        original,
        session
      ),

      error =>
        error?.code === 112 ||
        error?.hasErrorLabel?.(
          "TransientTransactionError"
        ) === true
    );

  } finally {

    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    await session.endSession();
  }

  const after = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  assert.equal(after.monto, 700.01);
  assert.equal(after._grukCostosFence ?? 0, 0);
});

test("redistribucion incrementa contador una sola vez", async () => {

  const f = await redistributionFixture();

  const before = await Gasto.findById(
    f.gastoId
  ).select("+_grukCostosFence").lean();

  await redistribute(
    first.auth,
    f.redistribution
  );

  await redistribute(
    first.auth,
    f.redistribution
  );

  const after = await Gasto.findById(
    f.gastoId
  ).select("+_grukCostosFence").lean();

  assert.equal(

    after._grukCostosFence,

    (before._grukCostosFence ?? 0) + 1
  );

  assert.deepEqual(

    financialExpenseSnapshot(after),

    financialExpenseSnapshot(before)
  );
});

test("gasto modificado posteriormente pierde acreditacion", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  const created = await createDistribution(

    first.auth,

    allocationRequest(gastoId)
  );

  const expense = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  const update = await Gasto.collection.updateOne(

    { _id: gastoId },

    {
      $set: {
        monto: 500,
        updatedAt: new Date(
          expense.updatedAt.getTime() + 1000
        )
      }
    }
  );

  assert.equal(update.modifiedCount, 1);

  const rows = await readAll(
    listDistributions,
    first.auth
  );

  const row = rows.find(
    item => item.id === created.resourceId
  );

  assert.ok(row);

  assert.equal(
    row.conciliacion.acreditado,
    false
  );

  assert.equal(

    row.conciliacion.estadoConciliacion,

    "SOBREASIGNADO"
  );
});



/*
 * GRUK V2000-P0-01N
 */

const httpExpress = require("express");
const httpJwt = require("jsonwebtoken");

async function withAuthenticatedCostServer(callback) {

  assert.equal(process.env.NODE_ENV, "test");

  assert.match(
    mongoose.connection.name,
    /^gruk_costos_test_[a-f0-9]{32}$/
  );

  const oldSecret = process.env.JWT_SECRET;

  process.env.JWT_SECRET =
    crypto.randomBytes(64).toString("hex");

  let server;

  function token(auth, overrides = {}, options = {}) {

    return httpJwt.sign({

      sub: auth.usuarioId,

      empresaId: auth.empresaId,

      sedeId: auth.sedeId,

      restaurantId:
        auth.restaurantId ?? null,

      rol: auth.rol,

      identityType: auth.identityType,

      tokenVersion: auth.tokenVersion,

      ...overrides

    }, process.env.JWT_SECRET, {

      algorithm: "HS256",

      expiresIn: "5m",

      ...options

    });
  }

  try {

    const app = httpExpress();

    app.use(

      "/api/costos",

      require(
        "../../routes/costos-empresarial"
      )
    );

    app.use(

      "/api/costos",

      require(
        "../../routes/costos-empresarial-write"
      )
    );

    app.use((req, res) => {

      res.status(404).json({
        ok: false
      });
    });

    server = await new Promise(
      (resolve, reject) => {

        const listener = app.listen(

          0,

          "127.0.0.1",

          () => resolve(listener)
        );

        listener.once("error", reject);
      }
    );

    async function request(
      method,
      path,
      bearer,
      payload
    ) {

      const response = await fetch(

        "http://127.0.0.1:" +
        server.address().port +
        "/api/costos" + path,

        {

          method,

          signal:
            AbortSignal.timeout(10000),

          headers: {

            Authorization:
              "Bearer " + bearer,

            "Content-Type":
              "application/json"

          },

          ...(payload === undefined
            ? {}
            : {
                body: JSON.stringify(payload)
              })
        }
      );

      assert.equal(

        response.headers.get("cache-control"),

        "private, no-store"
      );

      const text = await response.text();

      let body;

      try {

        body = JSON.parse(text);

      } catch {

        body = {
          respuestaNoJson: true
        };
      }

      return {
        status: response.status,
        body
      };
    }

    await callback({ token, request });

  } finally {

    if (server) {

      await new Promise(resolve => {

        server.close(resolve);
        server.closeAllConnections?.();
      });
    }

    if (oldSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = oldSecret;
    }
  }
}

function assertHttpStatus(result, expected) {

  assert.equal(

    result.status,

    expected,

    JSON.stringify(result.body)
  );
}

test("contador privado no aparece en lectura normal", async () => {

  const gastoId = await createExpense(
    first,
    1000.01
  );

  await createDistribution(

    first.auth,

    allocationRequest(gastoId)
  );

  const publicRow = await Gasto.findById(
    gastoId
  ).lean();

  assert.equal(
    Object.hasOwn(publicRow, "_grukCostosFence"),
    false
  );

  const internal = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence").lean();

  assert.equal(
    internal._grukCostosFence,
    1
  );

  const doc = await Gasto.findById(
    gastoId
  ).select("+_grukCostosFence");

  assert.equal(
    Object.hasOwn(doc.toJSON(), "_grukCostosFence"),
    false
  );
});

test("HTTP autenticado ejecuta nueve operaciones empresariales", async () => {

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const bearer = token(first.auth);

      const centerPayload = {

        operationId: uuid(),

        codigo:
          "HTTP-" +
          uuid().replace(/-/g, "")
            .slice(0, 16).toUpperCase(),

        nombre: "Centro HTTP"

      };

      const created = await request(

        "POST", "/centros",
        bearer, centerPayload
      );

      assertHttpStatus(created, 201);

      assert.equal(
        created.body.confirmado,
        true
      );

      const centerId =
        created.body.resourceId;

      const replay = await request(

        "POST", "/centros",
        bearer, centerPayload
      );

      assertHttpStatus(replay, 200);
      assert.equal(replay.body.repetido, true);

      const updated = await request(

        "PATCH", "/centros", bearer,

        {
          operationId: uuid(),
          centroId: centerId,
          revisionEsperada: 0,
          nombre: "Centro HTTP editado"
        }
      );

      assertHttpStatus(updated, 200);
      assert.equal(updated.body.revision, 1);

      const centers = await request(

        "GET", "/centros", bearer
      );

      assertHttpStatus(centers, 200);

      assert.ok(
        Array.isArray(centers.body.datos)
      );

      const gastoId = await createExpense(
        first,
        1000.01
      );

      const eligible = await request(

        "GET",
        "/gastos-elegibles",
        bearer
      );

      assertHttpStatus(eligible, 200);

      const distribution = await request(

        "POST",

        "/distribuciones",

        bearer,

        allocationRequest(gastoId, {

          departamento: centerPayload.codigo

        })
      );

      assertHttpStatus(distribution, 201);

      const distributionId =
        distribution.body.resourceId;

      const redistributed = await request(

        "PATCH",

        "/distribuciones",

        bearer,

        {

          operationId: uuid(),

          distribucionId: distributionId,

          revisionEsperada: 0,

          motivo: "Redistribucion HTTP real",

          lineas: [{

            codigo: centerPayload.codigo,

            valor: "500.01",

            observacion: ""

          }]
        }
      );

      assertHttpStatus(redistributed, 200);

      assert.equal(
        redistributed.body.revision,
        1
      );

      const distributions = await request(

        "GET",

        "/distribuciones",

        bearer
      );

      assertHttpStatus(distributions, 200);

      const reversed = await request(

        "POST",

        "/distribuciones/reversion",

        bearer,

        {

          operationId: uuid(),

          distribucionId: distributionId,

          revisionEsperada: 1,

          motivo: "Reversion HTTP acreditada"

        }
      );

      assertHttpStatus(reversed, 200);

      assert.equal(
        reversed.body.revision,
        2
      );

      const archived = await request(

        "POST",

        "/centros/archivo",

        bearer,

        {

          operationId: uuid(),

          centroId: centerId,

          revisionEsperada: 1,

          motivo: "Archivado HTTP acreditado"

        }
      );

      assertHttpStatus(archived, 200);

      const finalCenter = await Centro.findById(
        centerId
      ).lean();

      const finalDistribution =
        await Distribucion.findById(
          distributionId
        ).lean();

      assert.equal(
        finalCenter.estado,
        "ARCHIVADO"
      );

      assert.equal(
        finalDistribution.estado,
        "REVERSADA"
      );

      const originalExpense =
        await Gasto.findById(gastoId).lean();

      assert.equal(
        originalExpense.monto,
        1000.01
      );
    }
  );
});

test("HTTP rechaza JWT con firma alterada", async () => {

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const signed = token(first.auth);
      const parts = signed.split(".");

      parts[2] = (

        parts[2][0] === "a"
          ? "b"
          : "a"

      ) + parts[2].slice(1);

      const result = await request(

        "GET",

        "/centros",

        parts.join(".")
      );

      assertHttpStatus(result, 401);
    }
  );
});

test("HTTP rechaza JWT vencido", async () => {

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const expired = token(

        first.auth,

        {},

        { expiresIn: -60 }
      );

      const result = await request(

        "GET",

        "/centros",

        expired
      );

      assertHttpStatus(result, 401);
    }
  );
});

test("HTTP impide suplantar empresa mediante body", async () => {

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const result = await request(

        "POST",

        "/centros",

        token(first.auth),

        {

          operationId: uuid(),

          codigo: "HTTP-TENANT-BLOCK",

          nombre: "Solicitud no autorizada",

          empresaId: second.auth.empresaId

        }
      );

      assertHttpStatus(result, 400);
    }
  );
});

test("HTTP impide modificar centro de otra empresa", async () => {

  const f = await centerUpdateFixture();

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const result = await request(

        "PATCH",

        "/centros",

        token(second.auth),

        f.request
      );

      assertHttpStatus(result, 404);
    }
  );
});

test("HTTP rechaza sesion revocada en persistencia", async () => {

  const fixture = await createFixture();

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const bearer = token(fixture.auth);

      await Usuario.collection.updateOne(

        { _id: fixture.actorId },

        {
          $inc: { tokenVersion: 1 }
        }
      );

      const result = await request(

        "GET",

        "/centros",

        bearer
      );

      assert.ok(

        [401, 403].includes(result.status),

        JSON.stringify(result.body)
      );
    }
  );
});



/*
 * GRUK V2000-P0-01O.
 */

const {
  actualizarEstadoPagoGasto
} = require(
  "../../core/gastos/gastos.service"
);

async function paymentChange(gastoId, estadoPago) {

  return actualizarEstadoPagoGasto({

    gastoId,

    empresaId: first.empresaId,

    sedeId: first.sedeId,

    estadoPago

  });
}

async function paymentDistribution(gastoId) {

  const created = await createDistribution(

    first.auth,

    allocationRequest(gastoId)

  );

  return created.resourceId;
}

async function paymentReadDistribution(id) {

  const rows = await readAll(

    listDistributions,

    first.auth
  );

  const row = rows.find(

    item => item.id === String(id)

  );

  assert.ok(row);

  return row;
}

test("pago posterior conserva conciliacion analitica", async () => {

  const gastoId = await createExpense(

    first,

    1000.01
  );

  const id = await paymentDistribution(
    gastoId
  );

  const before = await Gasto.findById(
    gastoId
  ).lean();

  const distributionBefore =
    await Distribucion.findById(id).lean();

  await paymentChange(
    gastoId,
    "pagado"
  );

  const after = await Gasto.findById(
    gastoId
  ).lean();

  assert.equal(after.estadoPago, "pagado");

  assert.equal(after.monto, before.monto);

  assert.ok(
    after.updatedAt > before.updatedAt
  );

  const row =
    await paymentReadDistribution(id);

  assert.equal(

    row.conciliacion.estadoConciliacion,

    "CONCILIADO"
  );

  assert.deepEqual(

    await Distribucion.findById(id).lean(),

    distributionBefore
  );
});

test("pagos consecutivos conservan conciliacion", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  const id = await paymentDistribution(
    gastoId
  );

  await paymentChange(
    gastoId, "pendiente"
  );

  await paymentChange(
    gastoId, "pagado"
  );

  const row =
    await paymentReadDistribution(id);

  assert.equal(

    row.conciliacion.acreditado,

    true
  );
});

test("pago repetido no altera version", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  await paymentChange(
    gastoId, "pagado"
  );

  const before = await Gasto.findById(

    gastoId

  ).select(
    "+_grukCostosVersionPago"
  ).lean();

  await paymentChange(
    gastoId, "pagado"
  );

  const after = await Gasto.findById(

    gastoId

  ).select(
    "+_grukCostosVersionPago"
  ).lean();

  assert.deepEqual(after, before);
});

test("distribucion nueva admite gasto previamente pagado", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  await paymentChange(
    gastoId, "pagado"
  );

  const id = await paymentDistribution(
    gastoId
  );

  const row =
    await paymentReadDistribution(id);

  assert.equal(

    row.conciliacion.estadoConciliacion,

    "CONCILIADO"
  );
});

test("redistribucion funciona despues de cambiar pago", async () => {

  const f = await redistributionFixture();

  await paymentChange(
    f.gastoId, "pagado"
  );

  const result = await redistribute(

    first.auth,

    f.redistribution
  );

  assert.equal(
    result.confirmado,
    true
  );

  assert.equal(
    result.revision,
    1
  );
});

test("cambio externo posterior a pago pierde acreditacion", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  const id = await paymentDistribution(
    gastoId
  );

  await paymentChange(
    gastoId, "pagado"
  );

  const expense =
    await Gasto.findById(gastoId).lean();

  await Gasto.collection.updateOne(

    { _id: gastoId },

    {

      $set: {

        concepto: "Modificacion externa",

        updatedAt: new Date(

          expense.updatedAt.getTime() + 1000

        )
      }
    }
  );

  const row =
    await paymentReadDistribution(id);

  assert.equal(

    row.conciliacion.estadoConciliacion,

    "DESACTUALIZADO"
  );
});

test("pago no oculta sobreasignacion posterior", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  const id = await paymentDistribution(
    gastoId
  );

  await paymentChange(
    gastoId, "pagado"
  );

  await Gasto.collection.updateOne(

    { _id: gastoId },

    { $set: { monto: 500 } }
  );

  const row =
    await paymentReadDistribution(id);

  assert.equal(

    row.conciliacion.estadoConciliacion,

    "SOBREASIGNADO"
  );
});

test("pago no oculta anulacion del gasto", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  const id = await paymentDistribution(
    gastoId
  );

  await paymentChange(
    gastoId, "pagado"
  );

  await Gasto.collection.updateOne(

    { _id: gastoId },

    { $set: { estado: "anulado" } }
  );

  const row =
    await paymentReadDistribution(id);

  assert.equal(

    row.conciliacion.estadoConciliacion,

    "ORIGEN_INVALIDO"
  );
});

test("marcador de pago no se expone en consulta normal", async () => {

  const gastoId = await createExpense(
    first, 1000.01
  );

  await paymentChange(
    gastoId, "pagado"
  );

  const row = await Gasto.findById(
    gastoId
  ).lean();

  assert.equal(

    Object.hasOwn(
      row,
      "_grukCostosVersionPago"
    ),

    false
  );

  const internal = await Gasto.findById(

    gastoId

  ).select(
    "+_grukCostosVersionPago"
  );

  assert.ok(

    internal.get("_grukCostosVersionPago")
  );

  assert.equal(

    Object.hasOwn(

      internal.toJSON(),

      "_grukCostosVersionPago"
    ),

    false
  );
});



/*
 * GRUK V2000-P0-01P.
 */

const {
  listHistory
} = require(
  "../../core/costos/costos.history.service"
);



/*
 * GRUK V2000-P0-01Q.
 */

const {

  HISTORY_INDEX,

  assertHistoryIndex,

  assertCostInfrastructure,

  provisionIsolatedCostIndexes

} = require(
  "../../core/costos/costos.provision"
);

test("infraestructura real exige indice de historial", async () => {

  await assert.rejects(

    assertHistoryIndex(),

    /HISTORIAL_INDICE_NO_ACREDITADO/
  );
});

test("provision aislada instala indices sin destruir datos", async () => {

  const collection = Centro.db.db.collection(
    "gruk_costos_historial_redistribucion"
  );

  const countBefore =
    await collection.countDocuments();

  const result =
    await provisionIsolatedCostIndexes();

  assert.equal(
    result.indicesVerificados,
    true
  );

  assert.equal(
    await assertCostInfrastructure(),
    true
  );

  const indexes =
    await collection.listIndexes().toArray();

  assert.ok(

    indexes.some(
      row => row.name === HISTORY_INDEX
    )
  );

  assert.equal(

    await collection.countDocuments(),

    countBefore
  );
});

test("provision aislada es repetible", async () => {

  const firstResult =
    await provisionIsolatedCostIndexes();

  const secondResult =
    await provisionIsolatedCostIndexes();

  assert.deepEqual(
    firstResult,
    secondResult
  );
});

test("provision rechaza ausencia de autorizacion aislada", async () => {

  const key =
    "GRUK_ISOLATED_TEST_CONFIRMATION";

  const previous = process.env[key];

  try {

    delete process.env[key];

    await assert.rejects(

      provisionIsolatedCostIndexes(),

      /PROVISION_NO_AUTORIZADA/
    );

  } finally {

    if (previous === undefined) {

      delete process.env[key];

    } else {

      process.env[key] = previous;

    }
  }
});


test("historial real conserva asignaciones y motivo", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  const result = await listHistory(first.auth, {

    distribucionId: f.created.resourceId

  });

  assert.equal(result.ok, true);
  assert.equal(result.datos.length, 1);

  const row = result.datos[0];

  assert.equal(
    row.anterior.revision, 0
  );

  assert.equal(
    row.posterior.revision, 1
  );

  assert.equal(
    row.posterior.montoDistribuidoCentavos,
    "60001"
  );

  assert.equal(
    row.motivo,
    f.redistribution.motivo
  );

  assert.equal(
    row.integridadSnapshotVerificada,
    true
  );
});

test("historial impide acceso de otra empresa", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  await assert.rejects(

    listHistory(second.auth, {

      distribucionId: f.created.resourceId

    }),

    /DISTRIBUCION_NO_ENCONTRADA/
  );
});

test("historial detecta snapshot adulterado", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  const history = Centro.db.db.collection(
    "gruk_costos_historial_redistribucion"
  );

  const filter = {
    operationId: f.redistribution.operationId
  };

  const original = await history.findOne(filter);

  assert.ok(original);

  try {

    const changed = await history.updateOne(

      filter,

      {
        $set: {
          "posterior.montoDistribuidoCentavos":
            "99999"
        }
      }
    );

    assert.equal(changed.modifiedCount, 1);

    await assert.rejects(

      listHistory(first.auth, {

        distribucionId: f.created.resourceId

      }),

      /HISTORIAL_INCONSISTENTE/
    );

  } finally {

    await history.replaceOne(
      { _id: original._id },
      original
    );
  }
});

test("HTTP autenticado consulta historial real", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const path =

        "/historial?distribucionId=" +

        f.created.resourceId;

      const result = await request(

        "GET",
        path,
        token(first.auth)
      );

      assertHttpStatus(result, 200);

      assert.equal(result.body.datos.length, 1);

      assert.equal(

        result.body.datos[0].motivo,

        f.redistribution.motivo
      );

      const denied = await request(

        "GET",
        path,
        token(second.auth)
      );

      assertHttpStatus(denied, 404);

      const invalid = await request(

        "GET",
        path,
        "TOKEN_INVALIDO"
      );

      assertHttpStatus(invalid, 401);
    }
  );
});

test("historial pagina redistribuciones sin duplicarlas", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  await redistribute(first.auth, {

    ...f.redistribution,

    operationId: uuid(),

    revisionEsperada: 1,

    motivo: "Segunda redistribucion",

    lineas: [{

      ...f.redistribution.lineas[0],

      valor: "700.01"

    }]
  });

  const page1 = await listHistory(first.auth, {

    distribucionId: f.created.resourceId,

    limite: "1"

  });

  assert.equal(page1.datos.length, 1);
  assert.ok(page1.siguienteCursor);

  const page2 = await listHistory(first.auth, {

    distribucionId: f.created.resourceId,

    limite: "1",

    cursor: page1.siguienteCursor

  });

  assert.equal(page2.datos.length, 1);

  assert.notEqual(
    page1.datos[0].id,
    page2.datos[0].id
  );

  assert.equal(
    page2.siguienteCursor,
    null
  );
});



test("historial no confirma cuando falta indice requerido", async () => {

  const f = await redistributionFixture();

  await redistribute(
    first.auth,
    f.redistribution
  );

  const collection = Centro.db.db.collection(
    "gruk_costos_historial_redistribucion"
  );

  /*
   * Eliminacion exclusivamente del indice
   * temporal creado por esta prueba aislada.
   */

  await collection.dropIndex(HISTORY_INDEX);

  try {

    await assert.rejects(

      listHistory(first.auth, {

        distribucionId: f.created.resourceId

      }),

      /HISTORIAL_INDICE_NO_ACREDITADO/
    );

  } finally {

    await provisionIsolatedCostIndexes();

  }
});




/*
 * GRUK V2000-P0-01V
 *
 * Contratos reales del administrador
 * contra HTTP autenticado y MongoDB aislado.
 */

const adminIntegrationVM = require("node:vm");

const adminIntegrationFS = require("node:fs");

const adminIntegrationPath = require("node:path");

function loadRealAdminContracts() {

  const source =
    adminIntegrationFS.readFileSync(

      adminIntegrationPath.resolve(

        __dirname,

        "../../public/js/costos.js"

      ),

      "utf8"
    );

  const sandbox = {

    module: {
      exports: {}
    }

  };

  adminIntegrationVM.runInNewContext(

    source,

    sandbox,

    {

      timeout: 5000

    }
  );

  const admin =
    sandbox.module.exports.grukCostosAdminWrite;

  assert.ok(admin);

  assert.equal(

    typeof admin.makeOperation,

    "function"
  );

  return admin;
}

async function sendVisualOperation(

  admin,

  request,

  bearer,

  action,

  input,

  operationId,

  expectedStatus

) {

  const operation = admin.makeOperation(

    action,

    input,

    operationId

  );

  const result = await request(

    operation.method,

    operation.path,

    bearer,

    JSON.parse(operation.body)

  );

  assertHttpStatus(

    result,

    expectedStatus

  );

  assert.equal(

    admin.confirmed(

      result.body,

      operation

    ),

    true,

    "El administrador no reconoce la confirmacion real"
  );

  return {

    operation,

    result: result.body

  };
}

test("contratos visuales ejecutan las seis escrituras y el historial", async () => {

  const admin = loadRealAdminContracts();

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const bearer = token(first.auth);

      const codigo =

        "UI-" +

        uuid()
          .replace(/-/g, "")
          .slice(0, 12)
          .toUpperCase();

      const create = await sendVisualOperation(

        admin,

        request,

        bearer,

        "createCenter",

        {

          codigo,

          nombre: "Centro administrativo UI"

        },

        uuid(),

        201
      );

      const centerId =
        create.result.resourceId;

      const edited = await sendVisualOperation(

        admin,

        request,

        bearer,

        "updateCenter",

        {

          centroId: centerId,

          revisionEsperada: 0,

          nombre: "Centro UI actualizado"

        },

        uuid(),

        200
      );

      assert.equal(
        edited.result.revision,
        1
      );

      const gastoId = await createExpense(

        first,

        1000.01

      );

      const expenseBefore =
        await Gasto.findById(
          gastoId
        ).lean();

      const gastoCountBefore =
        await Gasto.countDocuments({

          empresaId: first.empresaId

        });

      const fixture = allocationRequest(

        gastoId,

        {

          departamento: codigo,

          valor: "1000.01"

        }

      );

      const distribution =
        await sendVisualOperation(

          admin,

          request,

          bearer,

          "createDistribution",

          {

            ...fixture,

            gastoId: String(gastoId),

            valor: "1000.01"

          },

          uuid(),

          201
        );

      const distributionId =
        distribution.result.resourceId;

      const redistribution =
        await sendVisualOperation(

          admin,

          request,

          bearer,

          "redistribute",

          {

            distribucionId: distributionId,

            revisionEsperada: 0,

            motivo: "Ajuste visual integrado",

            lineas: [{

              codigo,

              valor: "600.01",

              observacion: "Prueba UI"

            }]

          },

          uuid(),

          200
        );

      assert.equal(

        redistribution.result.revision,

        1
      );

      const history = await request(

        "GET",

        "/historial?distribucionId=" +
          distributionId,

        bearer

      );

      assertHttpStatus(history, 200);

      assert.equal(
        history.body.datos.length,
        1
      );

      assert.equal(

        history.body.datos[0]
          .posterior.montoDistribuidoCentavos,

        "60001"
      );

      const reversal =
        await sendVisualOperation(

          admin,

          request,

          bearer,

          "reverse",

          {

            distribucionId: distributionId,

            revisionEsperada: 1,

            motivo: "Reversion visual integrada"

          },

          uuid(),

          200
        );

      assert.equal(
        reversal.result.revision,
        2
      );

      const archive =
        await sendVisualOperation(

          admin,

          request,

          bearer,

          "archiveCenter",

          {

            centroId: centerId,

            revisionEsperada: 1,

            motivo: "Archivo visual integrado"

          },

          uuid(),

          200
        );

      assert.equal(
        archive.result.revision,
        2
      );

      const finalCenter =
        await Centro.findById(
          centerId
        ).lean();

      const finalDistribution =
        await Distribucion.findById(
          distributionId
        ).lean();

      assert.equal(
        finalCenter.estado,
        "ARCHIVADO"
      );

      assert.equal(
        finalDistribution.estado,
        "REVERSADA"
      );

      const expenseAfter =
        await Gasto.findById(
          gastoId
        ).lean();

      assert.equal(

        expenseAfter.monto,

        expenseBefore.monto
      );

      assert.equal(

        await Gasto.countDocuments({

          empresaId: first.empresaId

        }),

        gastoCountBefore,

        "El formulario duplico un gasto financiero"
      );
    }
  );
});

test("reintento del formulario conserva UUID y no duplica evidencia", async () => {

  const admin = loadRealAdminContracts();

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const bearer = token(first.auth);

      const operation =
        admin.makeOperation(

          "createCenter",

          {

            codigo:

              "RETRY-" +

              uuid()
                .replace(/-/g, "")
                .slice(0, 12)
                .toUpperCase(),

            nombre: "Centro de reintento"

          },

          uuid()

        );

      const payload =
        JSON.parse(operation.body);

      const original = await request(

        operation.method,

        operation.path,

        bearer,

        payload

      );

      assertHttpStatus(original, 201);

      const repeated = await request(

        operation.method,

        operation.path,

        bearer,

        JSON.parse(operation.body)

      );

      assertHttpStatus(repeated, 200);

      assert.equal(
        repeated.body.repetido,
        true
      );

      assert.equal(

        repeated.body.resourceId,

        original.body.resourceId

      );

      assert.equal(

        admin.confirmed(

          repeated.body,

          operation

        ),

        true
      );

      assert.equal(

        await Operacion.countDocuments({

          empresaId: first.empresaId,

          operationId: operation.operationId

        }),

        1
      );
    }
  );
});

test("formulario de otra empresa no modifica un centro ajeno", async () => {

  const admin = loadRealAdminContracts();

  const fixture = await centerUpdateFixture();

  const original =
    await Centro.findById(

      fixture.created.resourceId

    ).lean();

  const operation =
    admin.makeOperation(

      "updateCenter",

      {

        centroId:
          fixture.created.resourceId,

        revisionEsperada: 0,

        nombre: "Cambio no autorizado"

      },

      uuid()

    );

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const response = await request(

        operation.method,

        operation.path,

        token(second.auth),

        JSON.parse(operation.body)

      );

      assertHttpStatus(response, 404);

      assert.equal(

        admin.confirmed(

          response.body,

          operation

        ),

        false
      );
    }
  );

  assert.deepEqual(

    await Centro.findById(

      fixture.created.resourceId

    ).lean(),

    original
  );
});

test("formulario con revision antigua no confirma una escritura", async () => {

  const admin = loadRealAdminContracts();

  await withAuthenticatedCostServer(

    async ({ token, request }) => {

      const bearer = token(first.auth);

      const fixture =
        await centerUpdateFixture();

      const input = {

        centroId:
          fixture.created.resourceId,

        revisionEsperada: 0,

        nombre: "Primera actualizacion"

      };

      await sendVisualOperation(

        admin,

        request,

        bearer,

        "updateCenter",

        input,

        uuid(),

        200

      );

      const outdated =
        admin.makeOperation(

          "updateCenter",

          {

            ...input,

            nombre: "Revision antigua"

          },

          uuid()

        );

      const rejected = await request(

        outdated.method,

        outdated.path,

        bearer,

        JSON.parse(outdated.body)

      );

      assertHttpStatus(rejected, 409);

      assert.equal(

        admin.confirmed(

          rejected.body,

          outdated

        ),

        false
      );

      const center =
        await Centro.findById(
          input.centroId
        ).lean();

      assert.equal(

        center.nombre,

        "Primera actualizacion"

      );

      assert.equal(center.revision, 1);
    }
  );
});

test("formulario sin sesion valida no produce evidencia financiera", async () => {

  const admin = loadRealAdminContracts();

  const operation =
    admin.makeOperation(

      "createCenter",

      {

        codigo:

          "DENIED-" +

          uuid()
            .replace(/-/g, "")
            .slice(0, 10)
            .toUpperCase(),

        nombre: "Centro no autorizado"

      },

      uuid()

    );

  await withAuthenticatedCostServer(

    async ({ request }) => {

      const response = await request(

        operation.method,

        operation.path,

        "TOKEN_INVALIDO",

        JSON.parse(operation.body)

      );

      assertHttpStatus(response, 401);

      assert.equal(

        admin.confirmed(

          response.body,

          operation

        ),

        false
      );
    }
  );

  assert.equal(

    await Operacion.countDocuments({

      operationId: operation.operationId

    }),

    0
  );
});



/*
 * GRUK V2000-P0-01W.
 *
 * Interaccion DOM en Chrome real.
 * API real y MongoDB temporal.
 *
 * El contexto visual es sintetico.
 */

const browserTestFS =
  require("node:fs");

const browserTestPath =
  require("node:path");

const {

  until: browserUntil,

  withChrome

} = require("./costos-browser-chrome.cjs");

test("Chrome real ejecuta siete controles administrativos", {

  timeout: 180000

}, async () => {

  assert.equal(process.env.NODE_ENV, "test");

  assert.match(

    mongoose.connection.name,

    /^gruk_costos_test_[a-f0-9]{32}$/

  );

  await withAuthenticatedCostServer(

    async ({ token }) => {

      let bearer = token(first.auth);

      const context = {

        empresaId: String(first.empresaId),

        sedeId: String(first.sedeId),

        rol: first.auth.rol

      };

      const gastoId = await createExpense(

        first,

        1000.01

      );

      const originalExpense =

        await Gasto.findById(gastoId).lean();

      const expenseCount =

        await Gasto.countDocuments({

          empresaId: first.empresaId

        });

      const root = browserTestPath.resolve(

        __dirname,

        "../.."

      );

      const fragment = browserTestFS.readFileSync(

        browserTestPath.join(

          root,

          "public/modulos/costos.html"

        ),

        "utf8"

      );

      const codigo =

        "E2E-" +

        uuid()
          .replace(/-/g, "")
          .slice(0, 12)
          .toUpperCase();

      const app = httpExpress();

      app.use((req, res, next) => {

        res.set(

          "Cache-Control",

          "private, no-store"

        );

        res.set(

          "Content-Security-Policy",

          "default-src 'none'; " +

          "script-src 'self' 'unsafe-inline'; " +

          "style-src 'unsafe-inline'; " +

          "connect-src 'self'; " +

          "base-uri 'none'; " +

          "form-action 'none'"

        );

        next();

      });

      app.get("/", (req, res) => {

        res.type("html").send(

          "<!doctype html>" +

          '<html lang="es"><head>' +

          '<meta charset="utf-8">' +

          "<title>GRUK prueba aislada</title>" +

          "</head><body>" +

          fragment +

          '<script src="/gruk-api.js"></script><script src="/test-context.js"></script>' +

          '<script src="/costos.js"></script>' +

          "</body></html>"

        );
      });


      /*
       * GRUK V2000-P0-01X-R1.
       * Transporte HTTP original de GRUK.
       */

      app.get("/gruk-api.js", (req, res) => {

        res.type("javascript").sendFile(

          browserTestPath.join(
            root,
            "public/js/gruk-api.js"
          )

        );

      });

      // Fixture exclusivo del servidor aislado.
      // No sustituye el onboarding productivo.


      /*
       * GRUK V2000-P0-01Y.
       * Onboarding real en MongoDB aislado.
       */



      /*
       * GRUK V2000-P0-01AF.
       * Controladores historicos originales.
       * Acceso limitado al servidor de pruebas.
       */

      assert.equal(
        process.env.NODE_ENV,
        "test"
      );

      assert.equal(
        process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
        "LOCAL_EPHEMERAL_ONLY"
      );

      assert.match(
        mongoose.connection.name,
        /^gruk_costos_test_[a-f0-9]{32}$/
      );

      const legacyRouter =
        require("../../routes/API");

      assert.equal(
        typeof legacyRouter,
        "function"
      );

      const legacyAllowed = new Set([

        "/admin/login",

        "/mesero/login",

        "/usuarios/login"

      ]);

      app.use(

        "/af-auth-test",

        (req, res, next) => {

          if (

            req.method !== "POST" ||

            !legacyAllowed.has(req.path)

          ) {

            return res.status(404).end();

          }

          return httpExpress.json({

            limit: "16kb"

          })(req, res, error => {

            if (error) return next(error);

            return legacyRouter(
              req, res, next
            );

          });

        }

      );



      /*
       * GRUK V2000-P0-01AJ.
       * Formulario original de autenticacion.
       */

      app.get("/login-empresa.html", (_req, res) => {

        res.set(
          "Content-Security-Policy",
          "default-src 'none'; " +
          "script-src 'self' 'unsafe-inline'; " +
          "style-src 'self' 'unsafe-inline'; " +
          "connect-src 'self'; " +
          "img-src 'self' data:; " +
          "base-uri 'none'; form-action 'self'"
        );

        res.set("Cache-Control", "no-store");

        res.sendFile(
          require("node:path").resolve(
            __dirname,
            "../../public/login-empresa.html"
          )
        );

      });

      // Destino controlado exclusivamente
      // para acreditar la redireccion.
      // No simula ni certifica el administrador.


      // GRUK V2000-P0-01AL.
      const alPublicRoot =
        require("node:path").resolve(
          __dirname, "../../public"
        );


      // GRUK V2000-P0-01AL-R3.
      app.get("/socket.io/socket.io.js", (_req, res) => {
        const path = require("node:path");
        const client = path.resolve(
          path.dirname(require.resolve("socket.io")),
          "../client-dist/socket.io.js"
        );

        res.set("Cache-Control", "no-store");
        return res.sendFile(client);
      });

app.get("/admin.html", (_req, res) => {
        res.set("Cache-Control", "no-store");

        res.set(
          "Content-Security-Policy",
          "default-src 'none'; " +
          "script-src 'self' 'unsafe-inline'; " +
          "style-src 'self' 'unsafe-inline'; " +
          "connect-src 'self'; " +
          "img-src 'self' data:; " +
          "font-src 'self'; worker-src 'none'; " +
          "base-uri 'none'; form-action 'self'"
        );

        res.sendFile("admin.html", {
          root: alPublicRoot,
          dotfiles: "deny"
        });
      });

      // Solo archivos estaticos permitidos.
      // No montar directorios privados ni APIs nuevas.

      app.use((req, res, next) => {
        if (req.method !== "GET") return next();

        const pathname = req.path;

        if (
          !/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:js|css|html|png|svg|webp|woff2)$/
            .test(pathname)
          || pathname.startsWith("/api/")
          || pathname === "/service-worker.js"
        ) {
          return next();
        }

        const relative = pathname.slice(1);

        const fs = require("node:fs");
        const path = require("node:path");
        const candidate = path.resolve(
          alPublicRoot, relative
        );

        if (
          !candidate.startsWith(
            alPublicRoot + path.sep
          )
          || !fs.existsSync(candidate)
          || !fs.statSync(candidate).isFile()
          || !fs.realpathSync(candidate).startsWith(
            fs.realpathSync(alPublicRoot) + path.sep
          )
        ) {
          return next();
        }

        res.set("Cache-Control", "no-store");

        return res.sendFile(relative, {
          root: alPublicRoot,
          dotfiles: "deny"
        });
      });

// Fallback original del formulario.
      // Solo se permite el controlador de login.

      let akDirectLegacyRequests = 0;
app.post("/api/admin/login", (req, res, next) => {
 akDirectLegacyRequests += 1;


        return httpExpress.json({
          limit: "16kb"
        })(req, res, error => {

          if (error) return next(error);

          const previousUrl = req.url;

          req.url = "/admin/login";

          return legacyRouter(req, res, err => {

            req.url = previousUrl;

            if (err) return next(err);

            return res.status(404).json({
              ok: false
            });

          });

        });

      });


      // GRUK V2000-P0-01AK-R3.
      {
        const Usuario = require("../../models/usuario");
        const { passwordCompatible } =
          require("../../core/auth/passwordPolicy");

        const apiRoutes = legacyRouter;

        app.post(
          "/api/onboarding/login",
          httpExpress.json({ limit: "16kb" })
        );

app.post("/api/onboarding/login", async (req,res,next)=>{
  try {
    const usuario=String(req.body?.usuario||"").trim();
    const password=req.body?.password;
    if(
      !usuario ||
      usuario.length>120 ||
      !require("../../core/auth/passwordPolicy").passwordCompatible(password)
    )return res.status(400).json({
      ok:false,
      error:"Credenciales inválidas. Verifica la longitud de la contraseña."
    });
    const identity=await require("../../models/usuario").exists({usuario});
    if(identity)return next();
    req.url="/admin/login";
    return apiRoutes(req,res,next);
  } catch(error){
      const akErrorName = String(error?.name || "");
      const akErrorCode = String(error?.code || "");

      const akSafeNames = [
        "Error", "TypeError", "ReferenceError",
        "SyntaxError", "CastError",
        "ValidationError", "MongoServerError"
      ];

      const akSafeCodes = [
        "MODULE_NOT_FOUND",
        "ERR_MODULE_NOT_FOUND",
        "ERR_REQUIRE_ESM"
      ];

      console.log(
        "AK-R3 EXCEPCION CENTRAL " +
        JSON.stringify({
          name: akSafeNames.includes(akErrorName)
            ? akErrorName : "OTHER",
          code: akSafeCodes.includes(akErrorCode)
            ? akErrorCode : "OTHER"
        })
      );
return res.status(503).json({ok:false,error:"Autenticación temporalmente no disponible"});}
});
      }

const onboardingRouter =
        require("../../routes/onboarding");

      assert.equal(
        typeof onboardingRouter,
        "function"
      );

      app.use(
        "/api/onboarding",
        (req, res, next) => {

          if (
            !(
            (req.method === "GET" && req.path === "/me") ||
            (
              req.method === "POST" &&
              ["/login", "/empresa"].includes(req.path)
            )
          )
          ) {

            return res.status(404).end();

          }

          return httpExpress.json({
            limit: "16kb"
          })(req, res, error => {

            if (error) return next(error);

            return onboardingRouter(
              req, res, next
            );

          });

        }
      );

      app.get("/test-context.js", (req, res) => {

        const fixture = {

          ...context,

          tipoNegocio: "retail",

          restaurantId: null,

          modulos: {
            restaurante: false
          }

        };

        res.type("javascript").send(

          "let contextoEmpresaGRUK = null;\n" +

          'localStorage.setItem("grukAuthToken",' +

          JSON.stringify(bearer) +

          ");\n" +

          "window.confirm = () => true;\n" +

          "window.grukExpectedTestContext = " +

          JSON.stringify(fixture) +

          ";\n"

        );

      });

app.get("/costos.js", (req, res) => {

        res.type("javascript").sendFile(

          browserTestPath.join(

            root,

            "public/js/costos.js"

          )

        );
      });

      const {

        mountEnterpriseCosts

      } = require(

        "../../core/costos/costos.mount"

      );

      assert.equal(

        mountEnterpriseCosts(app, {

          GRUK_COSTOS_ENTERPRISE_ENABLED:
            "true"

        }),

        true

      );

      app.use((req, res) => {

        res.status(404).end();

      });

      const server = await new Promise(

        (resolve, reject) => {

          const instance = app.listen(

            0,

            "127.0.0.1",

            () => resolve(instance)

          );

          instance.once(
            "error", reject
          );
        }
      );

      let centerId;
      let distributionId;

      try {



        /*
         * GRUK V2000-P0-01Z.
         * Inicio de sesion real en infraestructura aislada.
         */

        assert.equal(process.env.NODE_ENV, "test");

        assert.equal(
          process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
          "LOCAL_EPHEMERAL_ONLY"
        );

        assert.match(
          mongoose.connection.name,
          /^gruk_costos_test_[a-f0-9]{32}$/
        );

        const loginCrypto = require("node:crypto");

        const loginBcrypt = require("bcrypt");

        const loginIdentity = await Usuario.collection.findOne({

          _id: new mongoose.Types.ObjectId(
            String(first.actorId)
          ),

          empresaId: new mongoose.Types.ObjectId(
            String(first.empresaId)
          ),

          sedeId: new mongoose.Types.ObjectId(
            String(first.sedeId)
          ),

          estado: "activo"

        });

        assert.ok(
          loginIdentity,
          "Usuario sintetico no encontrado"
        );

        assert.equal(
          typeof loginIdentity.usuario,
          "string"
        );

        const loginPassword =
          "GrukTest-" +
          loginCrypto.randomBytes(24).toString("hex");

        // GRUK V2000-P0-01Z-R1

        assert.ok(
          Buffer.byteLength(loginPassword, "utf8") <= 72
        );

        const loginHash = await loginBcrypt.hash(
          loginPassword, 12
        );

        const changedPassword =
          await Usuario.collection.updateOne(

            {
              _id: loginIdentity._id,
              empresaId: loginIdentity.empresaId,
              sedeId: loginIdentity.sedeId
            },

            {
              $set: {
                password: loginHash
              }
            }
          );

        assert.equal(
          changedPassword.matchedCount, 1
        );

        assert.equal(
          changedPassword.modifiedCount, 1
        );

        try {

          const loginOrigin =
            "http://127.0.0.1:" +
            server.address().port;

          async function loginRequest(password) {

            const response = await fetch(

              loginOrigin + "/api/onboarding/login",

              {

                method: "POST",

                headers: {
                  "Content-Type": "application/json"
                },

                body: JSON.stringify({

                  usuario: loginIdentity.usuario,

                  password

                }),

                redirect: "error",

                signal:
                  AbortSignal.timeout(10000)

              }
            );

            return {

              status: response.status,

              body: await response.json()

            };
          }

          assert.equal(
            await loginBcrypt.compare(
              "X" + loginPassword.slice(1),
              loginHash
            ),
            false,
            "La contraseña negativa debe ser distinta para bcrypt"
          );

          console.log(
            "Z-R1 FIXTURE CRIPTOGRAFICO: APROBADO"
          );



          /*
           * GRUK V2000-P0-01AD.
           * Pruebas HTTP del limite criptografico.
           * Credenciales exclusivamente sinteticas.
           */

          const invalidPasswords = [

            ["ASCII_73", "A".repeat(73)],

            ["UTF8_74", "á".repeat(37)],

            ["OBJETO", { password: "prueba" }],

            ["ARRAY", ["prueba"]],

            ["NUMERO", 123456789012],

            ["NULO", null],

            ["VACIO", ""],

            ["BYTE_NULO", "prueba\u0000segura"],

            ["UNICODE_INVALIDO", "prueba\ud800segura"]

          ];

          for (const [label, value] of invalidPasswords) {

            const rejected = await loginRequest(value);

            assert.equal(
              rejected.status,
              400,
              "AD entrada incompatible aceptada: " + label
            );

            assert.equal(
              rejected.body.ok,
              false
            );

            assert.equal(
              Object.hasOwn(rejected.body, "token"),
              false
            );

            console.log(
              "AD HTTP RECHAZADO: " + label
            );
          }

          // Una contraseña valida por formato,
          // pero incorrecta, debe recibir 401.
          // El limite de 72 bytes no debe
          // rechazarse como formato invalido.

          const boundaryPassword =
            "X".repeat(72);

          assert.equal(
            Buffer.byteLength(
              boundaryPassword, "utf8"
            ),
            72
          );

          const boundaryResponse =
            await loginRequest(boundaryPassword);

          assert.equal(
            boundaryResponse.status,
            401
          );

          assert.equal(
            boundaryResponse.body.ok,
            false
          );

          assert.equal(
            Object.hasOwn(
              boundaryResponse.body, "token"
            ),
            false
          );

          console.log(
            "AD HTTP LIMITE_72: APROBADO"
          );



          /*
           * Certificacion de entradas incompatibles.
           */

          const legacyOrigin =
            "http://127.0.0.1:" +
            server.address().port;

          const legacyCases = [

            ["ASCII_73", "A".repeat(73)],

            ["UTF8_74", "á".repeat(37)],

            ["OBJETO", { value: "invalid" }],

            ["ARRAY", ["invalid"]],

            ["NUMERO", 123456789012],

            ["NULO", null],

            ["VACIO", ""],

            ["BYTE_NULO", "Prueba\u0000Segura"],

            ["UNICODE_INVALIDO", "Prueba\ud800Segura"]

          ];

          for (const route of legacyAllowed) {

            for (const [label, password] of legacyCases) {

              const response = await fetch(

                legacyOrigin +
                "/af-auth-test" +
                route,

                {

                  method: "POST",

                  headers: {

                    "Content-Type":
                      "application/json"

                  },

                  body: JSON.stringify({

                    usuario: loginIdentity.usuario,

                    password

                  }),

                  redirect: "error",

                  signal:
                    AbortSignal.timeout(5000)

                }

              );

              const body = await response.json();

              assert.equal(

                response.status,

                400,

                "AF formato no rechazado: " +
                  route + " " + label

              );

              assert.equal(body.ok, false);

              assert.equal(

                Object.hasOwn(body, "token"),

                false

              );

              assert.equal(

                Object.hasOwn(body, "jwt"),

                false

              );

              console.log(

                "AF HTTP RECHAZADO: " +
                  route + " " + label

              );

            }

          }

          console.log(
            "AF TRES CONTROLADORES: FORMATO VERIFICADO"
          );

const wrongPassword = await loginRequest(
              "X" + loginPassword.slice(1)
            );

          assert.equal(
            wrongPassword.status,
            401
          );

          assert.equal(
            wrongPassword.body.ok,
            false
          );

          assert.equal(
            Object.hasOwn(
              wrongPassword.body, "token"
            ),
            false
          );

          console.log(
            "Z PASSWORD INCORRECTA: RECHAZADA"
          );



          /*
           * GRUK V2000-P0-01AE.
           * Registro empresarial HTTP real.
           */

          assert.equal(
            process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
            "LOCAL_EPHEMERAL_ONLY"
          );

          assert.match(
            mongoose.connection.name,
            /^gruk_costos_test_[a-f0-9]{32}$/
          );

          const RegEmpresa =
            require("../../models/Empresa");

          const RegUsuario =
            require("../../models/usuario");

          const RegSede =
            require("../../models/sede");

          const RegSuscripcion =
            require("../../models/SuscripcionEmpresa");

          const RegRestaurante =
            require("../../models/restaurante");

          const registrationModels = [

            RegEmpresa,
            RegUsuario,
            RegSede,
            RegSuscripcion,
            RegRestaurante

          ];

          async function registrationCounts() {

            return Promise.all(
              registrationModels.map(
                model =>
                  model.collection.countDocuments({})
              )
            );

          }

          const regOrigin =
            "http://127.0.0.1:" +
            server.address().port;

          const regId =
            loginCrypto.randomBytes(12)
              .toString("hex");

          const regPassword =
            loginCrypto.randomBytes(36)
              .toString("hex");

          assert.equal(
            Buffer.byteLength(regPassword, "utf8"),
            72
          );

          const registration = {

            nombreEmpresa:
              "GRUK Prueba " + regId,

            tipoNegocio: "retail",

            correo:
              "gruk-" + regId + "@example.com",

            nombreDueno: "Usuario Sintetico",

            usuario: "gruk_ae_" + regId,

            password: regPassword,

            nombreSede: "Principal",

            direccion: "",

            empleadosActuales: 2

          };

          async function registerEnterprise(password) {

            const response = await fetch(

              regOrigin + "/api/onboarding/empresa",

              {

                method: "POST",

                headers: {
                  "Content-Type": "application/json"
                },

                body: JSON.stringify({

                  ...registration,

                  password

                }),

                redirect: "error",

                signal:
                  AbortSignal.timeout(15000)

              }
            );

            return {

              status: response.status,

              body: await response.json()

            };
          }

          function assertNoCredentials(value) {

            if (!value || typeof value !== "object") {
              return;
            }

            for (const [key, item] of
              Object.entries(value)) {

              assert.ok(

                ![
                  "password",
                  "passwordhash",
                  "passwordadmin",
                  "token",
                  "jwt",
                  "secret"
                ].includes(key.toLowerCase()),

                "Campo reservado en respuesta"

              );

              assertNoCredentials(item);
            }
          }

          const beforeRegistration =
            await registrationCounts();

          const invalidRegistrationPasswords = [

            ["ASCII_73", "A".repeat(73)],

            ["UTF8_74", "á".repeat(37)],

            ["MINIMO_11", "A".repeat(11)],

            ["OBJETO", { value: "invalid" }],

            ["ARRAY", ["invalid"]],

            ["NUMERO", 123456789012],

            ["NULO", null],

            ["VACIO", ""],

            ["BYTE_NULO", "Prueba\u0000Segura123"],

            ["UNICODE_INVALIDO", "Prueba\ud800Segura123"]

          ];

          for (const [label, password] of
            invalidRegistrationPasswords) {

            const rejected =
              await registerEnterprise(password);

            assert.equal(

              rejected.status,

              400,

              "AE registro incompatible: " + label

            );

            assert.equal(
              rejected.body.ok,
              false
            );

            assertNoCredentials(rejected.body);

            assert.deepEqual(

              await registrationCounts(),

              beforeRegistration,

              "Registro rechazado altero persistencia: " +
                label

            );

            console.log(
              "AE REGISTRO RECHAZADO: " + label
            );
          }

          console.log(
            "AE REGISTROS INVALIDOS SIN ESCRITURAS"
          );

          const accepted =
            await registerEnterprise(regPassword);

          assert.equal(

            accepted.status,

            201,

            "AE registro valido no confirmado"

          );

          assert.equal(
            accepted.body.ok,
            true
          );

          assertNoCredentials(accepted.body);

          const created =
            accepted.body.onboarding;

          assert.ok(created);

          const company =
            await RegEmpresa.collection.findOne({

              correo: registration.correo

            });

          assert.ok(company);

          const owner =
            await RegUsuario.collection.findOne({

              usuario: registration.usuario

            });

          assert.ok(owner);

          const branch =
            await RegSede.collection.findOne({

              _id: owner.sedeId,

              empresaId: company._id

            });

          assert.ok(branch);

          const subscription =
            await RegSuscripcion.collection.findOne({

              empresaId: company._id

            });

          assert.ok(subscription);

          assert.equal(
            company.tipoNegocio,
            "retail"
          );

          assert.equal(
            company.modulos.restaurante,
            false
          );

          assert.equal(
            owner.rol,
            "admin_general"
          );

          assert.equal(
            owner.estado,
            "activo"
          );

          assert.equal(

            String(owner.empresaId),

            String(company._id)

          );

          assert.equal(

            String(branch._id),

            String(owner.sedeId)

          );

          assert.equal(

            created.empresaObjectId,

            String(company._id)

          );

          assert.equal(

            created.sedeId,

            String(branch._id)

          );

          assert.equal(

            created.usuarioId,

            String(owner._id)

          );

          assert.equal(

            created.empresaId,

            company.empresaId

          );

          assert.equal(
            owner.restauranteId ?? null,
            null
          );

          assert.equal(
            branch.restauranteId ?? null,
            null
          );

          const afterRegistration =
            await registrationCounts();

          assert.deepEqual(

            afterRegistration,

            beforeRegistration.map(

              (count, index) =>
                count + (index === 4 ? 0 : 1)

            )

          );

          console.log(
            "AE REGISTRO VALIDO: APROBADO"
          );

          console.log(
            "AE EMPRESA SEDE USUARIO SUSCRIPCION: VINCULADOS"
          );

          console.log(
            "AE NEGOCIO NO GASTRONOMICO: CONSERVADO"
          );

          // El hash debe corresponder a los 72 bytes
          // exactos y no debe ser la clave original.

          const storedHash =
            owner.password;

          assert.equal(
            typeof storedHash,
            "string"
          );

          assert.match(
            storedHash,
            /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/
          );

          assert.notEqual(
            storedHash,
            regPassword
          );

          assert.equal(

            await loginBcrypt.compare(
              regPassword, storedHash
            ),

            true

          );

          console.log(
            "AE PASSWORD PERSISTIDA COMO HASH"
          );

          // Un registro repetido no puede crear
          // otra empresa ni relaciones duplicadas.

          const duplicate =
            await registerEnterprise(regPassword);

          assert.equal(
            duplicate.status,
            409
          );

          assert.equal(
            duplicate.body.ok,
            false
          );

          assert.deepEqual(

            await registrationCounts(),

            afterRegistration

          );

          console.log(
            "AE REGISTRO DUPLICADO: RECHAZADO"
          );

          // Iniciar sesion con la nueva cuenta real.

          const newLogin = await fetch(

            regOrigin + "/api/onboarding/login",

            {

              method: "POST",

              headers: {
                "Content-Type": "application/json"
              },

              body: JSON.stringify({

                usuario: registration.usuario,

                password: regPassword

              }),

              redirect: "error",

              signal:
                AbortSignal.timeout(10000)

            }

          );

          assert.equal(newLogin.status, 200);

          const newSession = await newLogin.json();

          assert.equal(newSession.ok, true);

          assert.equal(

            newSession.empresaId,

            String(company._id)

          );

          assert.equal(

            newSession.sedeId,

            String(branch._id)

          );

          assert.equal(
            newSession.rol,
            "DUEÑO"
          );

          assert.equal(
            typeof newSession.token,
            "string"
          );

          const newProfile = await fetch(

            regOrigin + "/api/onboarding/me",

            {

              headers: {

                Authorization:
                  "Bearer " + newSession.token

              },

              redirect: "error",

              signal:
                AbortSignal.timeout(5000)

            }

          );

          assert.equal(newProfile.status, 200);

          const newContext =
            await newProfile.json();

          assert.equal(newContext.ok, true);

          assert.equal(
            newContext.tipoNegocio,
            "retail"
          );

          assert.equal(
            newContext.restaurantId,
            null
          );

          assert.equal(
            newContext.modulos.restaurante,
            false
          );

          assert.equal(

            newContext.empresaId,

            String(company._id)

          );

          assert.notEqual(

            newContext.empresaId,

            String(first.empresaId)

          );

          console.log(
            "AE LOGIN DE NUEVA EMPRESA: APROBADO"
          );

          console.log(
            "AE CONTEXTO DE NUEVA EMPRESA: AISLADO"
          );

          /*
           * GRUK V2000-P0-01AG.
           * Validacion positiva del login historico.
           */

          async function historicalUserLogin(password) {

            const response = await fetch(

              regOrigin + "/af-auth-test/usuarios/login",

              {

                method: "POST",

                headers: {
                  "Content-Type": "application/json"
                },

                body: JSON.stringify({

                  usuario: registration.usuario,

                  password

                }),

                redirect: "error",

                signal:
                  AbortSignal.timeout(10000)

              }

            );

            return {

              status: response.status,

              body: await response.json()

            };

          }

          const invalidHistoricalPassword =
            (regPassword[0] === "X" ? "Y" : "X") +
            regPassword.slice(1);

          assert.equal(

            await loginBcrypt.compare(
              invalidHistoricalPassword,
              storedHash
            ),

            false

          );

          const historicalRejected =
            await historicalUserLogin(
              invalidHistoricalPassword
            );

          assert.equal(
            historicalRejected.status,
            401
          );

          assert.equal(
            historicalRejected.body.ok,
            false
          );

          assert.equal(

            Object.hasOwn(
              historicalRejected.body,
              "token"
            ),

            false

          );

          console.log(
            "AG PASSWORD INCORRECTA: RECHAZADA"
          );

          const historicalAccepted =
            await historicalUserLogin(regPassword);

          assert.equal(

            historicalAccepted.status,

            200,

            "El acceso historico no admite la cuenta legitima"

          );

          assert.equal(
            historicalAccepted.body.ok,
            true
          );

          assert.equal(
            typeof historicalAccepted.body.token,
            "string"
          );

          console.log(
            "AG LOGIN HISTORICO USUARIO: APROBADO"
          );

          // Verificar criptograficamente el token
          // sin imprimirlo ni divulgar su contenido.

          const historicalClaims =
            require("jsonwebtoken").verify(

              historicalAccepted.body.token,

              process.env.JWT_SECRET,

              {
                algorithms: ["HS256"]
              }

            );

          assert.ok(

            historicalClaims.exp >
            historicalClaims.iat

          );

          console.log(
            "AG FIRMA JWT HISTORICO: APROBADA"
          );

          // Examinar la compatibilidad real
          // con el contexto empresarial original.

          const historicalProfile = await fetch(

            regOrigin + "/api/onboarding/me",

            {

              headers: {

                Authorization:

                  "Bearer " +
                  historicalAccepted.body.token

              },

              redirect: "error",

              signal:
                AbortSignal.timeout(5000)

            }

          );

          const historicalContext =
            await historicalProfile.json();

          console.log(

            "AG DIAGNOSTICO JWT " +

            JSON.stringify({

              status: historicalProfile.status,

              identityTypeDeclarado:

                typeof historicalClaims.identityType ===
                "string",

              tokenVersionDeclarado:

                Number.isSafeInteger(
                  historicalClaims.tokenVersion
                ),

              empresaDeclarada:

                String(historicalClaims.empresaId) ===
                String(company._id),

              sedeDeclarada:

                String(historicalClaims.sedeId) ===
                String(branch._id),

              subjectCorrecto:

                String(historicalClaims.sub) ===
                String(owner._id)

            })

          );

          assert.equal(

            historicalProfile.status,

            200,

            "JWT historico incompatible con contexto empresarial"

          );

          assert.equal(
            historicalContext.ok,
            true
          );

          assert.equal(

            historicalContext.empresaId,

            String(company._id)

          );

          assert.equal(

            historicalContext.sedeId,

            String(branch._id)

          );

          assert.equal(
            historicalContext.rol,
            "DUEÑO"
          );

          assert.equal(
            historicalContext.restaurantId,
            null
          );

          console.log(
            "AG CONTEXTO HISTORICO: APROBADO"
          );

          // No debe aparecer la contraseña ni
          // su hash en ninguna respuesta.

          function assertHistoricalPrivacy(value) {

            if (typeof value === "string") {

              assert.ok(
                value !== regPassword &&
                value !== storedHash,
                "Credencial expuesta"
              );

              return;

            }

            if (!value || typeof value !== "object") {
              return;
            }

            for (const [key, item] of
              Object.entries(value)) {

              assert.ok(

                ![
                  "password",
                  "passwordhash",
                  "passwordadmin",
                  "contrasena",
                  "contraseña"
                ].includes(key.toLowerCase()),

                "Campo privado expuesto"

              );

              assertHistoricalPrivacy(item);

            }

          }

          assertHistoricalPrivacy(
            historicalAccepted.body
          );

          assertHistoricalPrivacy(
            historicalContext
          );

          console.log(
            "AG RESPUESTAS SIN CREDENCIALES: APROBADAS"
          );

          const ownerAfterHistoricalLogin =
            await RegUsuario.collection.findOne({

              _id: owner._id,

              empresaId: company._id,

              sedeId: branch._id

            });

          assert.ok(ownerAfterHistoricalLogin);

          assert.ok(

            ownerAfterHistoricalLogin.password ===
            storedHash,

            "Login altero credencial sin autorizacion"

          );

          assert.equal(

            ownerAfterHistoricalLogin.rol,

            owner.rol

          );

          console.log(
            "AG IDENTIDAD Y HASH CONSERVADOS"
          );

          /*
           * GRUK V2000-P0-01AG-R1.
           * Identidad y revocacion del JWT historico.
           */

          assert.equal(
            historicalClaims.identityType,
            "USUARIO"
          );

          assert.equal(
            historicalClaims.sub,
            String(owner._id)
          );

          assert.equal(
            historicalClaims.empresaId,
            String(company._id)
          );

          assert.equal(
            historicalClaims.sedeId,
            String(branch._id)
          );

          assert.equal(
            historicalClaims.rol,
            "DUEÑO"
          );

          const previousVersion =
            ownerAfterHistoricalLogin.tokenVersion ?? 0;

          assert.ok(
            Number.isSafeInteger(previousVersion) &&
            previousVersion >= 0 &&
            previousVersion < Number.MAX_SAFE_INTEGER
          );

          assert.equal(
            historicalClaims.tokenVersion,
            previousVersion
          );

          console.log(
            "AG-R1 IDENTIDAD JWT: APROBADA"
          );

          const versionScope = {

            _id: owner._id,

            empresaId: company._id,

            sedeId: branch._id,

            estado: "activo"

          };

          const oldVersionFilter =
            Object.hasOwn(
              ownerAfterHistoricalLogin,
              "tokenVersion"
            )
              ? {
                  tokenVersion: previousVersion
                }
              : {
                  tokenVersion: {
                    $exists: false
                  }
                };

          const nextVersion =
            previousVersion + 1;

          const revoked =
            await RegUsuario.collection.updateOne(

              {
                ...versionScope,
                ...oldVersionFilter
              },

              {
                $set: {
                  tokenVersion: nextVersion
                }
              }

            );

          assert.equal(
            revoked.modifiedCount,
            1
          );

          async function historicalMe(token) {

            return fetch(

              regOrigin + "/api/onboarding/me",

              {

                headers: {
                  Authorization: "Bearer " + token
                },

                redirect: "error",

                cache: "no-store",

                signal:
                  AbortSignal.timeout(5000)

              }

            );

          }

          // Una sesion revocada no puede volver
          // a acceder al contexto empresarial.

          const revokedProfile =
            await historicalMe(
              historicalAccepted.body.token
            );

          assert.equal(
            revokedProfile.status,
            401
          );

          console.log(
            "AG-R1 JWT REVOCADO: RECHAZADO"
          );

          const renewed =
            await historicalUserLogin(regPassword);

          assert.equal(
            renewed.status,
            200
          );

          assert.equal(
            renewed.body.ok,
            true
          );

          const renewedClaims =
            require("jsonwebtoken").verify(

              renewed.body.token,

              process.env.JWT_SECRET,

              {
                algorithms: ["HS256"]
              }

            );

          assert.equal(
            renewedClaims.tokenVersion,
            nextVersion
          );

          assert.equal(
            renewedClaims.identityType,
            "USUARIO"
          );

          assert.equal(
            renewedClaims.sub,
            String(owner._id)
          );

          assert.equal(
            renewedClaims.empresaId,
            String(company._id)
          );

          assert.equal(
            renewedClaims.sedeId,
            String(branch._id)
          );

          assert.notEqual(
            renewed.body.token,
            historicalAccepted.body.token
          );

          const renewedProfile =
            await historicalMe(
              renewed.body.token
            );

          assert.equal(
            renewedProfile.status,
            200
          );

          const renewedContext =
            await renewedProfile.json();

          assert.equal(
            renewedContext.ok,
            true
          );

          assert.equal(
            renewedContext.empresaId,
            String(company._id)
          );

          assert.equal(
            renewedContext.sedeId,
            String(branch._id)
          );

          assert.equal(
            renewedContext.rol,
            "DUEÑO"
          );

          assertHistoricalPrivacy(renewed.body);
          assertHistoricalPrivacy(renewedContext);

          console.log(
            "AG-R1 NUEVA SESION: APROBADA"
          );

          // El inicio de una nueva sesion no puede
          // volver a validar el JWT anterior.

          const stillRevoked =
            await historicalMe(
              historicalAccepted.body.token
            );

          assert.equal(
            stillRevoked.status,
            401
          );

          const persistedOwner =
            await RegUsuario.collection.findOne(
              versionScope
            );

          assert.ok(persistedOwner);

          assert.equal(
            persistedOwner.tokenVersion,
            nextVersion
          );

          assert.ok(
            persistedOwner.password === storedHash,
            "Credencial modificada inesperadamente"
          );

          console.log(
            "AG-R1 REVOCACION PERSISTENTE: APROBADA"
          );

          /*
           * GRUK V2000-P0-01AH.
           * Administradores y meseros historicos.
           * Exclusivamente infraestructura aislada.
           */

          assert.equal(
            process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
            "LOCAL_EPHEMERAL_ONLY"
          );

          assert.match(
            mongoose.connection.name,
            /^gruk_costos_test_[a-f0-9]{32}$/
          );

          const AHAdmin = require("../../models/admin");
          const AHPersonal = require("../../models/personal");
          const AHRestaurant = require("../../models/restaurante");

          const ahId =
            loginCrypto.randomBytes(12).toString("hex");

          const ahRestaurantId = "gruk_ah_" + ahId;

          const ahPassword =
            "GrukAH-" +
            loginCrypto.randomBytes(24).toString("hex");

          const ahWrongPassword =
            "X" + ahPassword.slice(1);

          const ahHash =
            await loginBcrypt.hash(ahPassword, 12);

          assert.equal(
            await loginBcrypt.compare(
              ahWrongPassword, ahHash
            ),
            false
          );

          const ahCompanyId =
            new mongoose.Types.ObjectId();

          const ahBranchId =
            new mongoose.Types.ObjectId();

          const ahAdminId =
            new mongoose.Types.ObjectId();

          const ahRestaurantObjectId =
            new mongoose.Types.ObjectId();

          const ahWaiterId =
            new mongoose.Types.ObjectId();

          const ahCompany = {

            _id: ahCompanyId,

            empresaId: "emp_ah_" + ahId,

            nombre: "GRUK Restaurante Sintetico",

            tipoNegocio: "restaurante",

            correo: "ah-" + ahId + "@example.com",

            estado: "activa",

            configuracion: {
              moneda: "COP",
              pais: "CO",
              zonaHoraria: "America/Bogota"
            },

            modulos: {
              restaurante: true,
              inventario: true,
              finanzas: true,
              inteligencia: true
            }

          };

          await RegEmpresa.collection.insertOne(
            ahCompany
          );

          await RegSede.collection.insertOne({

            _id: ahBranchId,

            empresaId: ahCompanyId,

            restauranteId: ahRestaurantId,

            nombreSede: "Principal AH",

            codigoSede: "sede_ah_" + ahId

          });

          await AHRestaurant.collection.insertOne({

            _id: ahRestaurantObjectId,

            empresaId: ahCompanyId,

            restaurantId: ahRestaurantId,

            nombreRestaurante:
              "Restaurante Sintetico AH",

            correo:
              "ah-" + ahId + "@example.com",

            usuarioAdmin: "ah_owner_" + ahId,

            passwordAdmin: ahHash,

            tokenVersion: 2,

            estadoSuscripcion: "activa"

          });

          await AHAdmin.collection.insertOne({

            _id: ahAdminId,

            restaurantId: ahRestaurantId,

            usuario: "ah_admin_" + ahId,

            password: ahHash,

            tokenVersion: 3

          });

          await AHPersonal.collection.insertOne({

            _id: ahWaiterId,

            restaurantId: ahRestaurantId,

            empresaId: ahCompanyId,

            sedeId: ahBranchId,

            nombre: "Mesero Sintetico",

            usuario: "ah_waiter_" + ahId,

            password: ahHash,

            cargo: "mesero",

            estado: "activo",

            salario: 0,

            tokenVersion: 4

          });

          async function ahLogin(
            route, usuario, password
          ) {

            const response = await fetch(

              regOrigin +
              "/af-auth-test" +
              route,

              {

                method: "POST",

                headers: {
                  "Content-Type": "application/json"
                },

                body: JSON.stringify({
                  usuario,
                  password
                }),

                redirect: "error",

                signal:
                  AbortSignal.timeout(10000)

              }

            );

            return {

              status: response.status,

              body: await response.json()

            };

          }

          function ahPrivacy(value) {

            if (typeof value === "string") {

              assert.ok(

                value !== ahPassword &&
                value !== ahHash,

                "AH credencial expuesta"

              );

              return;

            }

            if (!value || typeof value !== "object") {
              return;
            }

            for (const [key, item] of
              Object.entries(value)) {

              assert.ok(

                ![
                  "password",
                  "passwordadmin",
                  "passwordhash",
                  "contrasena",
                  "contraseña"
                ].includes(key.toLowerCase()),

                "AH campo privado expuesto"

              );

              ahPrivacy(item);

            }

          }

          const ahProfiles = [

            {

              label: "ADMIN",

              route: "/admin/login",

              usuario: "ah_admin_" + ahId,

              identityType: "ADMIN",

              subject: ahAdminId,

              tokenVersion: 3,

              rol: "DUEÑO"

            },

            {

              label: "RESTAURANTE",

              route: "/admin/login",

              usuario: "ah_owner_" + ahId,

              identityType: "RESTAURANTE",

              subject: ahRestaurantObjectId,

              tokenVersion: 2,

              rol: "DUEÑO"

            },

            {

              label: "MESERO",

              route: "/mesero/login",

              usuario: "ah_waiter_" + ahId,

              identityType: "PERSONAL",

              subject: ahWaiterId,

              tokenVersion: 4,

              rol: "EMPLEADO"

            }

          ];

          const ahSessions = new Map();

          for (const profile of ahProfiles) {

            const rejected = await ahLogin(

              profile.route,

              profile.usuario,

              ahWrongPassword

            );

            assert.equal(
              rejected.status,
              401
            );

            assert.equal(
              rejected.body.ok,
              false
            );

            assert.equal(
              Object.hasOwn(
                rejected.body, "token"
              ),
              false
            );

            ahPrivacy(rejected.body);

            console.log(
              "AH PASSWORD RECHAZADA: " +
              profile.label
            );

            const accepted = await ahLogin(

              profile.route,

              profile.usuario,

              ahPassword

            );

            assert.equal(
              accepted.status,
              200
            );

            assert.equal(
              accepted.body.ok,
              true
            );

            assert.equal(
              typeof accepted.body.token,
              "string"
            );

            ahPrivacy(accepted.body);

            console.log(
              "AH LOGIN APROBADO: " +
              profile.label
            );

            const claims =
              require("jsonwebtoken").verify(

                accepted.body.token,

                process.env.JWT_SECRET,

                {
                  algorithms: ["HS256"]
                }

              );

            assert.equal(
              claims.identityType,
              profile.identityType
            );

            assert.equal(
              claims.sub,
              String(profile.subject)
            );

            assert.equal(
              claims.empresaId,
              String(ahCompanyId)
            );

            assert.equal(
              claims.sedeId,
              String(ahBranchId)
            );

            assert.equal(
              claims.restaurantId,
              ahRestaurantId
            );

            assert.equal(
              claims.tokenVersion,
              profile.tokenVersion
            );

            assert.equal(
              claims.rol,
              profile.rol
            );

            assert.ok(claims.exp > claims.iat);

            ahSessions.set(
              profile.label,
              accepted.body.token
            );

            console.log(
              "AH JWT APROBADO: " +
              profile.label
            );

          }

          async function ahGet(path, token) {

            return fetch(

              regOrigin + path,

              {

                headers: {
                  Authorization:
                    "Bearer " + token
                },

                cache: "no-store",

                redirect: "error",

                signal:
                  AbortSignal.timeout(5000)

              }

            );

          }

          for (const label of [
            "ADMIN", "RESTAURANTE"
          ]) {

            const profile = await ahGet(

              "/api/onboarding/me",

              ahSessions.get(label)

            );

            assert.equal(

              profile.status,

              200,

              "AH contexto historico incompatible: " +
              label

            );

            const body = await profile.json();

            assert.equal(body.ok, true);

            assert.equal(
              body.empresaId,
              String(ahCompanyId)
            );

            assert.equal(
              body.sedeId,
              String(ahBranchId)
            );

            assert.equal(
              body.rol,
              "DUEÑO"
            );

            assert.equal(
              body.restaurantId,
              ahRestaurantId
            );

            ahPrivacy(body);

            console.log(
              "AH CONTEXTO APROBADO: " + label
            );

            const centers = await ahGet(

              "/api/costos/centros",

              ahSessions.get(label)

            );

            assert.equal(
              centers.status,
              200
            );

            const centerBody =
              await centers.json();

            assert.equal(centerBody.ok, true);

            assert.ok(
              Array.isArray(centerBody.datos)
            );

            assert.equal(
              centerBody.datos.length,
              0
            );

            console.log(
              "AH COSTOS AUTORIZADO: " + label
            );

          }

          // El mesero no puede obtener privilegios
          // de dueño ni consultar centros de costo.

          const waiterToken =
            ahSessions.get("MESERO");

          const waiterCosts = await ahGet(

            "/api/costos/centros",

            waiterToken

          );

          assert.equal(

            waiterCosts.status,

            403,

            "AH mesero obtuvo acceso financiero"

          );

          console.log(
            "AH MESERO SIN ACCESO FINANCIERO"
          );

          const waiterWrite = await fetch(

            regOrigin + "/api/costos/centros",

            {

              method: "POST",

              headers: {

                Authorization:
                  "Bearer " + waiterToken,

                "Content-Type":
                  "application/json"

              },

              body: JSON.stringify({

                operationId:
                  loginCrypto.randomUUID(),

                codigo: "AH-NO-AUTORIZADO",

                nombre: "Centro no autorizado"

              }),

              redirect: "error",

              signal:
                AbortSignal.timeout(5000)

            }

          );

          assert.equal(
            waiterWrite.status,
            403
          );

          assert.equal(

            await Centro.collection.countDocuments({

              empresaId: ahCompanyId,

              codigo: "AH-NO-AUTORIZADO"

            }),

            0

          );

          console.log(
            "AH MESERO SIN ESCRITURA FINANCIERA"
          );

          const deactivated =
            await AHPersonal.collection.updateOne(

              {

                _id: ahWaiterId,

                restaurantId: ahRestaurantId,

                estado: "activo"

              },

              {

                $set: {
                  estado: "inactivo"
                }

              }

            );

          assert.equal(
            deactivated.modifiedCount,
            1
          );

          const inactiveLogin =
            await ahLogin(

              "/mesero/login",

              "ah_waiter_" + ahId,

              ahPassword

            );

          assert.equal(
            inactiveLogin.status,
            401
          );

          assert.equal(
            inactiveLogin.body.ok,
            false
          );

          assert.equal(
            Object.hasOwn(
              inactiveLogin.body, "token"
            ),
            false
          );

          console.log(
            "AH MESERO INACTIVO: RECHAZADO"
          );

          const ahAdminPersisted =
            await AHAdmin.collection.findOne({
              _id: ahAdminId
            });

          const ahRestaurantPersisted =
            await AHRestaurant.collection.findOne({
              _id: ahRestaurantObjectId
            });

          const ahWaiterPersisted =
            await AHPersonal.collection.findOne({
              _id: ahWaiterId
            });

          assert.ok(
            ahAdminPersisted.password === ahHash
          );

          assert.ok(
            ahRestaurantPersisted.passwordAdmin === ahHash
          );

          assert.ok(
            ahWaiterPersisted.password === ahHash
          );

          console.log(
            "AH TRES HASHES CONSERVADOS"
          );

          /*
           * GRUK V2000-P0-01AH-R1.
           * Pruebas negativas del enlace historico.
           */

          async function assertLegacyCostsRejected(label) {

            const response = await ahGet(
              "/api/costos/centros",
              ahSessions.get(label)
            );

            assert.ok(
              [401, 403].includes(response.status),
              "Vinculacion alterada no rechazada: " + label
            );

            const body = await response.json();

            assert.equal(body.ok, false);

            assert.equal(
              Object.hasOwn(body, "datos"),
              false
            );

          }

          // Alterar exclusivamente la vinculacion
          // de un restaurante sintetico temporal.

          const movedRestaurant =
            await AHRestaurant.collection.updateOne(

              {
                _id: ahRestaurantObjectId,
                empresaId: ahCompanyId,
                restaurantId: ahRestaurantId
              },

              {
                $set: {
                  empresaId: company._id
                }
              }

            );

          assert.equal(
            movedRestaurant.modifiedCount, 1
          );

          try {

            await assertLegacyCostsRejected("ADMIN");

            await assertLegacyCostsRejected("RESTAURANTE");

            console.log(
              "AH-R1 EMPRESA ALTERADA: RECHAZADA"
            );

          } finally {

            const restoredRestaurant =
              await AHRestaurant.collection.updateOne(

                {
                  _id: ahRestaurantObjectId,
                  empresaId: company._id
                },

                {
                  $set: {
                    empresaId: ahCompanyId
                  }
                }

              );

            assert.equal(
              restoredRestaurant.modifiedCount, 1
            );

          }

          // Una vinculacion ambigua tampoco
          // puede otorgar autorizacion financiera.

          const duplicateBranch =
            new mongoose.Types.ObjectId();

          await RegSede.collection.insertOne({

            _id: duplicateBranch,

            empresaId: ahCompanyId,

            restauranteId: ahRestaurantId,

            nombreSede: "Sede ambigua sintetica",

            codigoSede: "ah_duplicada_" + ahId

          });

          try {

            await assertLegacyCostsRejected("ADMIN");

            await assertLegacyCostsRejected("RESTAURANTE");

            console.log(
              "AH-R1 SEDE AMBIGUA: RECHAZADA"
            );

          } finally {

            const removed =
              await RegSede.collection.deleteOne({

                _id: duplicateBranch,

                empresaId: ahCompanyId,

                codigoSede: "ah_duplicada_" + ahId

              });

            assert.equal(removed.deletedCount, 1);

          }

          // Confirmar que el acceso legitimo
          // permanece disponible.

          for (const label of [
            "ADMIN", "RESTAURANTE"
          ]) {

            const restoredAccess = await ahGet(

              "/api/costos/centros",

              ahSessions.get(label)

            );

            assert.equal(restoredAccess.status, 200);

            const body =
              await restoredAccess.json();

            assert.equal(body.ok, true);

            assert.ok(Array.isArray(body.datos));

            assert.equal(body.datos.length, 0);

          }

          console.log(
            "AH-R1 VINCULACION LEGITIMA: APROBADA"
          );

          /*
           * GRUK V2000-P0-01AI.
           * Escrituras financieras con identidades
           * historicas reales y revocables.
           */

          assert.equal(
            process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
            "LOCAL_EPHEMERAL_ONLY"
          );

          assert.match(
            mongoose.connection.name,
            /^gruk_costos_test_[a-f0-9]{32}$/
          );

          async function aiCreateCenter(token, payload) {

            const response = await fetch(
              regOrigin + "/api/costos/centros",
              {
                method: "POST",
                headers: {
                  Authorization: "Bearer " + token,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify(payload),
                redirect: "error",
                signal: AbortSignal.timeout(10000)
              }
            );

            return {
              status: response.status,
              body: await response.json()
            };

          }

          const aiActors = [
            {
              label: "ADMIN",
              subject: ahAdminId,
              model: AHAdmin,
              version: 3,
              codigo: "AI-ADMIN"
            },
            {
              label: "RESTAURANTE",
              subject: ahRestaurantObjectId,
              model: AHRestaurant,
              version: 2,
              codigo: "AI-RESTAURANTE"
            }
          ];

          const aiCreated = new Map();

          for (const actor of aiActors) {

            const token =
              ahSessions.get(actor.label);

            const payload = {
              operationId: loginCrypto.randomUUID(),
              codigo: actor.codigo,
              nombre: "Centro sintetico " + actor.label
            };

            const response =
              await aiCreateCenter(token, payload);

            assert.ok(
              [200, 201].includes(response.status),
              "AI escritura historica rechazada: " +
                actor.label
            );

            assert.equal(response.body.ok, true);

            assert.equal(
              response.body.confirmado,
              true
            );

            assert.equal(
              response.body.operationId,
              payload.operationId
            );

            assert.equal(
              response.body.revision,
              0
            );

            assert.match(
              response.body.resourceId,
              /^[a-f0-9]{24}$/
            );

            const centerId =
              new mongoose.Types.ObjectId(
                response.body.resourceId
              );

            const persisted =
              await Centro.collection.findOne({
                _id: centerId,
                empresaId: ahCompanyId,
                sedeId: ahBranchId
              });

            assert.ok(persisted);

            assert.equal(
              persisted.codigo,
              actor.codigo
            );

            assert.equal(
              String(persisted.creadoPor),
              String(actor.subject)
            );

            assert.equal(
              persisted.creadoPorTipo,
              actor.label
            );

            assert.equal(
              persisted.revision,
              0
            );

            console.log(
              "AI ESCRITURA APROBADA: " +
                actor.label
            );

            const evidence =
              await Operacion.collection.findOne({
                empresaId: ahCompanyId,
                sedeId: ahBranchId,
                operationId: payload.operationId,
                resourceId: centerId
              });

            assert.ok(evidence);

            assert.equal(
              String(evidence.actorId),
              String(actor.subject)
            );

            assert.equal(
              evidence.actorTipo,
              actor.label
            );

            assert.equal(
              evidence.resultado,
              "CONFIRMADO"
            );

            assert.equal(
              evidence.revisionPosterior,
              0
            );

            assert.match(
              evidence.hashPosterior,
              /^[a-f0-9]{64}$/
            );

            console.log(
              "AI RESPONSABLE ACREDITADO: " +
                actor.label
            );

            const repeated =
              await aiCreateCenter(token, payload);

            assert.ok(
              [200, 201].includes(repeated.status)
            );

            assert.equal(repeated.body.ok, true);

            assert.equal(
              repeated.body.confirmado,
              true
            );

            assert.equal(
              repeated.body.repetido,
              true
            );

            assert.equal(
              repeated.body.resourceId,
              response.body.resourceId
            );

            assert.equal(
              await Centro.collection.countDocuments({
                empresaId: ahCompanyId,
                sedeId: ahBranchId,
                codigo: actor.codigo
              }),
              1
            );

            assert.equal(
              await Operacion.collection.countDocuments({
                empresaId: ahCompanyId,
                operationId: payload.operationId
              }),
              1
            );

            console.log(
              "AI IDEMPOTENCIA APROBADA: " +
                actor.label
            );

            aiCreated.set(actor.label, {
              token,
              payload,
              centerId
            });

          }

          // Una identidad distinta no puede
          // apropiarse de la evidencia de otra.

          const aiForeignReplay =
            await aiCreateCenter(
              aiCreated.get("RESTAURANTE").token,
              aiCreated.get("ADMIN").payload
            );

          assert.ok(
            [403, 409].includes(aiForeignReplay.status),
            "AI reintento de otro actor no rechazado"
          );

          assert.equal(aiForeignReplay.body.ok, false);

          console.log(
            "AI EVIDENCIA DE OTRO ACTOR: PROTEGIDA"
          );

          // Comprobar que cada centro permanece
          // dentro de su empresa y sede.

          const aiOwnCenters = await ahGet(
            "/api/costos/centros",
            aiCreated.get("ADMIN").token
          );

          assert.equal(aiOwnCenters.status, 200);

          const aiOwnBody = await aiOwnCenters.json();

          assert.equal(aiOwnBody.ok, true);

          assert.deepEqual(
            aiOwnBody.datos.map(x => x.codigo).sort(),
            ["AI-ADMIN", "AI-RESTAURANTE"]
          );

          const aiForeignCenters = await ahGet(
            "/api/costos/centros",
            renewed.body.token
          );

          assert.equal(aiForeignCenters.status, 200);

          const aiForeignBody =
            await aiForeignCenters.json();

          assert.equal(aiForeignBody.ok, true);

          assert.ok(
            aiForeignBody.datos.every(
              x => !["AI-ADMIN", "AI-RESTAURANTE"]
                .includes(x.codigo)
            )
          );

          console.log(
            "AI ESCRITURAS AISLADAS POR EMPRESA"
          );

          // Revocar ambos perfiles historicos.
          // No se restauran versiones anteriores.

          for (const actor of aiActors) {

            const saved =
              aiCreated.get(actor.label);

            const revoked =
              await actor.model.collection.updateOne(
                {
                  _id: actor.subject,
                  restaurantId: ahRestaurantId,
                  tokenVersion: actor.version
                },
                {
                  $inc: { tokenVersion: 1 }
                }
              );

            assert.equal(revoked.modifiedCount, 1);

            const deniedRead = await ahGet(
              "/api/costos/centros",
              saved.token
            );

            assert.equal(
              deniedRead.status,
              401
            );

            const deniedPayload = {
              operationId: loginCrypto.randomUUID(),
              codigo: "AI-REV-" + actor.label,
              nombre: "Operacion revocada"
            };

            const deniedWrite =
              await aiCreateCenter(
                saved.token,
                deniedPayload
              );

            assert.equal(
              deniedWrite.status,
              401
            );

            assert.equal(
              deniedWrite.body.ok,
              false
            );

            const deniedReplay =
              await aiCreateCenter(
                saved.token,
                saved.payload
              );

            assert.equal(
              deniedReplay.status,
              401
            );

            assert.equal(
              await Centro.collection.countDocuments({
                empresaId: ahCompanyId,
                sedeId: ahBranchId,
                codigo: deniedPayload.codigo
              }),
              0
            );

            assert.equal(
              await Operacion.collection.countDocuments({
                empresaId: ahCompanyId,
                operationId: deniedPayload.operationId
              }),
              0
            );

            console.log(
              "AI REVOCACION LECTURA ESCRITURA: " +
                actor.label
            );

          }

          console.log(
            "AI OPERACIONES REVOCADAS SIN PERSISTENCIA"
          );

          /*
           * Formulario real en Chrome.
           * Cuenta sintetica creada en AE.
           */

          assert.equal(
            process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
            "LOCAL_EPHEMERAL_ONLY"
          );

          assert.match(
            mongoose.connection.name,
            /^gruk_costos_test_[a-f0-9]{32}$/
          );



          /*
           * GRUK V2000-P0-01AJ-R1.
           * Verificacion HTTP del formulario original.
           */

          const ajLoginUrl =
            new URL("/login-empresa.html", regOrigin).href;

          const ajHttpPage = await fetch(

            ajLoginUrl,

            {
              redirect: "error",
              cache: "no-store",
              signal: AbortSignal.timeout(5000)
            }

          );

          assert.equal(
            ajHttpPage.status,
            200,
            "AJ-R1 formulario no servido por HTTP"
          );

          const ajServedHTML =
            Buffer.from(await ajHttpPage.arrayBuffer());

          const ajOriginalHTML =
            require("node:fs").readFileSync(
              require("node:path").resolve(
                __dirname,
                "../../public/login-empresa.html"
              )
            );

          assert.ok(
            ajServedHTML.equals(ajOriginalHTML),
            "AJ-R1 HTML servido no coincide con el original"
          );

          console.log(
            "AJ-R1 HTML ORIGINAL POR HTTP: APROBADO"
          );

          const alSocketResponse = await fetch(
            regOrigin + "/socket.io/socket.io.js",
            {
              redirect: "error",
              cache: "no-store",
              signal: AbortSignal.timeout(5000)
            }
          );

          assert.equal(alSocketResponse.status, 200);

          const alSocketBytes = Buffer.from(
            await alSocketResponse.arrayBuffer()
          );

          const alSocketOriginal =
            require("node:fs").readFileSync(
              require("node:path").resolve(
                require("node:path").dirname(
                  require.resolve("socket.io")
                ),
                "../client-dist/socket.io.js"
              )
            );

          assert.ok(
            alSocketBytes.equals(alSocketOriginal)
          );

          console.log(
            "AL-R3 CLIENTE SOCKET ORIGINAL: APROBADO"
          );



          await withChrome(
            regOrigin,
            async ajBrowser => {

              async function ajWait(expression) {

                const deadline = Date.now() + 20000;
                let lastError = "NONE";

                while (Date.now() < deadline) {

                  try {

                    const result =
                      await ajBrowser.evaluate(expression);

                    if (result) return result;

                  } catch (error) {

                    if (ajBrowser.requestError) {
                      throw ajBrowser.requestError;
                    }

                    const message =
                      String(error?.message || "");

                    lastError =
                      message.startsWith("CDP_COMMAND_FAILED:")
                        ? message
                        : message.startsWith("CDP_SOCKET_NOT_OPEN:")
                          ? "CDP_SOCKET_NOT_OPEN"
                          : message.startsWith("CDP_COMMAND_TIMEOUT:")
                            ? "CDP_COMMAND_TIMEOUT"
                            : "EVALUATION_FAILED";

                    if (lastError === "CDP_SOCKET_NOT_OPEN") {
                      throw Error(lastError);
                    }

                  }

                  await new Promise(
                    resolve => setTimeout(resolve, 150)
                  );

                }



                // Registrar solamente metadatos.
                // Nunca contrasenas, tokens ni HTML completo.

                try {

                  const diagnostic =
                    await ajBrowser.evaluate(`
                      (() => {

                        const ids = [
                          "login",
                          "usuario",
                          "password",
                          "entrar",
                          "msg",
                          "aj-login-destination"
                        ];

                        return {

                          protocol: location.protocol,

                          pathname:
                            location.pathname.split("?")[0],

                          sameOrigin:
                            location.origin ===
                              ${JSON.stringify(regOrigin)},

                          readyState:
                            document.readyState,

                          elements:
                            Object.fromEntries(
                              ids.map(id => [
                                id,
                                !!document.getElementById(id)
                              ])
                            ),

                          forms: document.forms.length,

                          scripts: document.scripts.length,

                          passwordInput:
                            !!document.querySelector(
                              'input[type="password"]'
                            ),

                          documentLength:
                            document.documentElement
                              ?.outerHTML.length ?? 0,

                          tokenPresent:
                            !!localStorage.getItem(
                              "grukAuthToken"
                            )

                        };

                      })()
                    `);

                  console.log(
                    "AJ-R1 DIAGNOSTICO DOM " +
                    JSON.stringify(diagnostic)
                  );

                } catch (diagnosticError) {

                  console.log(
                    "AJ-R1 CONTEXTO DOM NO DISPONIBLE"
                  );

                }



                throw new Error(
                  "AJ-R5 espera agotada:" + lastError
                );

              }


              // GRUK V2000-P0-01AJ-R4.
              const ajInitialState =
                await ajBrowser.evaluate(`
                  ({
                    login: location.pathname === "/login-empresa.html",
                    token: !!localStorage.getItem("grukAuthToken"),
                    session: !!sessionStorage.getItem("grukEnterpriseToken")
                  })
                `);

              assert.equal(ajInitialState.login, true);
              assert.equal(ajInitialState.token, false);
              assert.equal(ajInitialState.session, false);

              console.log(
                "AJ-R5 LOGIN EMPRESARIAL Y SESION LIMPIA"
              );

              await ajWait(`
                location.pathname === "/login-empresa.html" &&
                document.readyState === "complete" &&
                !!document.getElementById("login") &&
                !!document.getElementById("usuario") &&
                !!document.getElementById("password") &&
                !!document.getElementById("entrar")
              `);

              console.log(
                "AJ FORMULARIO ORIGINAL: CARGADO"
              );

              async function ajSubmit(password) {

                await ajBrowser.evaluate(`
                  (() => {

                    const user =
                      document.getElementById("usuario");

                    const pass =
                      document.getElementById("password");

                    user.value =
                      ${JSON.stringify(registration.usuario)};

                    pass.value =
                      ${JSON.stringify(password)};

                    user.dispatchEvent(
                      new Event("input", { bubbles: true })
                    );

                    pass.dispatchEvent(
                      new Event("input", { bubbles: true })
                    );

                    document.getElementById("entrar").click();

                    return true;

                  })()
                `);

              }


              assert.equal(
                process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
                "LOCAL_EPHEMERAL_ONLY"
              );

              assert.match(
                mongoose.connection.name,
                /^gruk_costos_test_[a-f0-9]{32}$/
              );

              async function akCentral(usuario, password) {
                const response = await fetch(
                  regOrigin + "/api/onboarding/login",
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                      usuario, password
                    }),
                    redirect: "error",
                    signal: AbortSignal.timeout(10000)
                  }
                );
                return {
                  status: response.status,
                  body: await response.json()
                };
              }

              // Identidades historicas legitimamente
              // autenticadas por la ruta central.

              for (const account of [
                {
                  usuario: "ah_admin_" + ahId,
                  type: "ADMIN",
                  subject: ahAdminId
                },
                {
                  usuario: "ah_owner_" + ahId,
                  type: "RESTAURANTE",
                  subject: ahRestaurantObjectId
                }
              ]) {
                const access = await akCentral(
                  account.usuario, ahPassword
                );

                assert.equal(access.status, 200);
                assert.equal(access.body.ok, true);

                const claims =
                  require("jsonwebtoken").verify(
                    access.body.token,
                    process.env.JWT_SECRET,
                    { algorithms: ["HS256"] }
                  );

                assert.equal(
                  claims.identityType, account.type
                );
                assert.equal(
                  claims.sub, String(account.subject)
                );

                const profile = await ahGet(
                  "/api/onboarding/me",
                  access.body.token
                );

                assert.equal(profile.status, 200);

                const context = await profile.json();

                assert.equal(context.ok, true);
                assert.equal(
                  context.empresaId,
                  String(ahCompanyId)
                );
                assert.equal(
                  context.sedeId,
                  String(ahBranchId)
                );

                console.log(
                  "AK-R2 ACCESO CENTRAL: " + account.type
                );
              }

              assert.equal(
                await loginBcrypt.compare(
                  ahPassword, storedHash
                ),
                false
              );

              const collision =
                await AHAdmin.collection.updateOne(
                  {
                    _id: ahAdminId,
                    restaurantId: ahRestaurantId
                  },
                  {
                    $set: {
                      usuario: registration.usuario
                    }
                  }
                );

              assert.equal(
                collision.modifiedCount, 1
              );

              const akRequestsBefore =
                akDirectLegacyRequests;

              try {
                const historical = await ahLogin(
                  "/admin/login",
                  registration.usuario,
                  ahPassword
                );

                assert.equal(historical.status, 200);

                const rejected = await akCentral(
                  registration.usuario,
                  ahPassword
                );

                assert.equal(rejected.status, 401);
                assert.equal(
                  Object.hasOwn(rejected.body, "token"),
                  false
                );

                console.log(
                  "AK-R2 COLISION CENTRAL: RECHAZADA"
                );

                await ajSubmit(ahPassword);


              await ajWait(`
                location.pathname === "/login-empresa.html" &&
                !document.getElementById("entrar").disabled &&
                !!document.getElementById("msg")?.textContent.trim()
              `);

              const invalidState =
                await ajBrowser.evaluate(`
                  ({
                    login: location.pathname === "/login-empresa.html",
                    token: !!localStorage.getItem("grukAuthToken"),
                    session: !!sessionStorage.getItem("grukEnterpriseToken")
                  })
                `);

              assert.equal(invalidState.login, true);
              assert.equal(invalidState.token, false);
              assert.equal(invalidState.session, false);

              assert.equal(
                akDirectLegacyRequests,
                akRequestsBefore,
                "Fallback alternativo detectado"
              );

              console.log(
                "AK-R2 NAVEGADOR SIN FALLBACK"
              );

              } finally {
                const restored =
                  await AHAdmin.collection.updateOne(
                    {
                      _id: ahAdminId,
                      usuario: registration.usuario,
                      restaurantId: ahRestaurantId
                    },
                    {
                      $set: {
                        usuario: "ah_admin_" + ahId
                      }
                    }
                  );

                assert.equal(
                  restored.modifiedCount, 1
                );
              }


              console.log(
                "AJ CREDENCIALES INCORRECTAS: RECHAZADAS"
              );

              await ajSubmit(regPassword);

              await ajWait(`
                location.pathname === "/admin.html" &&
                !!document.getElementById("menuAdminGRUK") && !!document.getElementById("contenidoPrincipalGRUK")
              `);

              console.log(
                "AJ REDIRECCION ADMIN: APROBADA"
              );

              const session =
                await ajBrowser.evaluate(`
                  (async () => {

                    const token =
                      localStorage.getItem("grukAuthToken");

                    const enterpriseToken =
                      sessionStorage.getItem("grukEnterpriseToken");

                    const identity = JSON.parse(
                      sessionStorage.getItem("grukEnterpriseIdentity")
                        || "null"
                    );

                    if (!token || !identity) {
                      return { authenticated: false };
                    }

                    const response = await fetch(
                      "/api/onboarding/me",
                      {
                        headers: {
                          Authorization: "Bearer " + token
                        },
                        cache: "no-store",
                        redirect: "error"
                      }
                    );

                    const context = await response.json();

                    return {
                      authenticated: response.ok && context.ok,
                      tokensMatch: token === enterpriseToken,
                      empresaId: context.empresaId,
                      sedeId: context.sedeId,
                      rol: context.rol,
                      restaurantId: context.restaurantId,
                      legacyAdmin:
                        localStorage.getItem("adminRestaurantId") !== null,
                      legacyRestaurant:
                        localStorage.getItem("restaurantId") !== null
                    };

                  })()
                `);

              assert.equal(session.authenticated, true);
              assert.equal(session.tokensMatch, true);

              assert.equal(
                session.empresaId,
                String(company._id)
              );

              assert.equal(
                session.sedeId,
                String(branch._id)
              );

              assert.equal(session.rol, "DUEÑO");
              assert.equal(session.restaurantId, null);
              assert.equal(session.legacyAdmin, false);
              assert.equal(session.legacyRestaurant, false);


              assert.equal(
                akDirectLegacyRequests,
                akRequestsBefore
              );

              console.log(
                "AK-R2 LOGIN UNICO: APROBADO"
              );
console.log(
                "AJ SESION EMPRESARIAL REAL: APROBADA"
              );

              console.log(
                "AJ CONTEXTO RETAIL SIN RESTAURANTE: APROBADO"
              );


              const alInitialDiagnostic =
                await ajBrowser.evaluate(`
                  ({
                    socketIO: typeof io,
                    chart: typeof Chart,
                    registry: typeof GRUKModuleRegistry,
                    api: typeof cargarContextoEmpresaGRUK,
                    adminReady:
                      typeof adminReadyGRUK !== "undefined"
                        ? adminReadyGRUK : null,
                    contextPresent:
                      typeof contextoEmpresaGRUK !== "undefined"
                        && !!contextoEmpresaGRUK,
                    scripts: document.scripts.length
                  })
                `);

              console.log(
                "AL-R3 DEPENDENCIAS " +
                JSON.stringify(alInitialDiagnostic)
              );

              await ajWait(`
                typeof adminReadyGRUK !== "undefined" &&
                adminReadyGRUK === true &&
                typeof contextoEmpresaGRUK !== "undefined" &&
                !!contextoEmpresaGRUK
              `);

              const alContext =
                await ajBrowser.evaluate(`
                  (() => {
                    const context = contextoEmpresaGRUK;

                    const controls = [
                      ...document.querySelectorAll(
                        "#menuAdminGRUK button"
                      )
                    ];

                    function visibleModule(name) {
                      const control = controls.find(
                        x => (x.getAttribute("onclick") || "")
                          .includes("cargarModuloGRUK('" + name + "')")
                      );

                      return !!control &&
                        getComputedStyle(control).display !== "none";
                    }

                    return {
                      ready: adminReadyGRUK === true,
                      empresaId: context.empresaId,
                      sedeId: context.sedeId,
                      restaurantId: context.restaurantId,
                      rol: context.rol,
                      tenant: document.getElementById(
                        "gruk-tenant"
                      ).textContent,
                      costos: visibleModule("costos"),
                      inventario: visibleModule("inventario"),
                      restaurante: visibleModule("restaurante"),
                      recetas: visibleModule("recetas")
                    };
                  })()
                `);

              assert.equal(alContext.ready, true);

              assert.equal(
                alContext.empresaId,
                String(company._id)
              );

              assert.equal(
                alContext.sedeId,
                String(branch._id)
              );

              assert.equal(alContext.rol, "DUEÑO");
              assert.equal(alContext.restaurantId, null);

              assert.equal(
                alContext.tenant,
                company.nombre
              );

              assert.equal(alContext.costos, true);
              assert.equal(alContext.inventario, true);
              assert.equal(alContext.restaurante, false);
              assert.equal(alContext.recetas, false);

              console.log(
                "AL ADMINISTRADOR ORIGINAL: INICIALIZADO"
              );

              console.log(
                "AL IDENTIDAD EMPRESARIAL: VERIFICADA"
              );

              console.log(
                "AL MODULOS RETAIL: VERIFICADOS"
              );

              // GRUK V2000-P0-01AM.

              const amClicked = await ajBrowser.evaluate(`
                (() => {
                  const button = [
                    ...document.querySelectorAll(
                      "#menuAdminGRUK button"
                    )
                  ].find(
                    element =>
                      (element.getAttribute("onclick") || "")
                        .includes("cargarModuloGRUK('costos')")
                  );

                  if (
                    !button ||
                    button.disabled ||
                    getComputedStyle(button).display === "none"
                  ) return false;

                  button.click();
                  return true;
                })()
              `);

              assert.equal(amClicked, true);

              console.log(
                "AM MENU ORIGINAL COSTOS: ACTIVADO"
              );

              await ajWait(`
                !!document.querySelector(
                  "#contenidoPrincipalGRUK #grukCostosAdminActions"
                )
              `);

              console.log(
                "AM MODULO COSTOS ORIGINAL: CARGADO"
              );

              await ajWait(`
                (() => {
                  const button = document.querySelector(
                    '#grukCostosAdminActions [data-gruk-cost-admin="load"]'
                  );
                  return !!button && !button.disabled;
                })()
              `);

              const amLoaded = await ajBrowser.evaluate(`
                (() => {
                  performance.clearResourceTimings();

                  const button = document.querySelector(
                    '#grukCostosAdminActions [data-gruk-cost-admin="load"]'
                  );

                  if (!button || button.disabled) return false;
                  button.click();

                  return true;
                })()
              `);

              assert.equal(amLoaded, true);

              await ajWait(`
                (() => {
                  const entries =
                    performance.getEntriesByType("resource");

                  return [
                    "/api/costos/centros",
                    "/api/costos/gastos-elegibles"
                  ].every(path =>
                    entries.some(entry => {
                      const url = new URL(entry.name);
                      return url.origin === location.origin &&
                        url.pathname === path &&
                        entry.responseStatus === 200;
                    })
                  );
                })()
              `);

              console.log(
                "AM CONSULTAS CENTRALES: HTTP 200"
              );

              const amContext = await ajBrowser.evaluate(`
                ({
                  ready: adminReadyGRUK === true,
                  empresaId: contextoEmpresaGRUK.empresaId,
                  sedeId: contextoEmpresaGRUK.sedeId,
                  restaurantId: contextoEmpresaGRUK.restaurantId,
                  tokenPresente: !!localStorage.getItem("grukAuthToken"),
                  tokensCoinciden:
                    localStorage.getItem("grukAuthToken") ===
                    sessionStorage.getItem("grukEnterpriseToken")
                })
              `);

              assert.equal(amContext.ready, true);

              assert.equal(
                amContext.empresaId,
                String(company._id)
              );

              assert.equal(
                amContext.sedeId,
                String(branch._id)
              );

              assert.equal(amContext.restaurantId, null);
              assert.equal(amContext.tokenPresente, true);
              assert.equal(amContext.tokensCoinciden, true);

              console.log(
                "AM SESION Y AISLAMIENTO: CONSERVADOS"
              );
              // GRUK V2000-P0-01AO-R1.
              {

                // GRUK V2000-P0-01AO-R4.

                // GRUK V2000-P0-01AP.
                let aoStep = 0;
                let apCancelNext = false;
                let apCancelled = 0;


                const browser = {
                  async evaluate(expression) {
                    const number = ++aoStep;

                    const category =
                      expression.includes("grukBrowserTest.choose")
                        ? "SELECCION"
                      : expression.includes("grukBrowserTest.fill")
                        ? "CAMPO"
                      : expression.includes("grukBrowserTest.click")
                        ? "BOTON"
                      : expression.includes("grukBrowserTest.status")
                        ? "ESTADO"
                      : "EVALUACION";

                    const offset = ajBrowser.events.length;

                    console.log(
                      "AO-R4 PASO " + number + " " +
                      category + " INICIO"
                    );

                    let dialog = false;
                    let handling = null;

                    const timer = setInterval(() => {
                      const event = ajBrowser.events
                        .slice(offset)
                        .find(x =>
                          x.method === "Page.javascriptDialogOpening"
                        );

                      if (!event || handling) return;

                      dialog = true;

                      const type = event.params?.type;

                      console.log(
                        "AO-R4 DIALOGO DETECTADO: " +
                        (["alert", "confirm", "prompt", "beforeunload"]
                          .includes(type) ? type : "OTHER")
                      );

                      // GRUK V2000-P0-01AO-R5.
                      const permitted =
                        type === "confirm" &&
                        category === "BOTON" &&
                        expression ===
                          'window.grukBrowserTest.click("Confirmar operación")' &&
                        event.params?.url === regOrigin + "/admin.html";

                      handling = ajBrowser.send(
                        "Page.handleJavaScriptDialog",
                        { accept: permitted && !apCancelNext }
                      ).then(() => {
                        if (permitted) {
                          dialog = false;

                          if (apCancelNext) {
                            apCancelled++;
                            console.log("AP CANCELACION NATIVA: EJECUTADA");
                          } else {
                            console.log("AO-R5 CONFIRMACION NATIVA: ACEPTADA");
                          }

                        }
                      });

                    }, 100);

                    try {
                      const value =
                        await ajBrowser.evaluate(expression);

                      if (handling) await handling;

                      if (dialog) {
                        throw Error(
                          "AO-R4 DIALOGO BLOQUEANTE"
                        );
                      }

                      console.log(
                        "AO-R4 PASO " + number + " OK"
                      );

                      return value;

                    } catch (error) {
                      console.log(
                        "AO-R4 PASO FALLIDO: " +
                        number + " " + category
                      );

                      console.log(
                        "AO-R4 EVENTOS CDP: " +
                        JSON.stringify(
                          ajBrowser.events.slice(offset)
                            .slice(-25)
                            .map(x => x.method)
                        )
                      );

                      throw error;

                    } finally {
                      clearInterval(timer);
                    }
                  }
                };


                assert.equal(process.env.NODE_ENV, "test");
                assert.match(
                  mongoose.connection.name,
                  /^gruk_costos_test_[a-f0-9]{32}$/
                );

                const aoScope = {
                  empresaId: company._id,
                  sedeId: branch._id
                };

                const gastoId = await createExpense(
                  aoScope, 1000.01
                );

                const originalExpense =
                  await Gasto.collection.findOne({
                    _id: gastoId, ...aoScope
                  });

                assert.ok(originalExpense);

                const expenseCount =
                  await Gasto.countDocuments(aoScope);

                const codigo = "AO-" +
                  require("node:crypto")
                    .randomBytes(6)
                    .toString("hex").toUpperCase();

                let centerId, distributionId;
                const observed = [];

                async function browserUntil(predicate) {
                  for (let i = 0; i < 160; i++) {
                    if (await predicate()) return;
                    await new Promise(r => setTimeout(r, 125));
                  }
                  throw Error("AO-R1 ESPERA DOM AGOTADA");
                }

                async function evaluateCall(name, ...args) {
                  return browser.evaluate(
                    "window.grukBrowserTest." + name + "(" +
                    args.map(value => JSON.stringify(value))
                      .join(",") + ")"
                  );
                }

                async function ready() {
                  return browserUntil(async () => {
                    const status = await evaluateCall("status");

                    if (status.includes("no disponible") ||
                        status.includes("no confirmado")) {
                      throw Error("AO-R1 UI: " + status);
                    }

                    if (!status.includes("Información consultada"))
                      return false;

                    return browser.evaluate(`
                      (() => {
                        const panel = document.querySelector(
                          "#grukCostosAdminActions"
                        );
                        const select = panel?.querySelector(
                          "[data-gruk-cost-admin-body] select"
                        );
                        return Boolean(select && !select.disabled &&
                          select.value === "");
                      })()
                    `);
                  });
                }

                async function choose(action) {
                  await evaluateCall("choose", action);
                }

                async function fill(label, value) {
                  await evaluateCall("fill", label, String(value));
                }


                // GRUK V2000-P0-01AQ.
                async function aqSnapshot() {
                  return Promise.all(
                    [Centro, Distribucion, Operacion, Gasto].map(
                      model => model.collection.find(aoScope)
                        .sort({_id: 1}).toArray()
                    )
                  );
                }

                async function aqCancel(action) {
                  const before = await aqSnapshot();
                  const count = apCancelled;
                  apCancelNext = true;

                  try {
                    await evaluateCall("click", "Confirmar operación");
                  } finally {
                    apCancelNext = false;
                  }

                  assert.equal(apCancelled, count + 1);
                  assert.deepEqual(await aqSnapshot(), before);

                  console.log(
                    "AQ CANCELACION SIN CAMBIOS: " + action
                  );
                }

async function submit() {
                  const expression =
                    'document.querySelector("#grukCostosAdminActions")' +
                    '.dataset.grukCostGeneration';

                  const previous = await browser.evaluate(expression);
                  assert.ok(previous);

                  await evaluateCall("click", "Confirmar operación");

                  await browserUntil(async () => {
                    const status = await evaluateCall("status");

                    if (status.includes("no disponible") ||
                        status.includes("no confirmado")) {
                      throw Error("AO-R1 UI: " + status);
                    }

                    return await browser.evaluate(expression) !== previous
                      && status.includes("Información consultada");
                  });

                  await ready();
                }

await browser.evaluate(`

              window.grukBrowserTest = {

                panel() {

                  return document.querySelector(
                    "#grukCostosAdminActions"
                  );

                },

                status() {

                  return this.panel().querySelector(
                    "[data-gruk-cost-admin-status]"
                  ).textContent;

                },

                body() {

                  return this.panel().querySelector(
                    "[data-gruk-cost-admin-body]"
                  );

                },

                choose(action) {

                  const field =
                    this.body().querySelector("select");

                  if (!field) {

                    throw Error("SELECT_NOT_READY");

                  }

                  field.value = action;

                  field.dispatchEvent(

                    new Event("change", {
                      bubbles: true
                    })

                  );
                },

                fill(label, value) {

                  const fields = Array.from(

                    this.body().querySelectorAll("label")

                  );

                  const wrapper = fields.find(

                    field =>

                      field.querySelector("span")
                        ?.textContent === label

                  );

                  if (!wrapper) {

                    throw Error("FIELD_NOT_FOUND:" + label);

                  }

                  const input = wrapper.querySelector(
                    "input, select"
                  );

                  input.value = value;

                  if (input.value !== String(value)) {

                    const options = input.options
                      ? Array.from(input.options).map(option => ({
                          value: option.value,
                          label: option.textContent
                        }))
                      : [];

                    throw Error(

                      "FIELD_VALUE_REJECTED:" +
                      label +
                      ";EXPECTED=" + String(value) +
                      ";OPTIONS=" +
                      JSON.stringify(options.slice(0, 30)) +
                      ";OPTION_COUNT=" + options.length

                    );

                  }

                  input.dispatchEvent(

                    new Event("input", {
                      bubbles: true
                    })

                  );

                  input.dispatchEvent(

                    new Event("change", {
                      bubbles: true
                    })

                  );
                },

                click(text) {

                  const button = Array.from(

                    this.panel().querySelectorAll("button")

                  ).find(

                    item => item.textContent.trim() === text

                  );

                  if (!button || button.disabled) {

                    throw Error("BUTTON_NOT_AVAILABLE:" + text);

                  }

                  button.click();

                }

              };

              true;
            `);

                await ready();

                const aoGeneration =
                  await browser.evaluate(`
                    document.querySelector(
                      "#grukCostosAdminActions"
                    ).dataset.grukCostGeneration
                  `);

                assert.ok(aoGeneration);

                await browser.evaluate(`
                  (() => {
                    const button = document.querySelector(
                      '#grukCostosAdminActions [data-gruk-cost-admin="load"]'
                    );

                    if (!button || button.disabled) return false;

                    button.click();
                    return true;
                  })()
                `);

                await browserUntil(async () =>
                  await browser.evaluate(`
                    document.querySelector(
                      "#grukCostosAdminActions"
                    ).dataset.grukCostGeneration
                  `) !== aoGeneration
                );

                await ready();

                console.log("AO-R4 RECARGA COMPLETADA");

                console.log("AO-R1 GASTO SINTETICO PREPARADO");

await choose("createCenter");

            await fill(
              "Código del centro", codigo
            );

            await fill(

              "Nombre del centro",

              "Centro Chrome E2E"

            );


            const apBefore = await Operacion.countDocuments(aoScope);
            const apCenters = await Centro.countDocuments(aoScope);

            apCancelNext = true;

            try {
              await evaluateCall("click", "Confirmar operación");
            } finally {
              apCancelNext = false;
            }

            assert.equal(apCancelled, 1);

            assert.equal(
              await Operacion.countDocuments(aoScope),
              apBefore
            );

            assert.equal(
              await Centro.countDocuments(aoScope),
              apCenters
            );

            assert.equal(
              await Centro.countDocuments({...aoScope, codigo}),
              0
            );

            console.log("AP CANCELACION SIN PERSISTENCIA: APROBADA");

            await browser.evaluate(`
              document.querySelector(
                '#grukCostosAdminActions [data-gruk-cost-admin="load"]'
              ).click()
            `);

            await ready();
            await choose("createCenter");
            await fill("Código del centro", codigo);
            await fill("Nombre del centro", "Centro Chrome E2E");

            await submit();

            let center = await Centro.findOne({

              empresaId: aoScope.empresaId,

              sedeId: aoScope.sedeId,

              codigo

            }).lean();

            assert.ok(center);

            centerId = String(center._id);

            observed.push("CREAR_CENTRO");
console.log("AO-R1 CONTROL ADMIN: CREAR_CENTRO");

            await choose("updateCenter");

            await fill(
              "Centro activo", centerId
            );

            await fill(

              "Nuevo nombre",

              "Centro Chrome actualizado"

            );

            await aqCancel("updateCenter");
await choose("updateCenter");

            await fill(
              "Centro activo", centerId
            );

            await fill(

              "Nuevo nombre",

              "Centro Chrome actualizado"

            );

            await submit();

            center = await Centro.findById(

              centerId

            ).lean();

            assert.equal(

              center.nombre,

              "Centro Chrome actualizado"

            );

            assert.equal(center.revision, 1);

            observed.push("EDITAR_CENTRO");
console.log("AO-R1 CONTROL ADMIN: EDITAR_CENTRO");

            const fixture = allocationRequest(

              gastoId,

              {

                departamento: codigo,

                valor: "1000.01"

              }

            );

            await choose("createDistribution");

            await fill(

              "Gasto financiero registrado",

              String(gastoId)

            );

            await fill(

              "Concepto de distribución",

              "Distribucion Chrome"

            );

            await fill(

              "Tipo de costo",

              fixture.tipo

            );

            await fill(

              "Centro de costo",

              codigo

            );

            await fill(

              "Importe exacto (COP)",

              "1000.01"

            );

            await fill(

              "Método",

              fixture.metodo

            );

            await fill(

              "Periodo",

              fixture.periodo

            );

            await aqCancel("createDistribution");
await choose("createDistribution");

            await fill(

              "Gasto financiero registrado",

              String(gastoId)

            );

            await fill(

              "Concepto de distribución",

              "Distribucion Chrome"

            );

            await fill(

              "Tipo de costo",

              fixture.tipo

            );

            await fill(

              "Centro de costo",

              codigo

            );

            await fill(

              "Importe exacto (COP)",

              "1000.01"

            );

            await fill(

              "Método",

              fixture.metodo

            );

            await fill(

              "Periodo",

              fixture.periodo

            );

            await submit();

            let distribution =

              await Distribucion.findOne({

                empresaId: aoScope.empresaId,

                sedeId: aoScope.sedeId,

                gastoId

              }).lean();

            assert.ok(distribution);

            distributionId =
              String(distribution._id);

            observed.push("DISTRIBUIR_GASTO");
console.log("AO-R1 CONTROL ADMIN: DISTRIBUIR_GASTO");

            await choose("redistribute");

            await fill(

              "Distribución vigente",

              distributionId

            );

            await fill(

              "Motivo de la modificación",

              "Redistribucion Chrome"

            );

            await fill(

              "Centro de costo",

              codigo

            );

            await fill(

              "Importe exacto (COP)",

              "600.01"

            );

            await aqCancel("redistribute");
await choose("redistribute");

            await fill(

              "Distribución vigente",

              distributionId

            );

            await fill(

              "Motivo de la modificación",

              "Redistribucion Chrome"

            );

            await fill(

              "Centro de costo",

              codigo

            );

            await fill(

              "Importe exacto (COP)",

              "600.01"

            );

            await submit();

            distribution =

              await Distribucion.findById(

                distributionId

              ).lean();

            assert.equal(
              distribution.revision, 1
            );

            observed.push("REDISTRIBUIR");
console.log("AO-R1 CONTROL ADMIN: REDISTRIBUIR");

            await choose("history");

            await fill(

              "Distribución empresarial",

              distributionId

            );

            await evaluateCall(

              "click",

              "Consultar historial"

            );

            await browserUntil(async () =>

              (
                await evaluateCall("status")
              ).includes(
                "Historial consultado correctamente"
              )

            );

            const historyText =

              await browser.evaluate(

                'document.querySelector(' +

                '"[data-gruk-cost-admin-history]"' +

                ').textContent'

              );

            assert.ok(

              historyText.includes(
                "Redistribucion Chrome"
              )

            );

            assert.ok(

              historyText.includes(
                "600,01"
              )

            );

            observed.push("CONSULTAR_HISTORIAL");
console.log("AO-R1 CONTROL ADMIN: CONSULTAR_HISTORIAL");

            await choose("reverse");

            await fill(

              "Distribución vigente",

              distributionId

            );

            await fill(

              "Motivo de la modificación",

              "Reversion Chrome"

            );

            await aqCancel("reverse");
await choose("reverse");

            await fill(

              "Distribución vigente",

              distributionId

            );

            await fill(

              "Motivo de la modificación",

              "Reversion Chrome"

            );

            await submit();

            distribution =

              await Distribucion.findById(

                distributionId

              ).lean();

            assert.equal(

              distribution.estado,

              "REVERSADA"

            );

            observed.push("REVERSAR");
console.log("AO-R1 CONTROL ADMIN: REVERSAR");

            await choose("archiveCenter");

            await fill(

              "Centro activo",

              centerId

            );

            await fill(

              "Motivo del archivado",

              "Archivado Chrome"

            );

            await aqCancel("archiveCenter");
await choose("archiveCenter");

            await fill(

              "Centro activo",

              centerId

            );

            await fill(

              "Motivo del archivado",

              "Archivado Chrome"

            );

            await submit();

            center = await Centro.findById(

              centerId

            ).lean();

            assert.equal(

              center.estado,

              "ARCHIVADO"

            );

            observed.push("ARCHIVAR_CENTRO");
console.log("AO-R1 CONTROL ADMIN: ARCHIVAR_CENTRO");



                assert.equal(apCancelled, 6);
console.log("AQ SEIS CANCELACIONES: APROBADAS");
assert.equal(observed.length, 7);
                assert.equal(new Set(observed).size, 7);

                const aoCenter = await Centro.findOne({
                  ...aoScope, _id: centerId
                }).lean();

                const aoDistribution = await Distribucion.findOne({
                  ...aoScope, _id: distributionId, gastoId
                }).lean();

                assert.equal(aoCenter.estado, "ARCHIVADO");
                assert.equal(aoCenter.revision, 2);
                assert.equal(aoDistribution.estado, "REVERSADA");
                assert.equal(aoDistribution.revision, 2);

                assert.equal(
                  aoDistribution.montoOrigenCentavos, "100001"
                );

                assert.equal(
                  aoDistribution.montoDistribuidoCentavos, "60001"
                );

                assert.equal(
                  await Centro.countDocuments({
                    ...aoScope, codigo
                  }), 1
                );

                assert.equal(
                  await Distribucion.countDocuments({
                    ...aoScope, gastoId
                  }), 1
                );

                const aoEvidence = await Operacion.find({
                  ...aoScope,
                  resourceId: { $in: [centerId, distributionId] }
                }).lean();

                assert.equal(aoEvidence.length, 6);

                assert.deepEqual(
                  aoEvidence.map(x => x.action).sort(),
                  [
                    "CENTRO_CREADO",
                    "CENTRO_ACTUALIZADO",
                    "CENTRO_ARCHIVADO",
                    "DISTRIBUCION_CREADA",
                    "DISTRIBUCION_ACTUALIZADA",
                    "DISTRIBUCION_REVERSADA"
                  ].sort()
                );

                assert.equal(
                  new Set(aoEvidence.map(x => x.operationId)).size,
                  6
                );

                for (const item of aoEvidence) {
                  assert.equal(item.resultado, "CONFIRMADO");
                  assert.equal(item.actorTipo, "USUARIO");
                  assert.equal(String(item.actorId), String(owner._id));
                  assert.match(item.hashPosterior, /^[a-f0-9]{64}$/);
                }

                for (const id of [centerId, distributionId]) {
                  const revisions = aoEvidence
                    .filter(x => String(x.resourceId) === id)
                    .sort((a, b) =>
                      a.revisionPosterior - b.revisionPosterior
                    );

                  assert.deepEqual(
                    revisions.map(x => x.revisionPosterior),
                    [0, 1, 2]
                  );

                  assert.equal(revisions[0].hashAnterior, null);
                }

                assert.equal(
                  await Gasto.countDocuments(aoScope), expenseCount
                );

                const finalExpense =
                  await Gasto.collection.findOne({
                    _id: gastoId, ...aoScope
                  });

                assert.ok(finalExpense);

                // El contador de concurrencia puede cambiar;
                // los datos financieros deben permanecer intactos.
                delete originalExpense._grukCostosFence;
                delete finalExpense._grukCostosFence;

                assert.deepEqual(finalExpense, originalExpense);

                console.log("AO-R1 SEIS EVIDENCIAS: APROBADAS");
                console.log("AO-R1 IMPORTES EXACTOS: APROBADOS");
                console.log("AO-R1 GASTO ORIGINAL: CONSERVADO");
                console.log("AO-R1 SIN DUPLICIDADES: APROBADO");
                console.log("AO-R1 SIETE OPERACIONES ADMIN: APROBADAS");
              }






              await ajBrowser.evaluate(`
                localStorage.removeItem("grukAuthToken");
                sessionStorage.removeItem("grukEnterpriseToken");
                sessionStorage.removeItem("grukEnterpriseIdentity");
                true;
              `);

            },
            { entry: "/login-empresa.html" }
          );

          console.log(
            "AJ NAVEGADOR DE LOGIN: FINALIZADO"
          );













const validLogin =
            await loginRequest(loginPassword);

          assert.equal(
            validLogin.status,
            200,
            "Login real no confirmado"
          );

          assert.equal(
            validLogin.body.ok,
            true
          );

          assert.equal(
            validLogin.body.empresaId,
            context.empresaId
          );

          assert.equal(
            validLogin.body.sedeId,
            context.sedeId
          );

          assert.equal(
            validLogin.body.rol,
            context.rol
          );

          assert.equal(
            Object.hasOwn(
              validLogin.body, "password"
            ),
            false
          );

          assert.equal(
            typeof validLogin.body.token,
            "string"
          );

          assert.match(
            validLogin.body.token,
            /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
          );

          const issuedJwt = require("jsonwebtoken")
            .verify(
              validLogin.body.token,
              process.env.JWT_SECRET,
              {
                algorithms: ["HS256"]
              }
            );

          assert.equal(
            issuedJwt.sub,
            String(loginIdentity._id)
          );

          assert.equal(
            issuedJwt.empresaId,
            context.empresaId
          );

          assert.equal(
            issuedJwt.sedeId,
            context.sedeId
          );

          assert.equal(
            issuedJwt.identityType,
            "USUARIO"
          );

          assert.ok(
            issuedJwt.exp > issuedJwt.iat
          );

          // Chrome utilizara el token emitido
          // por el login real de GRUK.

          bearer = validLogin.body.token;

          const profile = await fetch(

            loginOrigin + "/api/onboarding/me",

            {

              headers: {
                Authorization: "Bearer " + bearer
              },

              redirect: "error",

              signal:
                AbortSignal.timeout(5000)

            }
          );

          assert.equal(profile.status, 200);

          const profileBody = await profile.json();

          assert.equal(profileBody.ok, true);

          assert.equal(
            profileBody.empresaId,
            context.empresaId
          );

          assert.equal(
            profileBody.sedeId,
            context.sedeId
          );

          assert.equal(
            profileBody.rol,
            context.rol
          );

          console.log(
            "Z LOGIN REAL: APROBADO"
          );

          console.log(
            "Z JWT ORIGINAL VERIFICADO"
          );

          console.log(
            "Z CONTEXTO POST LOGIN: APROBADO"
          );

        } finally {

          const restorePassword =
            Object.hasOwn(loginIdentity, "password")

              ? {
                  $set: {
                    password: loginIdentity.password
                  }
                }

              : {
                  $unset: {
                    password: ""
                  }
                };

          const restored =
            await Usuario.collection.updateOne(

              {
                _id: loginIdentity._id,
                empresaId: loginIdentity.empresaId,
                sedeId: loginIdentity.sedeId,
                password: loginHash
              },

              restorePassword
            );

          assert.equal(
            restored.matchedCount,
            1
          );

          console.log(
            "Z FIXTURE SINTETICO RESTAURADO"
          );
        }


        await withChrome(

          "http://127.0.0.1:" +

            server.address().port,

          async browser => {

            const observed = [];


            /*
             * Acreditar el cliente HTTP existente
             * y el contexto remoto antes de operar.
             */


            const meOrigin =
              "http://127.0.0.1:" +
              server.address().port;

            const meResponse = await fetch(
              meOrigin + "/api/onboarding/me",
              {
                headers: {
                  Authorization: "Bearer " + bearer
                },
                cache: "no-store",
                redirect: "error",
                signal: AbortSignal.timeout(5000)
              }
            );

            assert.equal(
              meResponse.status,
              200,
              "Onboarding real no acredita el contexto"
            );

            const meBody = await meResponse.json();

            assert.equal(meBody.ok, true);

            assert.equal(
              meBody.empresaId,
              context.empresaId
            );

            assert.equal(
              meBody.sedeId,
              context.sedeId
            );

            assert.equal(
              meBody.rol,
              context.rol
            );

            assert.equal(
              meBody.restaurantId ?? null,
              null
            );

            assert.equal(
              Object.hasOwn(meBody, "password"),
              false
            );

            assert.equal(
              Object.hasOwn(meBody, "token"),
              false
            );

            assert.match(
              meResponse.headers.get("cache-control")
                ?? "",
              /no-store/i
            );

            console.log(
              "Y ONBOARDING REAL AUTENTICADO: APROBADO"
            );

            const unauthorized = await fetch(
              meOrigin + "/api/onboarding/me",
              {
                redirect: "error",
                signal: AbortSignal.timeout(5000)
              }
            );

            assert.equal(
              unauthorized.status,
              401
            );

            console.log(
              "Y ONBOARDING SIN TOKEN: RECHAZADO"
            );

            const other = await fetch(
              meOrigin + "/api/onboarding/me",
              {
                headers: {
                  Authorization:
                    "Bearer " + token(second.auth)
                },
                redirect: "error",
                signal: AbortSignal.timeout(5000)
              }
            );

            assert.equal(other.status, 200);

            const otherBody = await other.json();

            assert.equal(otherBody.ok, true);

            assert.equal(
              otherBody.empresaId,
              String(second.empresaId)
            );

            assert.equal(
              otherBody.sedeId,
              String(second.sedeId)
            );

            assert.notEqual(
              otherBody.empresaId,
              meBody.empresaId
            );

            console.log(
              "Y CONTEXTO MULTIEMPRESA: APROBADO"
            );

            const authResults =
              await browser.evaluate(`

                (async () => {

                  const token =
                    localStorage.getItem(
                      "grukAuthToken"
                    );

                  const initial =
                    await cargarContextoEmpresaGRUK();

                  contextoEmpresaGRUK = initial;

                  const result = {

                    realClient:
                      typeof grukFetch === "function",

                    contextFrozen:
                      Object.isFrozen(initial),

                    modulesFrozen:
                      Object.isFrozen(initial.modulos),

                    empresaId: initial.empresaId,

                    sedeId: initial.sedeId,

                    rol: initial.rol,

                    restaurantId: initial.restaurantId,

                    invalidRejected: false,

                    missingRejected: false,

                    recovered: false

                  };

                  try {

                    localStorage.setItem(
                      "grukAuthToken",
                      "TOKEN_INVALIDO"
                    );

                    try {

                      await cargarContextoEmpresaGRUK();

                    } catch {

                      result.invalidRejected = true;

                    }

                    localStorage.removeItem(
                      "grukAuthToken"
                    );

                    try {

                      await cargarContextoEmpresaGRUK();

                    } catch {

                      result.missingRejected = true;

                    }

                  } finally {

                    localStorage.setItem(
                      "grukAuthToken",
                      token
                    );

                  }

                  const restored =
                    await cargarContextoEmpresaGRUK();

                  result.recovered = (

                    restored.empresaId === initial.empresaId &&

                    restored.sedeId === initial.sedeId &&

                    restored.rol === initial.rol

                  );

                  contextoEmpresaGRUK = restored;

                  return result;

                })()

              `);

            assert.equal(authResults.realClient, true);
            assert.equal(authResults.contextFrozen, true);
            assert.equal(authResults.modulesFrozen, true);

            assert.equal(
              authResults.empresaId,
              context.empresaId
            );

            assert.equal(
              authResults.sedeId,
              context.sedeId
            );

            assert.equal(
              authResults.rol,
              context.rol
            );

            assert.equal(
              authResults.restaurantId,
              null
            );

            console.log(
              "X CLIENTE HTTP REAL: APROBADO"
            );

            assert.equal(
              authResults.invalidRejected,
              true
            );

            console.log(
              "X TOKEN INVALIDO RECHAZADO"
            );

            assert.equal(
              authResults.missingRejected,
              true
            );

            console.log(
              "X SESION AUSENTE RECHAZADA"
            );

            assert.equal(
              authResults.recovered,
              true
            );

            console.log(
              "X RECUPERACION DE SESION: APROBADA"
            );



            /*
             * GRUK V2000-P0-01W-R5.
             * Instrumentacion exclusiva del navegador de pruebas.
             */

            await browser.evaluate(`

              (() => {

                const originalFetch = window.fetch;

                window.grukCostTrace = [];

                function safeId(value) {

                  return typeof value === "string" &&
                    /^[a-f0-9]{24}$/i.test(value)
                      ? value
                      : null;

                }

                function summarize(row) {

                  return {

                    id: safeId(row?.id),

                    alternateId: safeId(row?._id),

                    revision:
                      Number.isSafeInteger(row?.revision)
                        ? row.revision
                        : null,

                    revisionType: typeof row?.revision,

                    estado:
                      typeof row?.estado === "string"
                        ? row.estado.slice(0, 40)
                        : null,

                    fields: Object.keys(row ?? {})
                      .slice(0, 35)

                  };
                }

                window.fetch = async function (
                  input,
                  options
                ) {

                  const url = new URL(

                    typeof input === "string"
                      ? input
                      : input.url,

                    location.origin
                  );

                  const isCost =
                    url.origin === location.origin &&
                    url.pathname.startsWith(
                      "/api/costos/"
                    );

                  if (!isCost) {

                    return originalFetch.call(
                      window, input, options
                    );

                  }

                  const entry = {

                    method:
                      options?.method ?? "GET",

                    route: url.pathname,

                    cursor:
                      safeId(
                        url.searchParams.get("cursor")
                      ),

                    status: null,

                    confirmed: false,

                    resourceId: null,

                    revision: null,

                    records: []

                  };

                  window.grukCostTrace.push(entry);

                  try {

                    const response =
                      await originalFetch.call(
                        window, input, options
                      );

                    entry.status = response.status;

                    const copy = response.clone();

                    const data = await copy.json()
                      .catch(() => null);

                    if (data) {

                      entry.ok = data.ok === true;

                      entry.confirmed =
                        data.confirmado === true;

                      entry.resourceId =
                        safeId(data.resourceId);

                      entry.revision =
                        data.revision ?? null;

                      entry.responseFields =
                        Object.keys(data);

                      entry.nextCursor =
                        safeId(

                          data.paginacion
                            ?.siguienteCursor ??

                          data.siguienteCursor

                        );

                      entry.errorCode =
                        typeof data.codigo === "string" &&
                        /^[A-Z0-9_]{1,100}$/.test(data.codigo)
                          ? data.codigo
                          : null;

                      if (Array.isArray(data.datos)) {

                        entry.recordCount =
                          data.datos.length;

                        entry.records =
                          data.datos.map(summarize);

                      }
                    }

                    return response;

                  } catch (error) {

                    entry.networkError =
                      error?.name ?? "UNKNOWN";

                    throw error;

                  }
                };

                return true;

              })()

            `);

            async function inspectCostReload() {

              const trace = await browser.evaluate(

                "window.grukCostTrace"

              );

              assert.ok(Array.isArray(trace));

              const writes = trace.filter(

                entry =>
                  entry.method !== "GET" &&
                  entry.confirmed === true

              );

              const latest = writes.at(-1);

              console.log(
                "R5 SOLICITUDES HTTP: " + trace.length
              );

              console.log(
                "R5 ESCRITURAS CONFIRMADAS: " +
                writes.length
              );

              for (const entry of trace) {

                const matches = entry.records.filter(

                  record =>

                    record.id === latest?.resourceId ||

                    record.alternateId ===
                      latest?.resourceId

                );

                console.log(

                  "R5 HTTP: " +

                  JSON.stringify({

                    method: entry.method,

                    route: entry.route,

                    cursor: entry.cursor,

                    status: entry.status,

                    ok: entry.ok,

                    confirmed: entry.confirmed,

                    resourceId: entry.resourceId,

                    revision: entry.revision,

                    recordCount: entry.recordCount,

                    nextCursor: entry.nextCursor,

                    errorCode: entry.errorCode,

                    networkError: entry.networkError,

                    matchingRecords: matches,

                    sampleRecord:
                      entry.records[0] ?? null

                  })

                );
              }

              if (!latest?.resourceId) {

                console.log(
                  "R5 SIN ESCRITURA CONFIRMADA"
                );

                return;

              }

              const centerOperation =
                latest.route.startsWith(
                  "/api/costos/centros"
                );

              const model =
                centerOperation
                  ? Centro
                  : Distribucion;

              const record = await model.findOne({

                _id: latest.resourceId,

                empresaId: first.empresaId,

                sedeId: first.sedeId

              }).lean();

              console.log(

                "R5 MONGODB: " +

                JSON.stringify({

                  found: Boolean(record),

                  id:
                    record
                      ? String(record._id)
                      : null,

                  revision:
                    record?.revision ?? null,

                  estado:
                    record?.estado ?? null,

                  expectedRevision:
                    latest.revision

                })

              );

              const collectionRoute =
                centerOperation
                  ? "/centros"
                  : "/distribuciones";

              const origin =
                "http://127.0.0.1:" +
                server.address().port;

              let cursor = null;
              let match = null;

              const seen = new Set();

              for (let page = 0; page < 20; page++) {

                const response = await fetch(

                  origin +
                  "/api/costos" +
                  collectionRoute +
                  "?limite=50" +

                  (cursor
                    ? "&cursor=" +
                      encodeURIComponent(cursor)
                    : ""),

                  {

                    headers: {

                      Authorization:
                        "Bearer " + bearer,

                      "Cache-Control": "no-cache"

                    },

                    cache: "no-store",

                    redirect: "error",

                    signal:
                      AbortSignal.timeout(5000)

                  }

                );

                const payload = await response.json();

                console.log(

                  "R5 HTTP DIRECTO: " +

                  JSON.stringify({

                    status: response.status,

                    page: page + 1,

                    count:
                      Array.isArray(payload.datos)
                        ? payload.datos.length
                        : null,

                    nextCursor:
                      payload.paginacion
                          ?.siguienteCursor ??
                        payload.siguienteCursor ??
                        null

                  })

                );

                if (

                  !response.ok ||

                  !Array.isArray(payload.datos)

                ) {

                  break;

                }

                match = payload.datos.find(

                  item =>

                    String(item.id) === latest.resourceId ||

                    String(item._id) === latest.resourceId

                );

                if (match) break;

                cursor =
                  payload.paginacion
                    ?.siguienteCursor ??
                  payload.siguienteCursor ??
                  null;

                if (

                  !cursor ||

                  seen.has(cursor)

                ) {

                  break;

                }

                seen.add(cursor);
              }

              console.log(

                "R5 RECURSO HTTP DIRECTO: " +

                JSON.stringify({

                  found: Boolean(match),

                  id: match?.id ?? null,

                  alternateId: match?._id ?? null,

                  revision: match?.revision ?? null,

                  revisionType:
                    typeof match?.revision,

                  estado: match?.estado ?? null

                })

              );

            }



            await browser.evaluate(`

              window.grukBrowserTest = {

                panel() {

                  return document.querySelector(
                    "#grukCostosAdminActions"
                  );

                },

                status() {

                  return this.panel().querySelector(
                    "[data-gruk-cost-admin-status]"
                  ).textContent;

                },

                body() {

                  return this.panel().querySelector(
                    "[data-gruk-cost-admin-body]"
                  );

                },

                choose(action) {

                  const field =
                    this.body().querySelector("select");

                  if (!field) {

                    throw Error("SELECT_NOT_READY");

                  }

                  field.value = action;

                  field.dispatchEvent(

                    new Event("change", {
                      bubbles: true
                    })

                  );
                },

                fill(label, value) {

                  const fields = Array.from(

                    this.body().querySelectorAll("label")

                  );

                  const wrapper = fields.find(

                    field =>

                      field.querySelector("span")
                        ?.textContent === label

                  );

                  if (!wrapper) {

                    throw Error("FIELD_NOT_FOUND:" + label);

                  }

                  const input = wrapper.querySelector(
                    "input, select"
                  );

                  input.value = value;

                  if (input.value !== String(value)) {

                    const options = input.options
                      ? Array.from(input.options).map(option => ({
                          value: option.value,
                          label: option.textContent
                        }))
                      : [];

                    throw Error(

                      "FIELD_VALUE_REJECTED:" +
                      label +
                      ";EXPECTED=" + String(value) +
                      ";OPTIONS=" +
                      JSON.stringify(options.slice(0, 30)) +
                      ";OPTION_COUNT=" + options.length

                    );

                  }

                  input.dispatchEvent(

                    new Event("input", {
                      bubbles: true
                    })

                  );

                  input.dispatchEvent(

                    new Event("change", {
                      bubbles: true
                    })

                  );
                },

                click(text) {

                  const button = Array.from(

                    this.panel().querySelectorAll("button")

                  ).find(

                    item => item.textContent.trim() === text

                  );

                  if (!button || button.disabled) {

                    throw Error("BUTTON_NOT_AVAILABLE:" + text);

                  }

                  button.click();

                }

              };

              true;
            `);

            async function evaluateCall(name, ...args) {

              return browser.evaluate(

                "window.grukBrowserTest." +

                name +

                "(" +

                args.map(
                  value => JSON.stringify(value)
                ).join(",") +

                ")"

              );
            }

            async function ready() {

              return browserUntil(async () => {

                const status =
                  await evaluateCall("status");

                if (
                  status.includes("Información consultada")
                ) {

                  return await browser.evaluate(
                    '(() => {' +
                    'const panel = document.querySelector("#grukCostosAdminActions");' +
                    'const form = panel?.querySelector("[data-gruk-cost-admin-body]");' +
                    'const select = form?.querySelector("select");' +
                    'return Boolean(select && !select.disabled && select.value === "");' +
                    '})()'
                  );
                }

                if (

                  status.includes(
                    "no disponible"
                  ) ||

                  status.includes(
                    "no confirmado"
                  )

                ) {

                  throw Error(
                    "GRUK_UI:" + status
                  );

                }

                return false;
              });
            }

            async function choose(action) {

              await evaluateCall(
                "choose", action
              );
            }

            async function fill(label, value) {

              await evaluateCall(
                "fill",
                label,
                String(value)
              );
            }

            async function submit() {

              const previousGeneration =
                await browser.evaluate(

                  'document.querySelector("#grukCostosAdminActions")' +
                  '.dataset.grukCostGeneration'

                );

              assert.ok(previousGeneration);

              await evaluateCall(
                "click",
                "Confirmar operación"
              );

              await browserUntil(async () => {

                const currentGeneration =
                  await browser.evaluate(

                    'document.querySelector("#grukCostosAdminActions")' +
                    '.dataset.grukCostGeneration'

                  );

                const currentStatus =
                  await evaluateCall("status");

                if (

                  currentStatus.includes("no disponible") ||

                  currentStatus.includes("no confirmado")

                ) {

                  try {

                    await inspectCostReload();

                  } catch (diagnosticError) {

                    console.log(

                      "R5 DIAGNOSTICO INCOMPLETO: " +

                      diagnosticError.name

                    );
                  }

                  throw Error(
                    "GRUK_UI:" + currentStatus
                  );

                }

                return Boolean(

                  currentGeneration &&

                  currentGeneration !==
                    previousGeneration

                );

              });

              await ready();
            }

            await evaluateCall(

              "click",

              "Cargar información empresarial"

            );

            await ready();

            await choose("createCenter");

            await fill(
              "Código del centro", codigo
            );

            await fill(

              "Nombre del centro",

              "Centro Chrome E2E"

            );

            await submit();

            let center = await Centro.findOne({

              empresaId: first.empresaId,

              sedeId: first.sedeId,

              codigo

            }).lean();

            assert.ok(center);

            centerId = String(center._id);

            observed.push("CREAR_CENTRO");
console.log("CHROME CONTROL OBSERVADO: CREAR_CENTRO");

            await choose("updateCenter");

            await fill(
              "Centro activo", centerId
            );

            await fill(

              "Nuevo nombre",

              "Centro Chrome actualizado"

            );

            await submit();

            center = await Centro.findById(

              centerId

            ).lean();

            assert.equal(

              center.nombre,

              "Centro Chrome actualizado"

            );

            assert.equal(center.revision, 1);

            observed.push("EDITAR_CENTRO");
console.log("CHROME CONTROL OBSERVADO: EDITAR_CENTRO");

            const fixture = allocationRequest(

              gastoId,

              {

                departamento: codigo,

                valor: "1000.01"

              }

            );

            await choose("createDistribution");

            await fill(

              "Gasto financiero registrado",

              String(gastoId)

            );

            await fill(

              "Concepto de distribución",

              "Distribucion Chrome"

            );

            await fill(

              "Tipo de costo",

              fixture.tipo

            );

            await fill(

              "Centro de costo",

              codigo

            );

            await fill(

              "Importe exacto (COP)",

              "1000.01"

            );

            await fill(

              "Método",

              fixture.metodo

            );

            await fill(

              "Periodo",

              fixture.periodo

            );

            await submit();

            let distribution =

              await Distribucion.findOne({

                empresaId: first.empresaId,

                sedeId: first.sedeId,

                gastoId

              }).lean();

            assert.ok(distribution);

            distributionId =
              String(distribution._id);

            observed.push("DISTRIBUIR_GASTO");
console.log("CHROME CONTROL OBSERVADO: DISTRIBUIR_GASTO");

            await choose("redistribute");

            await fill(

              "Distribución vigente",

              distributionId

            );

            await fill(

              "Motivo de la modificación",

              "Redistribucion Chrome"

            );

            await fill(

              "Centro de costo",

              codigo

            );

            await fill(

              "Importe exacto (COP)",

              "600.01"

            );

            await submit();

            distribution =

              await Distribucion.findById(

                distributionId

              ).lean();

            assert.equal(
              distribution.revision, 1
            );

            observed.push("REDISTRIBUIR");
console.log("CHROME CONTROL OBSERVADO: REDISTRIBUIR");

            await choose("history");

            await fill(

              "Distribución empresarial",

              distributionId

            );

            await evaluateCall(

              "click",

              "Consultar historial"

            );

            await browserUntil(async () =>

              (
                await evaluateCall("status")
              ).includes(
                "Historial consultado correctamente"
              )

            );

            const historyText =

              await browser.evaluate(

                'document.querySelector(' +

                '"[data-gruk-cost-admin-history]"' +

                ').textContent'

              );

            assert.ok(

              historyText.includes(
                "Redistribucion Chrome"
              )

            );

            assert.ok(

              historyText.includes(
                "600,01"
              )

            );

            observed.push("CONSULTAR_HISTORIAL");
console.log("CHROME CONTROL OBSERVADO: CONSULTAR_HISTORIAL");

            await choose("reverse");

            await fill(

              "Distribución vigente",

              distributionId

            );

            await fill(

              "Motivo de la modificación",

              "Reversion Chrome"

            );

            await submit();

            distribution =

              await Distribucion.findById(

                distributionId

              ).lean();

            assert.equal(

              distribution.estado,

              "REVERSADA"

            );

            observed.push("REVERSAR");
console.log("CHROME CONTROL OBSERVADO: REVERSAR");

            await choose("archiveCenter");

            await fill(

              "Centro activo",

              centerId

            );

            await fill(

              "Motivo del archivado",

              "Archivado Chrome"

            );

            await submit();

            center = await Centro.findById(

              centerId

            ).lean();

            assert.equal(

              center.estado,

              "ARCHIVADO"

            );

            observed.push("ARCHIVAR_CENTRO");
console.log("CHROME CONTROL OBSERVADO: ARCHIVAR_CENTRO");

            assert.equal(observed.length, 7);

            const paginationTrace =
              await browser.evaluate(
                "window.grukCostTrace"
              );

            for (const route of [

              "/api/costos/centros",

              "/api/costos/gastos-elegibles"

            ]) {

              assert.ok(

                paginationTrace.some(entry =>

                  entry.method === "GET" &&

                  entry.route === route &&

                  entry.status === 200 &&

                  entry.cursor !== null

                ),

                "Paginacion no ejecutada: " + route

              );

              console.log(

                "R6 PAGINACION ACREDITADA: " +

                route

              );
            }

            assert.equal(

              browser.events.filter(

                event =>

                  event.method ===
                    "Runtime.exceptionThrown"

              ).length,

              0,

              "Excepciones JavaScript en navegador"

            );

            for (const operation of observed) {

              console.log(

                "CHROME CONTROL APROBADO: " +

                operation

              );

            }

          }
        );

        const after = await Gasto.findById(

          gastoId

        ).lean();

        assert.equal(

          after.monto,

          originalExpense.monto

        );

        assert.equal(

          await Gasto.countDocuments({

            empresaId: first.empresaId

          }),

          expenseCount

        );

        console.log(

          "CHROME TEMPORAL DETENIDO"

        );

        console.log(

          "SIETE CONTROLES DOM APROBADOS"

        );

      } finally {

        await new Promise(resolve => {

          server.close(resolve);

          server.closeAllConnections?.();

        });

      }

    }
  );
});
