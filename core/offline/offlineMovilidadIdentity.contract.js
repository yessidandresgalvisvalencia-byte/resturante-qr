"use strict";

const { createHash } = require("node:crypto");

const HEX24 = /^[a-f0-9]{24}$/i;
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

function fail(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

function canonical(value, depth = 0) {
  if (depth > 12) {
    fail("MOVILIDAD_INVALID_PAYLOAD");
  }

  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "string"
  ) {
    return JSON.stringify(value);
  }

  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      fail("MOVILIDAD_INVALID_NUMBER");
    }
    return JSON.stringify(value);
  }

  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    fail("MOVILIDAD_INVALID_PAYLOAD");
  }

  const keys = Object.keys(value).sort();

  return "{" + keys.map(key => {
    if (
      ["__proto__", "constructor", "prototype"].includes(key) ||
      key.startsWith("$") ||
      key.includes(".") ||
      /[\x00-\x1f\x7f]/u.test(key)
    ) {
      fail("MOVILIDAD_UNSAFE_KEY");
    }

    return JSON.stringify(key) + ":" +
      canonical(value[key], depth + 1);

  }).join(",") + "}";
}

function buildOperationIdentity({
  context,
  eventId,
  payload
} = {}) {

  if (
    !context ||
    !["empresaId", "sedeId", "actorId"].every(
      key => typeof context[key] === "string" &&
        HEX24.test(context[key])
    )
  ) {
    fail("MOVILIDAD_AUTH_REQUIRED");
  }

  if (
    typeof eventId !== "string" ||
    !ULID.test(eventId)
  ) {
    fail("MOVILIDAD_INVALID_EVENT");
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    Object.getPrototypeOf(payload) !== Object.prototype
  ) {
    fail("MOVILIDAD_INVALID_PAYLOAD");
  }

  for (const key of [
    "empresaId",
    "sedeId",
    "actorId",
    "usuarioId",
    "creadoPor",
    "moneda",
    "_id",
    "estado"
  ]) {
    if (Object.hasOwn(payload, key)) {
      fail("MOVILIDAD_PROTECTED_FIELD");
    }
  }

  const scope = {
    empresaId: context.empresaId.toLowerCase(),
    sedeId: context.sedeId.toLowerCase(),
    actorId: context.actorId.toLowerCase()
  };

  const tipo = "MOVILIDAD_VEHICULO_REGISTRADO";

  const identity = canonical({
    ...scope,
    tipo,
    eventId
  });

  const content = canonical(payload);

  if (Buffer.byteLength(content, "utf8") > 16384) {
    fail("MOVILIDAD_PAYLOAD_TOO_LARGE");
  }

  const hash = value =>
    createHash("sha256")
      .update(value, "utf8")
      .digest("hex");

  return Object.freeze({
    ...scope,
    tipo,
    eventId,
    operationKey: hash(identity),
    payloadHash: hash(content)
  });
}

function classifyReplay(previous, incoming) {

  if (!previous) return "NUEVA";

  if (
    !incoming ||
    previous.operationKey !== incoming.operationKey
  ) {
    fail("MOVILIDAD_OPERATION_MISMATCH");
  }

  if (
    previous.payloadHash !== incoming.payloadHash
  ) {
    fail("MOVILIDAD_EVENT_CONFLICT");
  }

  return "REPETIDA";
}

module.exports = {
  buildOperationIdentity,
  classifyReplay
};
