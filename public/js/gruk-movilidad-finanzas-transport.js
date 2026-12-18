(function (root) {
  "use strict";

  const offline =
    typeof module === "object" && module.exports
      ? require("./gruk-movilidad-finanzas-offline")
      : root.GRUKMovilidadFinanzasOffline;

  const ID = /^[a-f0-9]{24}$/i;
  const HASH = /^[a-f0-9]{64}$/;

  function exigirSesion(guard) {
    if (
      typeof guard !== "function" ||
      guard() !== true
    ) {
      throw Error("FINANZAS_SESSION_CHANGED");
    }
  }

  function resultado(status, extra = {}) {
    return Object.freeze({
      status,
      serverConfirmed: false,
      ...extra
    });
  }

  function canonico(value) {
    if (
      value === null ||
      typeof value === "string" ||
      typeof value === "boolean" ||
      Number.isSafeInteger(value)
    ) {
      return JSON.stringify(value);
    }

    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      ![Object.prototype, null].includes(
        Object.getPrototypeOf(value)
      )
    ) {
      throw Error("FINANZAS_CANONICAL_INVALID");
    }

    return "{" + Object.keys(value)
      .sort()
      .map(key => {
        const descriptor =
          Object.getOwnPropertyDescriptor(value, key);

        if (
          !descriptor ||
          !Object.hasOwn(descriptor, "value") ||
          ["__proto__", "constructor", "prototype"]
            .includes(key) ||
          /[$.\x00-\x1f]/.test(key)
        ) {
          throw Error("FINANZAS_CANONICAL_INVALID");
        }

        return JSON.stringify(key) + ":" +
          canonico(descriptor.value);
      })
      .join(",") + "}";
  }

  async function sha256(value, cryptoSource) {
    if (!cryptoSource?.subtle) {
      throw Error("FINANZAS_CRYPTO_REQUIRED");
    }

    const bytes = new TextEncoder().encode(
      canonico(value)
    );

    const digest = await cryptoSource.subtle.digest(
      "SHA-256",
      bytes
    );

    return Array.from(new Uint8Array(digest))
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  async function verificarRespuesta({
    operation,
    context,
    data,
    status,
    isSessionCurrent,
    cryptoSource = root.crypto
  }) {
    exigirSesion(isSessionCurrent);

    const validada = offline.validarOperacion({
      context,
      operation,
      isSessionCurrent
    });

    const registro = operation.tipo === "INGRESO"
      ? data?.ingreso
      : data?.gasto;

    if (
      data?.ok !== true ||
      ![200, 201].includes(status) ||
      (status === 200 && data.replayed !== true) ||
      (status === 201 && data.replayed !== false) ||
      !registro ||
      typeof registro._id !== "string" ||
      !ID.test(registro._id) ||
      registro.empresaId !== operation.empresaId ||
      registro.sedeId !== operation.sedeId ||
      registro.usuarioId !== operation.actorId ||
      registro.moneda !== "COP" ||
      !HASH.test(registro.operationKey || "") ||
      !HASH.test(registro.payloadHash || "")
    ) {
      return resultado("CONFIRMATION_INVALID");
    }

    const expectedHash = await sha256(
      validada.payload,
      cryptoSource
    );

    exigirSesion(isSessionCurrent);

    // GRUK_V2000_IDENTIDAD_CRIPTOGRAFICA_14ER2
    // Compatibilidad exacta con el contrato vigente.
    const expectedKey = await sha256({
      empresaId: operation.empresaId,
      sedeId: operation.sedeId,
      actorId: operation.actorId,
      tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
      eventId: operation.eventId
    }, cryptoSource);

    exigirSesion(isSessionCurrent);

    if (
      registro.payloadHash !== expectedHash ||
      registro.operationKey !== expectedKey
    ) {
      return resultado("CONFIRMATION_INVALID");
    }

    const importe = operation.tipo === "INGRESO"
      ? registro.montoMinor
      : registro.valorMinor;

    const importeOriginal = operation.tipo === "INGRESO"
      ? validada.payload.montoMinor
      : validada.payload.valorMinor;

    if (
      importe !== importeOriginal ||
      registro.fecha !== validada.payload.fecha ||
      registro.descripcion !== validada.payload.descripcion
    ) {
      return resultado("CONFIRMATION_INVALID");
    }

    if (operation.tipo === "INGRESO") {
      if (registro.tipo !== validada.payload.tipo) {
        return resultado("CONFIRMATION_INVALID");
      }

      const d = registro.distribucion;

      const campos = [
        "gananciaMinor",
        "compensacionDuenoMinor",
        "impuestosMinor",
        "operacionMinor"
      ];

      if (
        !d ||
        campos.some(c =>
          !Number.isSafeInteger(d[c]) || d[c] < 0
        )
      ) {
        return resultado("CONFIRMATION_INVALID");
      }

      const suma = campos.reduce(
        (total, c) => total + BigInt(d[c]),
        0n
      );

      if (
        suma !== BigInt(importe) ||
        BigInt(d.gananciaMinor) * 10n < BigInt(importe)
      ) {
        return resultado("CONFIRMATION_INVALID");
      }

    } else if (
      registro.categoria !== validada.payload.categoria
    ) {
      return resultado("CONFIRMATION_INVALID");
    }

    // Recibo verificado. La confirmación local requiere
    // una transacción IndexedDB independiente.
    return resultado("SERVER_CONFIRMED", {
      serverConfirmed: true,
      eventId: operation.eventId,
      registroId: registro._id,
      operationKey: registro.operationKey,
      payloadHash: registro.payloadHash,
      replayed: data.replayed,

      // GRUK_V2000_REPARTO_CONFIRMADO_14G08R1
      ...(operation.tipo === "INGRESO" ? {
        distribucion: Object.freeze({
          gananciaMinor:
            registro.distribucion.gananciaMinor,
          compensacionDuenoMinor:
            registro.distribucion.compensacionDuenoMinor,
          impuestosMinor:
            registro.distribucion.impuestosMinor,
          operacionMinor:
            registro.distribucion.operacionMinor
        })
      } : {})
    });
  }

  async function sendOperation({
    context,
    operation,
    isSessionCurrent,
    isOnline,
    authenticatedFetch,
    cryptoSource = root.crypto
  }) {
    exigirSesion(isSessionCurrent);

    const validada = offline.validarOperacion({
      context,
      operation,
      isSessionCurrent
    });

    if (
      typeof authenticatedFetch !== "function" ||
      typeof isOnline !== "function"
    ) {
      throw Error("FINANZAS_TRANSPORT_INVALID");
    }

    if (isOnline() !== true) {
      return resultado("OFFLINE");
    }

    const body = canonico(validada.payload);

    exigirSesion(isSessionCurrent);

    let response;

    try {
      response = await authenticatedFetch(
        validada.endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": validada.eventId
          },
          body,
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(15000)
        }
      );

    } catch {
      exigirSesion(isSessionCurrent);
      return resultado("PENDING_RETRY");
    }

    exigirSesion(isSessionCurrent);

    if ([401, 403].includes(response.status)) {
      return resultado("SESSION_BLOCKED");
    }

    if (response.status === 409) {
      return resultado("CONFLICT_REVIEW");
    }

    if ([400, 422].includes(response.status)) {
      return resultado("VALIDATION_REVIEW");
    }

    if (![200, 201].includes(response.status)) {
      return resultado("PENDING_RETRY");
    }

    let data;

    try {
      data = await response.json();
    } catch {
      exigirSesion(isSessionCurrent);
      return resultado("PENDING_RETRY");
    }

    exigirSesion(isSessionCurrent);

    return verificarRespuesta({
      operation,
      context,
      data,
      status: response.status,
      isSessionCurrent,
      cryptoSource
    });
  }

  const api = Object.freeze({
    canonico,
    sha256,
    verificarRespuesta,
    sendOperation
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GRUKMovilidadFinanzasTransport = api;
  }

})(globalThis);
