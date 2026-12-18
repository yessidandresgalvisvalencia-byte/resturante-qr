"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const P = require("../../modules/finanzas-personales/compatibilidad/semverParcheAisladoV81.cjs");
const baseline = () => ({ lockfileVersion: 3, packages: { "": { name: "fixture" }, "node_modules/semver": { version: "7.7.4", resolved: "https://registry.npmjs.org/semver/-/semver-7.7.4.tgz", integrity: "sha512-fixture", license: "ISC" }, "node_modules/otro": { version: "1.0.0" } } });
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
  ["baseline nuevo", x => { x.packages["node_modules/semver"].version = "7.8.6"; }],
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
