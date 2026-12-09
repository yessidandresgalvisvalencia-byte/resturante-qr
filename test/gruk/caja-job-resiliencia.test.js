"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Empresa = require("../../models/Empresa");
const caja = require("../../core/finanzas/caja.service");

test("CH aislamiento de fallos y recuperacion del job",
async t => {
  const empresas = [
    { _id: "507f1f77bcf86cd799439001" },
    { _id: "507f1f77bcf86cd799439002" }
  ];

  let consultas = 0;
  const procesadas = [];
  let fallar = true;

  t.mock.method(Empresa, "find", filtro => {
    consultas++;
    assert.deepEqual(filtro, { estado: "activa" });

    return {
      select: () => ({
        lean: async () => empresas
      })
    };
  });

  t.mock.method(caja, "reconciliarPeriodoCaja",
    async ({empresaId, desde, hasta}) => {
      procesadas.push(String(empresaId));

      assert.ok(desde instanceof Date);
      assert.ok(hasta instanceof Date);
      assert.ok(+hasta > +desde);

      if (fallar && empresaId === empresas[0]._id) {
        throw Error("FALLO_SINTETICO_CH");
      }

      return { revisados: 1, creados: 0 };
    });

  const job = require("../../shared/jobs/caja.job");

  await job.reconciliarCajaActiva();

  assert.deepEqual(procesadas,
    empresas.map(e => e._id));

  console.log("AISLAMIENTO DE FALLOS: APROBADO");

  fallar = false;
  procesadas.length = 0;

  await Promise.all(
    Array.from({length: 8},
      () => job.reconciliarCajaActiva())
  );

  assert.equal(consultas, 2);
  assert.equal(procesadas.length, 2);

  console.log("CONCURRENCIA LOCAL: APROBADA");

  procesadas.length = 0;

  await job.reconciliarCajaActiva();

  assert.equal(consultas, 3);
  assert.equal(procesadas.length, 2);

  console.log("RECUPERACION DEL JOB: APROBADA");
});
