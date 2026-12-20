"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process"), path = require("node:path");
const { analizarMargenTap: analizar, ENSAYOS, MAX_BYTES } = require("../../modules/finanzas-personales/tools/margenTapPersonal");
const meta = { shaFuente: "a".repeat(40), jobId: 156378044362, intento: 1 };
function segmento(e, { duracion = 100, total = 120, estado = "ok", pass = 3, fail = 0, cancelled = 0 } = {}) {
  return `TAP version 13\n# Subtest: ${e.nombre}\n    # Subtest: hijo\n    ok 1 - hijo\n      ---\n      duration_ms: 999999\n      ...\n    1..1\n${estado} 1 - ${e.nombre}\n  ---\n  duration_ms: ${duracion}\n${estado === "not ok" ? "  failureType: testTimeoutFailure\n  error: SECRETO_INTERNO\n" : ""}  ...\n1..1\n# tests 3\n# suites 0\n# pass ${pass}\n# fail ${fail}\n# cancelled ${cancelled}\n# skipped 0\n# todo 0\n# duration_ms ${total}\n`;
}
const fixture = () => ENSAYOS.map(e => segmento(e)).join("");
const falla = s => assert.throws(() => analizar(s, meta), { message: "MARGEN_TAP_NO_VERIFICABLE" });
test("separa padre/proceso e ignora duración de hijos concurrentes sin sumar ni atribuir CPU", () => {
  const r = analizar(fixture(), meta);
  assert.deepEqual(r.ensayos.map(x => [x.ensayo, x.margenObservadoPadreMs, x.tiempoFueraPadreMs]), [["MONGO", 179900, 20], ["BACKEND", 119900, 20], ["PREFLIGHT", 59900, 20]]);
  assert.equal(r.logSha256.length, 64); assert.equal(r.procedenciaDeclaradaNoAutenticada, true);
  for (const k of ["atribuyeCausa", "certificaEstabilidad", "certificaPruebas", "autorizaProduccion"]) assert.equal(r[k], false);
  assert.equal(Object.hasOwn(r, "aprobado"), false);
});
test("margen negativo conserva cancelación y error TAP, sin filtrar diagnóstico privado", () => {
  const s = segmento(ENSAYOS[0]) + segmento(ENSAYOS[1], { estado: "not ok", duracion: 120002.5, total: 120100, pass: 1, cancelled: 2 }) + segmento(ENSAYOS[2]);
  const r = analizar(s, meta), b = r.ensayos[1];
  assert.equal(b.resultadoPadreTap, "not ok"); assert.equal(b.margenObservadoPadreMs, -2.5);
  assert.equal(b.resumenTap.cancelled, 2); assert.doesNotMatch(JSON.stringify(r), /SECRETO_INTERNO|failureType|hijo/);
});
test("acepta logs GitHub con timestamp y CRLF y huella cambia para cada byte", () => {
  const s = fixture(), gh = s.split("\n").map(l => "2026-12-20T20:56:49.4050790Z " + l).join("\r\n");
  const a = analizar(s, meta), b = analizar(gh, meta);
  assert.deepEqual(a.ensayos, b.ensayos); assert.notEqual(a.logSha256, b.logSha256);
});
test("conserva orden histórico de ejecución sin confundir preflight con backend", () => {
  const s = [ENSAYOS[0], ENSAYOS[2], ENSAYOS[1]].map(e => segmento(e)).join("");
  assert.deepEqual(analizar(s, meta).ensayos.map(e => [e.ensayo, e.posicionProceso]), [["MONGO", 1], ["BACKEND", 3], ["PREFLIGHT", 2]]);
});
test("límites y nombres del informe corresponden a los ensayos vigentes, sin editarlos", () => {
  const fs = require("node:fs");
  const fuentes = ["test/finanzas-personales/privilegiosLedgerMongoV81.integration.test.js", "test/finanzas-personales/browser/backend-recuperacion.browser.cjs", "test/finanzas-personales/integracion/preflight-indice-legado.mongo.cjs"];
  ENSAYOS.forEach((e, i) => {
    const s = fs.readFileSync(fuentes[i], "utf8"), inicio = s.indexOf('test("' + e.nombre + '"');
    assert.ok(inicio >= 0); assert.ok(s.slice(inicio, inicio + 400).includes("timeout:" + e.limiteMs));
  });
});
for (const [nombre, cambiar] of Object.entries({
  duplicado: s => s + segmento(ENSAYOS[2]),
  identidadRepetida: () => [ENSAYOS[0], ENSAYOS[0], ENSAYOS[2]].map(e => segmento(e)).join(""),
  padreAusente: s => s.replace("ok 1 - " + ENSAYOS[0].nombre, "ok 1 - desconocido"),
  padreDuplicado: s => s.replace("1..1\n# tests", "ok 2 - " + ENSAYOS[0].nombre + "\n  ---\n  duration_ms: 1\n  ...\n1..1\n# tests"),
  resumenAusente: s => s.replace("# cancelled 0\n", ""),
  resumenDuplicado: s => s.replace("# fail 0", "# fail 0\n# fail 0"),
  resumenContradictorio: s => s.replace("# pass 3", "# pass 2"),
  conteoFraccion: s => s.replace("# tests 3", "# tests 3.1"),
  tiempoContradictorio: s => s.replace("# duration_ms 120", "# duration_ms 99"),
  sinCierre: s => s.replace("  ...\n1..1", "1..1"),
  duracionDuplicada: s => s.replace("  duration_ms: 100", "  duration_ms: 100\n  duration_ms: 100"),
  skip: s => s.replace("ok 1 - " + ENSAYOS[0].nombre, "ok 1 - " + ENSAYOS[0].nombre + " # SKIP"),
  todo: s => s.replace("ok 1 - " + ENSAYOS[0].nombre, "not ok 1 - " + ENSAYOS[0].nombre + " # TODO"),
  bail: s => s + "Bail out! SECRETO\n",
  truncado: s => s.slice(0, -30),
  sinCabecera: s => s.replace("TAP version 13\n", ""),
  falloOculto: s => s.replace("ok 1 - " + ENSAYOS[0].nombre, "not ok 1 - " + ENSAYOS[0].nombre)
})) test("rechaza evidencia ambigua/incompleta: " + nombre, () => falla(cambiar(fixture())));
for (const valor of ["NaN", "Infinity", "-1", "1e3", "9007199254740992", "0x10", "01"]) test("rechaza duración no canónica " + valor, () => falla(fixture().replace("  duration_ms: 100", "  duration_ms: " + valor)));
test("tipos, procedencia y límites se rechazan sin incluir datos privados", () => {
  for (const s of [null, Buffer.from(fixture()), "x".repeat(MAX_BYTES + 1), "x".repeat(131073) + "\n" + fixture()]) falla(s);
  for (const m of [{ ...meta, shaFuente: "SECRETO" }, { ...meta, jobId: "1" }, { ...meta, intento: 0 }, { ...meta, jobId: Number.MAX_SAFE_INTEGER + 1 }]) assert.throws(() => analizar(fixture(), m), { message: "MARGEN_TAP_NO_VERIFICABLE" });
});
test("CLI real stdin sólo informa diagnóstico; falla cerrada con entrada inválida y sin datos internos", () => {
  const archivo = path.resolve("modules/finanzas-personales/tools/margenTapPersonal.js");
  const run = (input, args = [meta.shaFuente, String(meta.jobId), "1"]) => spawnSync(process.execPath, [archivo, ...args], { input, encoding: "utf8", timeout: 10000 });
  const r = run(fixture()); assert.equal(r.status, 0); assert.deepEqual(JSON.parse(r.stdout), analizar(fixture(), meta)); assert.equal(r.stderr, "");
  const fallido = run(segmento(ENSAYOS[0]) + segmento(ENSAYOS[1], { estado: "not ok", duracion: 120001, total: 120100, pass: 1, cancelled: 2 }) + segmento(ENSAYOS[2]));
  assert.equal(fallido.status, 0); assert.equal(JSON.parse(fallido.stdout).ensayos[1].resumenTap.cancelled, 2); assert.equal(JSON.parse(fallido.stdout).certificaPruebas, false);
  for (const r of [run("SECRETO"), run(fixture(), [meta.shaFuente, "01", "1"]), run("x".repeat(MAX_BYTES + 1))]) {
    assert.equal(r.status, 1); assert.equal(r.stdout, ""); assert.equal(r.stderr, "MARGEN_TAP_NO_VERIFICABLE\n");
  }
});
