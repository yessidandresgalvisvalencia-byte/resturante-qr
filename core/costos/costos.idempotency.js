"use strict";

const crypto = require("node:crypto");

const {
  fail
} = require("./costos.errors");

/*
 * Serializacion determinista y acotada.
 * Se aplica exclusivamente a DTOs previamente
 * validados y proyecciones explicitas.
 */

function canonicalize(value, depth = 0) {
  if (depth > 20) {
    fail("COSTOS_HASH_PROFUNDIDAD");
  }

  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return JSON.stringify(value);
  }

  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      fail("COSTOS_HASH_NUMERO_INVALIDO");
    }

    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    if (value.length > 1000) {
      fail("COSTOS_HASH_ARRAY_EXCESIVO");
    }

    return "[" + value.map(
      item => canonicalize(item, depth + 1)
    ).join(",") + "]";
  }

  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);

    if (
      proto !== Object.prototype &&
      proto !== null
    ) {
      fail("COSTOS_HASH_OBJETO_INVALIDO");
    }

    const keys = Reflect.ownKeys(value);

    if (
      keys.length > 100 ||
      keys.some(key => typeof key !== "string")
    ) {
      fail("COSTOS_HASH_CAMPOS_INVALIDOS");
    }

    return "{" + keys.sort().map(key => {
      const descriptor =
        Object.getOwnPropertyDescriptor(value, key);

      if (!descriptor || !("value" in descriptor)) {
        fail("COSTOS_HASH_ACCESOR_INVALIDO");
      }

      return JSON.stringify(key) + ":" +
        canonicalize(descriptor.value, depth + 1);
    }).join(",") + "}";
  }

  fail("COSTOS_HASH_VALOR_INVALIDO");
}

function sha256(value) {
  const text = canonicalize(value);

  if (Buffer.byteLength(text, "utf8") > 262144) {
    fail("COSTOS_HASH_TAMANO_EXCESIVO");
  }

  return crypto
    .createHash("sha256")
    .update(text, "utf8")
    .digest("hex");
}

function requestFingerprint(scope, action, payload) {
  return sha256({
    version: 1,
    empresaId: scope.empresaId,
    sedeId: scope.sedeId,
    actorId: scope.actorId,
    actorTipo: scope.actorTipo,
    action,
    payload
  });
}

function verifyReplay(existing, expected) {
  if (!existing) return null;

  if (
    String(existing.empresaId) !== expected.empresaId ||
    String(existing.sedeId) !== expected.sedeId ||
    String(existing.actorId) !== expected.actorId ||
    existing.actorTipo !== expected.actorTipo ||
    existing.requestHash !== expected.requestHash ||
    existing.action !== expected.action
  ) {
    fail("COSTOS_CONFLICTO_IDEMPOTENCIA", 409);
  }

  return Object.freeze({
    ok: true,
    confirmado: true,
    repetido: true,
    operationId: existing.operationId,
    resourceId: String(existing.resourceId),
    revision: existing.revisionPosterior
  });
}

module.exports = Object.freeze({
  canonicalize,
  sha256,
  requestFingerprint,
  verifyReplay
});
