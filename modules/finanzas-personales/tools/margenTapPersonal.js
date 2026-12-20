"use strict";
// Lector offline del TAP de los tres procesos del job Mongo. Nunca evalúa gates.
const { createHash } = require("node:crypto");
const MAX_BYTES = 16 * 1024 * 1024;
const ENSAYOS = Object.freeze([
  Object.freeze({ id: "MONGO", nombre: "MongoDB con autorización: rol insert-only bloquea modificación y borrado reales", limiteMs: 180000 }),
  Object.freeze({ id: "BACKEND", nombre: "Chromium contra rutas HTTP y Mongo autorizado: autenticación, recuperación y aislamiento", limiteMs: 120000 }),
  Object.freeze({ id: "PREFLIGHT", nombre: "preflight nativo con Mongo autorizado: copia sintética conservada, roles separados y CLI FD4", limiteMs: 60000 })
]);
const CAMPOS = ["tests", "suites", "pass", "fail", "cancelled", "skipped", "todo", "duration_ms"];
const rechazar = () => { throw Error("MARGEN_TAP_NO_VERIFICABLE"); };
function numero(s) {
  if (!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(s)) rechazar();
  const n = Number(s);
  if (!Number.isFinite(n) || n > Number.MAX_SAFE_INTEGER) rechazar();
  return n;
}
function analizarMargenTap(texto, { shaFuente, jobId, intento } = {}) {
  if (typeof texto !== "string" || !texto || Buffer.byteLength(texto) > MAX_BYTES ||
      typeof shaFuente !== "string" || !/^[a-f0-9]{40}$/.test(shaFuente) ||
      !Number.isSafeInteger(jobId) || jobId < 1 || !Number.isSafeInteger(intento) || intento < 1) rechazar();
  const lineas = texto.split(/\r?\n/).map(l => {
    if (Buffer.byteLength(l) > 131072) rechazar();
    return l.replace(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{1,9}Z /, "");
  });
  const segmentos = [];
  let segmento;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (l === "TAP version 13") {
      segmento = { padres: [], resumen: {}, posicion: segmentos.length + 1 }; segmentos.push(segmento); continue;
    }
    const resultado = /^(ok|not ok) [1-9][0-9]* - (.+)$/.exec(l);
    const conocido = resultado && ENSAYOS.find(e => e.nombre === resultado[2]);
    if (conocido) {
      if (!segmento || lineas[i + 1] !== "  ---") rechazar();
      const d = /^  duration_ms: (.+)$/.exec(lineas[i + 2] || "");
      if (!d) rechazar();
      let cierre = i + 3;
      while (cierre < lineas.length && lineas[cierre] !== "  ...") {
        if (!lineas[cierre].startsWith("  ") || /^  duration_ms:/.test(lineas[cierre])) rechazar();
        cierre++;
      }
      if (cierre === lineas.length) rechazar();
      segmento.padres.push({ ensayo: conocido, resultado: resultado[1], duracionMs: numero(d[1]) });
    } else if (resultado && ENSAYOS.some(e => resultado[2].startsWith(e.nombre))) {
      // SKIP/TODO u otro sufijo no puede pasar como resultado completo del padre.
      rechazar();
    }
    const resumen = /^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) (.+)$/.exec(l);
    if (resumen) {
      if (!segmento || Object.hasOwn(segmento.resumen, resumen[1])) rechazar();
      segmento.resumen[resumen[1]] = numero(resumen[2]);
    }
    if (/^Bail out!/.test(l)) rechazar();
  }
  if (segmentos.length !== ENSAYOS.length) rechazar();
  if (segmentos.some(s => s.padres.length !== 1) || new Set(segmentos.map(s => s.padres[0].ensayo.id)).size !== ENSAYOS.length) rechazar();
  const ensayos = ENSAYOS.map(e => {
    const s = segmentos.find(s => s.padres[0].ensayo === e);
    if (CAMPOS.some(k => !Object.hasOwn(s.resumen, k))) rechazar();
    const p = s.padres[0], r = s.resumen;
    if (CAMPOS.filter(k => k !== "duration_ms").some(k => !Number.isSafeInteger(r[k])) ||
        r.tests < 1 || r.tests !== r.pass + r.fail + r.cancelled + r.skipped + r.todo ||
        r.duration_ms < p.duracionMs || p.resultado === "not ok" && r.fail + r.cancelled === 0) rechazar();
    return { ensayo: p.ensayo.id, posicionProceso: s.posicion, limitePadreMs: p.ensayo.limiteMs,
      resultadoPadreTap: p.resultado, duracionPadreMs: p.duracionMs,
      margenObservadoPadreMs: p.ensayo.limiteMs - p.duracionMs,
      duracionProcesoTapMs: r.duration_ms, tiempoFueraPadreMs: r.duration_ms - p.duracionMs,
      resumenTap: { ...r } };
  });
  return { version: "FP_MARGEN_TAP_V1", shaFuente, jobId, intento,
    logSha256: createHash("sha256").update(texto).digest("hex"), ensayos,
    procedenciaDeclaradaNoAutenticada: true, atribuyeCausa: false,
    certificaEstabilidad: false, certificaPruebas: false, autorizaProduccion: false };
}
async function ejecutarCLI(args = process.argv.slice(2), entrada = process.stdin) {
  try {
    if (args.length !== 3 || !/^[1-9][0-9]*$/.test(args[1]) || !/^[1-9][0-9]*$/.test(args[2])) rechazar();
    const partes = []; let bytes = 0;
    for await (const parte of entrada) {
      const b = Buffer.isBuffer(parte) ? parte : Buffer.from(parte);
      bytes += b.length; if (bytes > MAX_BYTES) rechazar(); partes.push(b);
    }
    const r = analizarMargenTap(Buffer.concat(partes).toString("utf8"), { shaFuente: args[0], jobId: Number(args[1]), intento: Number(args[2]) });
    process.stdout.write(JSON.stringify(r) + "\n");
  } catch {
    process.stderr.write("MARGEN_TAP_NO_VERIFICABLE\n"); process.exitCode = 1;
  }
}
if (require.main === module) ejecutarCLI();
module.exports = { analizarMargenTap, ENSAYOS, MAX_BYTES };
