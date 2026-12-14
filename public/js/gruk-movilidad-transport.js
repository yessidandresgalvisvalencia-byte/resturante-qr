(function (root, factory) {
  "use strict";

  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GRUKMovilidadTransport = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ENDPOINT = "/api/movilidad/vehiculos";
  const TYPE = "MOVILIDAD_VEHICULO_REGISTRADO";
  const ID = /^[a-f0-9]{24}$/i;
  const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

  function validateScope(context) {
    if (!context || typeof context !== "object") {
      throw new Error("MOVILIDAD_SCOPE_INVALID");
    }

    const scope = {};

    for (const key of ["empresaId", "sedeId", "actorId"]) {
      if (typeof context[key] !== "string" || !ID.test(context[key])) {
        throw new Error("MOVILIDAD_SCOPE_INVALID");
      }

      scope[key] = context[key].toLowerCase();
    }

    return Object.freeze(scope);
  }

  function requireSession(guard) {
    if (typeof guard !== "function" || guard() !== true) {
      throw new Error("MOVILIDAD_SESSION_CHANGED");
    }
  }

  function canonical(value) {
    if (value === null || typeof value === "boolean" ||
        typeof value === "string" || Number.isSafeInteger(value)) {
      return JSON.stringify(value);
    }

    if (!value || typeof value !== "object" ||
        Array.isArray(value) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
      throw new Error("MOVILIDAD_PAYLOAD_INVALID");
    }

    return "{" + Object.keys(value).sort().map(key => {
      if (["__proto__", "constructor", "prototype"].includes(key) ||
          /[$.\x00-\x1f]/.test(key)) {
        throw new Error("MOVILIDAD_PAYLOAD_INVALID");
      }

      return JSON.stringify(key) + ":" + canonical(value[key]);
    }).join(",") + "}";
  }

  async function sha256(value, cryptoSource) {
    const digest = await cryptoSource.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(canonical(value))
    );

    return Array.from(new Uint8Array(digest))
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function result(status, extra = {}) {
    return Object.freeze({
      status,
      serverConfirmed: false,
      ...extra
    });
  }

  async function sendOperation({
    operation,
    context,
    isSessionCurrent,
    authenticatedFetch,
    cryptoSource = globalThis.crypto
  }) {
    requireSession(isSessionCurrent);

    const scope = validateScope(context);

    if (!operation ||
        operation.tipo !== TYPE ||
        operation.schemaVersion !== 1 ||
        operation.syncStatus !== "pending" ||
        !ULID.test(operation.eventId || "")) {
      throw new Error("MOVILIDAD_OPERATION_INVALID");
    }

    for (const key of ["empresaId", "sedeId", "actorId"]) {
      if (operation[key] !== scope[key]) {
        throw new Error("MOVILIDAD_SCOPE_MISMATCH");
      }
    }

    const tenantKey = [
      scope.empresaId,
      scope.sedeId,
      scope.actorId
    ].join(":");

    if (operation.tenantKey !== tenantKey) {
      throw new Error("MOVILIDAD_SCOPE_MISMATCH");
    }

    if (!operation.payload ||
        typeof operation.payload !== "object" ||
        Array.isArray(operation.payload)) {
      throw new Error("MOVILIDAD_PAYLOAD_INVALID");
    }

    for (const key of [
      "empresaId", "sedeId", "actorId", "usuarioId",
      "creadoPor", "moneda", "_id", "estado"
    ]) {
      if (Object.prototype.hasOwnProperty.call(operation.payload, key)) {
        throw new Error("MOVILIDAD_PAYLOAD_INVALID");
      }
    }

    if (typeof authenticatedFetch !== "function" ||
        !cryptoSource?.subtle) {
      throw new Error("MOVILIDAD_TRANSPORT_UNAVAILABLE");
    }

    const body = canonical(operation.payload);

    if (new TextEncoder().encode(body).length > 16384) {
      throw new Error("MOVILIDAD_PAYLOAD_INVALID");
    }

    const operationKey = await sha256({
      ...scope,
      tipo: TYPE,
      eventId: operation.eventId
    }, cryptoSource);

    const payloadHash = await sha256(
      JSON.parse(body),
      cryptoSource
    );

    requireSession(isSessionCurrent);

    let response;

    try {
      response = await authenticatedFetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": operation.eventId
        },
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      requireSession(isSessionCurrent);
      return result("PENDING_RETRY");
    }

    requireSession(isSessionCurrent);

    if (response.status === 401 || response.status === 403) {
      return result("SESSION_BLOCKED");
    }

    if (response.status === 409) {
      return result("CONFLICT_REVIEW");
    }

    if (response.status === 400 || response.status === 422) {
      return result("VALIDATION_REVIEW");
    }

    if (![200, 201].includes(response.status)) {
      return result("PENDING_RETRY");
    }

    let data;

    try {
      data = await response.json();
    } catch {
      requireSession(isSessionCurrent);
      return result("PENDING_RETRY");
    }

    requireSession(isSessionCurrent);

    const vehicle = data?.vehiculo;

    if (data?.ok !== true ||
        !vehicle ||
        !ID.test(vehicle._id || "") ||
        vehicle.creadoPor !== scope.actorId ||
        vehicle.operationKey !== operationKey ||
        vehicle.payloadHash !== payloadHash ||
        (response.status === 200 && data.replayed !== true)) {
      return result("CONFIRMATION_INVALID");
    }

    return result("SERVER_CONFIRMED", {
      serverConfirmed: true,
      eventId: operation.eventId,
      vehicleId: vehicle._id,
      operationKey,
      payloadHash,
      replayed: response.status === 200
    });
  }

  return Object.freeze({
    sendOperation
  });
});
