"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const P = require("../../modules/finanzas-personales/compatibilidad/semverParcheAisladoV81.cjs");
const baseline = () => ({ lockfileVersion: 3, packages: { "": { name: "fixture" }, "node_modules/semver": { version: "7.7.4", resolved: "https://registry.npmjs.org/semver/-/semver-7.7.4.tgz", integrity: P.ORIGINAL_INTEGRITY, license: "ISC" }, "node_modules/otro": { version: "1.0.0" } } });
const audit = () => ({ auditReportVersion: 2, vulnerabilities: {}, metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 } } });
test("candidato exacto cambia solo tres propiedades de semver y conserva el original", () => {
  const original = baseline(), raw = JSON.stringify(original), copy = P.candidato(original);
  assert.equal(JSON.stringify(original), raw);
  assert.equal(copy.packages["node_modules/semver"].version, "7.8.6");
  assert.equal(copy.packages["node_modules/semver"].integrity, P.INTEGRITY);
  copy.packages["node_modules/semver"] = original.packages["node_modules/semver"];
  assert.deepEqual(copy, original);
});
for (const [name, change] of [
  ["lock antiguo", x => { x.lockfileVersion = 2; }],
  ["sin paquetes", x => { delete x.packages; }],
  ["sin semver", x => { delete x.packages["node_modules/semver"]; }],
  ["parche parcial", x => { x.packages["node_modules/semver"].version = "7.8.6"; }],
  ["registro distinto", x => { x.packages["node_modules/semver"].resolved = "https://otro.example/a.tgz"; }],
  ["sin integridad", x => { delete x.packages["node_modules/semver"].integrity; }],
  ["enlace", x => { x.packages["node_modules/semver"].link = true; }],
  ["semver anidado", x => { x.packages["node_modules/otro/node_modules/semver"] = x.packages["node_modules/semver"]; }]
]) test("rechaza " + name + " sin mutar", () => { const x = baseline(); change(x); const raw = JSON.stringify(x); assert.throws(() => P.candidato(x)); assert.equal(JSON.stringify(x), raw); });
test("auditoría vacía válida y hallazgos ajenos conservados en el informe", () => {
  assert.equal(P.auditoria(audit(), true).total, 0);
  const x = audit(); x.vulnerabilities.otro = { severity: "moderate" }; x.metadata.vulnerabilities.moderate = x.metadata.vulnerabilities.total = 1;
  assert.equal(P.auditoria(x, true).moderate, 1);
});
test("parche completo es idempotente y devuelve copia independiente sin cambiar otros paquetes", () => {
  const x = P.candidato(baseline()), raw = JSON.stringify(x), y = P.candidato(x);
  assert.deepEqual(y, x); assert.notEqual(y, x); assert.notEqual(y.packages, x.packages);
  assert.equal(JSON.stringify(x), raw);
});
for (const [name, change] of [
  ["versión no revisada", x => { x.packages["node_modules/semver"].version = "7.8.7"; }],
  ["resolución antigua", x => { x.packages["node_modules/semver"].resolved = baseline().packages["node_modules/semver"].resolved; }],
  ["integridad antigua", x => { x.packages["node_modules/semver"].integrity = P.ORIGINAL_INTEGRITY; }],
  ["copia anidada", x => { x.packages["node_modules/otro/node_modules/semver"] = x.packages["node_modules/semver"]; }],
  ["enlace", x => { x.packages["node_modules/semver"].link = true; }]
]) test("estado ya parcheado rechaza " + name + " sin alterar fuentes", () => {
  const x = P.candidato(baseline()); change(x); const raw = JSON.stringify(x);
  assert.throws(() => P.candidato(x)); assert.equal(JSON.stringify(x), raw);
});
test("preparación repetida del origen ya parcheado declara cero cambios y conserva ambos archivos", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fp-semver-parchado-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true })); // Solo esta fixture sintética.
  const source = path.join(root, "source"), dest = path.join(root, "candidate"), raw = JSON.stringify(P.candidato(baseline()), null, 2) + "\n";
  fs.mkdirSync(source); fs.mkdirSync(dest);
  for (const dir of [source, dest]) { fs.writeFileSync(path.join(dir, "package.json"), '{"name":"fixture"}\n'); fs.writeFileSync(path.join(dir, "package-lock.json"), raw); }
  const first = P.preparar(source, dest), again = P.preparar(source, dest);
  assert.deepEqual(first, again); assert.equal(first.yaParcheado, true); assert.equal(first.versionOrigen, "7.8.6");
  assert.deepEqual(first.paquetesCambiados, []); assert.equal(first.lockOriginalSha256, first.lockCandidatoSha256);
  assert.match(first.alcance, /no acredita producción/);
  for (const dir of [source, dest]) assert.equal(fs.readFileSync(path.join(dir, "package-lock.json"), "utf8"), raw);
});
for (const [name, change] of [
  ["error npm", x => { x.error = { code: "ENETWORK" }; }],
  ["informe incompleto", x => { delete x.metadata; }],
  ["resumen inconsistente", x => { x.metadata.vulnerabilities.total = 1; }],
  ["detalle inválido", x => { x.vulnerabilities = []; }],
  ["severidad desconocida", x => { x.vulnerabilities.otro = { severity: "unknown" }; }],
  ["semver persistente", x => { x.vulnerabilities.semver = { severity: "moderate" }; x.metadata.vulnerabilities.total = x.metadata.vulnerabilities.moderate = 1; }]
]) test("falla cerrado ante " + name, () => { const x = audit(); change(x); assert.throws(() => P.auditoria(x, true)); });
test("copia aislada conserva ambos archivos origen, rechaza origen/destino inesperado y enlaces", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fp-semver-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true })); // Solo fixtures creadas por este test.
  const source = path.join(root, "source"), dest = path.join(root, "candidate");
  fs.mkdirSync(source); fs.mkdirSync(dest);
  for (const dir of [source, dest]) { fs.writeFileSync(path.join(dir, "package.json"), '{"name":"fixture"}\n'); fs.writeFileSync(path.join(dir, "package-lock.json"), JSON.stringify(baseline())); }
  const raw = fs.readFileSync(path.join(source, "package-lock.json"), "utf8");
  assert.throws(() => P.preparar(source, source));
  const proof = P.preparar(source, dest);
  assert.equal(proof.origenIntacto, true); assert.notEqual(proof.lockOriginalSha256, proof.lockCandidatoSha256);
  assert.equal(fs.readFileSync(path.join(source, "package-lock.json"), "utf8"), raw);
  assert.throws(() => P.preparar(source, dest));
  fs.unlinkSync(path.join(dest, "package-lock.json")); fs.symlinkSync(path.join(source, "package-lock.json"), path.join(dest, "package-lock.json"));
  assert.throws(() => P.preparar(source, dest));
  assert.equal(fs.readFileSync(path.join(source, "package-lock.json"), "utf8"), raw);
});
function locksReales() {
  const bytes=fs.readFileSync(path.resolve(__dirname, "../../package-lock.json"));
  const actual = JSON.parse(require("../../modules/finanzas-personales/compatibilidad/lockBaseParcheAisladoV81.cjs").normalizar(bytes)?.bytes||bytes);
  if (actual.packages["node_modules/semver"].version === "7.8.6") Object.assign(actual.packages["node_modules/semver"], { version: "7.7.4", resolved: "https://registry.npmjs.org/semver/-/semver-7.7.4.tgz", integrity: P.ORIGINAL_INTEGRITY });
  return { base: Buffer.from(JSON.stringify(actual, null, 2) + "\n"), patched: Buffer.from(JSON.stringify(P.candidato(actual), null, 2) + "\n"), cat: require("../../modules/finanzas-personales/compatibilidad/catalogoBackendV81.json").dependencias };
}
test("perfil candidato reconstruye hash/blob históricos en memoria sin reescribir catálogo ni base", () => {
  const { base, patched, cat } = locksReales(), before = Buffer.from(base), catalog = JSON.stringify(cat);
  assert.equal(P.perfilLockHistorico(base, cat).perfil, "BASE_HISTORICA_LITERAL");
  const proof = P.perfilLockHistorico(patched, cat);
  assert.equal(proof.perfil, "CANDIDATO_PERSONAL_SEMVER_786");
  assert.equal(proof.baseHistoricaSHA256, cat.packageLockSHA256);
  assert.equal(proof.certificaBinario, false); assert.equal(proof.diferencias.length, 3);
  assert.deepEqual(base, before); assert.equal(JSON.stringify(cat), catalog);
});
for (const change of ["semver", "integrity", "mongoose", "otraEntrada", "espacios", "catalogoSha", "catalogoBlob"]) test("perfil rechaza cambio no verificado: " + change, () => {
  const { patched, cat } = locksReales(), x = JSON.parse(patched), catalog = structuredClone(cat);
  if (change === "semver") x.packages["node_modules/semver"].version = "7.8.7";
  if (change === "integrity") x.packages["node_modules/semver"].integrity = P.ORIGINAL_INTEGRITY;
  if (change === "mongoose") x.packages["node_modules/mongoose"].version = "9.13.5";
  if (change === "otraEntrada") x.packages["node_modules/otro"] = { version: "1.0.0" };
  if (change === "catalogoSha") catalog.packageLockSHA256 = "a".repeat(64);
  if (change === "catalogoBlob") catalog.packageLockBlob = "a".repeat(40);
  const raw = change === "espacios" ? Buffer.concat([patched, Buffer.from(" ")]) : Buffer.from(JSON.stringify(x, null, 2) + "\n");
  assert.throws(() => P.perfilLockHistorico(raw, catalog));
});
test("matriz rechaza runtime semver distinto del perfil candidato antes de leer artefactos", () => {
  const { patched } = locksReales(), M = require("../../modules/finanzas-personales/compatibilidad/matrizBackendV81.cjs"), Module = require("node:module");
  const read = fs.readFileSync, load = Module._load;
  try {
    fs.readFileSync = function(file, ...args) { return String(file).endsWith("/package-lock.json") ? patched : read.call(this, file, ...args); };
    Module._load = function(name, ...args) { return name === "semver/package.json" ? { version: "7.7.4" } : load.call(this, name, ...args); };
    assert.throws(() => M.matriz(), /Runtime candidato no instalado/);
  } finally { fs.readFileSync = read; Module._load = load; }
});
