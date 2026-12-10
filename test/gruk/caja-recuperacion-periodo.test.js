"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  periodoRecuperacionCajaUTC
} = require("../../shared/jobs/caja.job");

for (const [fecha, desde, hasta] of [
  ["2026-12-08", "2026-11-01", "2027-01-01"],
  ["2027-01-15", "2026-12-01", "2027-02-01"],
  ["2028-03-01", "2028-02-01", "2028-04-01"],
  ["2026-06-30", "2026-05-01", "2026-07-01"]
]) {
  test("CG ventana UTC " + fecha, () => {
    const periodo =
      periodoRecuperacionCajaUTC(new Date(fecha));

    assert.equal(
      periodo.desde.toISOString(),
      desde + "T00:00:00.000Z"
    );

    assert.equal(
      periodo.hasta.toISOString(),
      hasta + "T00:00:00.000Z"
    );
  });
}

test("CG rechaza fecha invalida", () => {
  assert.throws(
    () => periodoRecuperacionCajaUTC(new Date(NaN)),
    /CAJA_FECHA_RECUPERACION_INVALIDA/
  );
});
