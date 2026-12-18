"use strict";
// Ensayo de compatibilidad Personal. No modifica el manifiesto/lockfile de origen.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const { createHash } = require("node:crypto"), { createRequire } = require("node:module");
const { isDeepStrictEqual } = require("node:util");
const VERSION = "7.8.6";
const INTEGRITY = "sha512-9lpSSU4Mly3mrtruwLs1eLK6+gzbzqeBFwRNjIjE+9LuDpWdYctrQlQ3ej1Ilgi7gknpsTRnPoLP8DpCHqHIJw==";
const hash = raw => createHash("sha256").update(raw).digest("hex");
function candidato(lock) {
  assert.equal(lock?.lockfileVersion, 3, "Lockfile v3 obligatorio");
  assert.ok(lock.packages && typeof lock.packages === "object", "Paquetes obligatorios");
  const keys = Object.keys(lock.packages).filter(k => /(^|\/)node_modules\/semver$/.test(k));
  assert.deepEqual(keys, ["node_modules/semver"], "No admitir copias anidadas sin revisión");
  const original = lock.packages[keys[0]];
  assert.equal(original.version, "7.7.4", "Baseline cambió: revisar antes de ensayar");
  assert.equal(original.resolved, "https://registry.npmjs.org/semver/-/semver-7.7.4.tgz");
  assert.ok(original.integrity?.startsWith("sha512-"), "Integridad original requerida");
  assert.equal(original.link, undefined, "No admitir enlaces");
  const copy = structuredClone(lock);
  Object.assign(copy.packages[keys[0]], {
    version: VERSION, resolved: `https://registry.npmjs.org/semver/-/semver-${VERSION}.tgz`, integrity: INTEGRITY
  });
  const restored = structuredClone(copy);
  restored.packages[keys[0]] = original;
  assert.ok(isDeepStrictEqual(restored, lock), "Se alteraron otras dependencias");
  return copy;
}
function auditoria(audit, exigirParche = false) {
  assert.equal(audit?.auditReportVersion, 2, "Informe npm audit v2 requerido");
  assert.equal(audit.error, undefined, "npm audit falló");
  assert.ok(audit.vulnerabilities && typeof audit.vulnerabilities === "object" && !Array.isArray(audit.vulnerabilities));
  const totals = { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 };
  for (const item of Object.values(audit.vulnerabilities)) {
    assert.ok(item && Object.hasOwn(totals, item.severity) && item.severity !== "total", "Severidad desconocida");
    totals[item.severity]++; totals.total++;
  }
  for (const [key, value] of Object.entries(totals)) {
    assert.equal(audit.metadata?.vulnerabilities?.[key], value, `Resumen inconsistente: ${key}`);
  }
  if (exigirParche) assert.equal(audit.vulnerabilities.semver, undefined, "Persiste aviso de semver");
  return totals;
}
function jwtSmoke(dir) {
  const req = createRequire(path.join(path.resolve(dir), "package.json"));
  assert.equal(req("semver/package.json").version, VERSION);
  const jwt = req("jsonwebtoken"), secret = "solo-fixture-personal-no-credencial-real";
  const options = { algorithms: ["HS256"], issuer: "fp-ensayo", audience: "fp-test" };
  const token = jwt.sign({ sub: "usuario-sintetico" }, secret, { algorithm: "HS256", issuer: options.issuer, audience: options.audience, expiresIn: "1h" });
  assert.equal(jwt.verify(token, secret, options).sub, "usuario-sintetico");
  assert.throws(() => jwt.verify(token, secret + "otro", options));
  assert.throws(() => jwt.verify(token, secret, { ...options, issuer: "otro" }));
  const parts = token.split("."); parts[1] = Buffer.from('{"sub":"otro"}').toString("base64url");
  assert.throws(() => jwt.verify(parts.join("."), secret, options));
  const expired = jwt.sign({ sub: "usuario-sintetico" }, secret, { expiresIn: -1 });
  assert.throws(() => jwt.verify(expired, secret, { algorithms: ["HS256"] }));
  return { version: VERSION, jwt: "cinco comprobaciones aprobadas", datos: "sintéticos" };
}
function preparar(source, destination) {
  const origin = fs.realpathSync(source), dest = fs.realpathSync(destination);
  const relative = path.relative(origin, dest);
  assert.ok(relative.startsWith(".." + path.sep), "La copia debe estar fuera del repositorio");
  assert.ok(path.relative(dest, origin).startsWith(".." + path.sep), "La copia no puede contener el origen");
  const files = ["package.json", "package-lock.json"];
  const before = files.map(file => fs.readFileSync(path.join(origin, file)));
  files.forEach((file, i) => {
    assert.ok(fs.lstatSync(path.join(dest, file)).isFile() && !fs.lstatSync(path.join(dest, file)).isSymbolicLink(), "Archivo regular obligatorio en la copia");
    assert.deepEqual(fs.readFileSync(path.join(dest, file)), before[i], "La copia no coincide con el origen");
  });
  const lock = candidato(JSON.parse(before[1]));
  const raw = JSON.stringify(lock, null, 2) + "\n";
  fs.writeFileSync(path.join(dest, "package-lock.json"), raw);
  files.forEach((file, i) => assert.deepEqual(fs.readFileSync(path.join(origin, file)), before[i], "Origen modificado"));
  const evidence = { alcance: "candidato aislado Personal; no remediación del árbol compartido", version: VERSION, integrity: INTEGRITY, manifestOriginalSha256: hash(before[0]), lockOriginalSha256: hash(before[1]), lockCandidatoSha256: hash(raw), paquetesCambiados: ["node_modules/semver"], origenIntacto: true };
  fs.writeFileSync(path.join(dest, "semver-candidato-evidencia.json"), JSON.stringify(evidence, null, 2) + "\n");
  return evidence;
}
module.exports = { candidato, auditoria, jwtSmoke, preparar, VERSION, INTEGRITY };
if (require.main === module) {
  const [mode, dir, auditFile] = process.argv.slice(2);
  if (mode === "preparar") console.log(JSON.stringify(preparar(process.cwd(), dir)));
  else if (mode === "verificar") {
    const totals = auditoria(JSON.parse(fs.readFileSync(auditFile, "utf8")), true);
    console.log(JSON.stringify({ ...jwtSmoke(dir), auditoria: totals }));
  } else throw new Error("Modo requerido: preparar COPIA | verificar COPIA INFORME_AUDIT");
}
