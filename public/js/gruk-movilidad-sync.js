(function (root, factory) {
  "use strict";

  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GRUKMovilidadSync = api;
  }
})(globalThis, function () {
  "use strict";

  const ID = /^[a-f0-9]{24}$/i;
  const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
  const HASH = /^[a-f0-9]{64}$/;

  const activeScopes = new Set();

  function createCoordinator({
    context,
    isSessionCurrent,
    isOnline,
    outbox,
    transport,
    authenticatedFetch,
    persistConfirmation,
    cryptoSource = globalThis.crypto
  }) {
    const scope = {};

    for (const key of ["empresaId", "sedeId", "actorId"]) {
      if (typeof context?.[key] !== "string" ||
          !ID.test(context[key])) {
        throw new Error("MOVILIDAD_SCOPE_INVALID");
      }

      scope[key] = context[key].toLowerCase();
    }

    Object.freeze(scope);

    const tenantKey = [
      scope.empresaId,
      scope.sedeId,
      scope.actorId
    ].join(":");

    if (typeof isSessionCurrent !== "function" ||
        typeof isOnline !== "function" ||
        typeof outbox?.listPending !== "function" ||
        typeof transport?.sendOperation !== "function" ||
        typeof authenticatedFetch !== "function" ||
        typeof persistConfirmation !== "function") {
      throw new Error("MOVILIDAD_SYNC_CONFIGURATION_INVALID");
    }

    let disposed = false;

    function sessionCurrent() {
      return !disposed && isSessionCurrent() === true;
    }

    function validOperation(operation) {
      return operation &&
        operation.tenantKey === tenantKey &&
        operation.empresaId === scope.empresaId &&
        operation.sedeId === scope.sedeId &&
        operation.actorId === scope.actorId &&
        operation.syncStatus === "pending" &&
        operation.schemaVersion === 1 &&
        operation.tipo === "MOVILIDAD_VEHICULO_REGISTRADO" &&
        ULID.test(operation.eventId || "");
    }

    async function synchronize({ limit = 100 } = {}) {
      if (!Number.isSafeInteger(limit) ||
          limit < 1 || limit > 100) {
        throw new Error("MOVILIDAD_SYNC_LIMIT_INVALID");
      }

      const report = {
        processed: 0,
        confirmed: 0,
        pending: 0,
        review: 0
      };

      function finish(status) {
        return Object.freeze({
          ...report,
          status
        });
      }

      if (!sessionCurrent()) {
        return finish("SESSION_BLOCKED");
      }

      if (isOnline() !== true) {
        return finish("OFFLINE");
      }

      if (activeScopes.has(tenantKey)) {
        return finish("ALREADY_RUNNING");
      }

      activeScopes.add(tenantKey);

      try {
        const operations = await outbox.listPending({
          context: scope,
          limit,
          isSessionCurrent: sessionCurrent
        });

        if (!sessionCurrent()) {
          return finish("SESSION_BLOCKED");
        }

        if (!Array.isArray(operations) ||
            operations.length > limit) {
          return finish("OUTBOX_INVALID");
        }

        const seen = new Set();

        for (const operation of operations) {
          if (!validOperation(operation) ||
              seen.has(operation.eventId)) {
            return finish("OUTBOX_INVALID");
          }

          seen.add(operation.eventId);
        }

        for (const operation of operations) {
          if (!sessionCurrent()) {
            return finish("SESSION_BLOCKED");
          }

          if (isOnline() !== true) {
            return finish("OFFLINE");
          }

          report.processed++;

          let result;

          try {
            result = await transport.sendOperation({
              operation,
              context: scope,
              isSessionCurrent: sessionCurrent,
              authenticatedFetch,
              cryptoSource
            });
          } catch {
            report.pending++;

            return finish(
              sessionCurrent()
                ? "TRANSPORT_BLOCKED"
                : "SESSION_BLOCKED"
            );
          }

          if (!sessionCurrent()) {
            report.pending++;
            return finish("SESSION_BLOCKED");
          }

          if (result?.status === "SERVER_CONFIRMED" &&
              result.serverConfirmed === true) {
            if (result.eventId !== operation.eventId ||
                !ID.test(result.vehicleId || "") ||
                !HASH.test(result.operationKey || "") ||
                !HASH.test(result.payloadHash || "")) {
              report.review++;
              return finish("CONFIRMATION_INVALID");
            }

            let receipt;

            try {
              receipt = await persistConfirmation({
                context: scope,
                operation,
                confirmation: result,
                isSessionCurrent: sessionCurrent
              });
            } catch {
              report.pending++;

              return finish(
                sessionCurrent()
                  ? "LOCAL_CONFIRMATION_FAILED"
                  : "SESSION_BLOCKED"
              );
            }

            if (!sessionCurrent()) {
              report.pending++;
              return finish("SESSION_BLOCKED");
            }

            if (receipt?.committed !== true ||
                receipt.eventId !== operation.eventId ||
                receipt.vehicleId !== result.vehicleId) {
              report.pending++;
              return finish("LOCAL_CONFIRMATION_FAILED");
            }

            report.confirmed++;
            continue;
          }

          if ([
            "CONFLICT_REVIEW",
            "VALIDATION_REVIEW",
            "CONFIRMATION_INVALID"
          ].includes(result?.status)) {
            report.review++;
            return finish(result.status);
          }

          report.pending++;

          if (result?.status === "SESSION_BLOCKED") {
            return finish("SESSION_BLOCKED");
          }

          return finish("PENDING_RETRY");
        }

        return finish("BATCH_COMPLETED");
      } catch {
        return finish(
          sessionCurrent()
            ? "OUTBOX_UNAVAILABLE"
            : "SESSION_BLOCKED"
        );
      } finally {
        activeScopes.delete(tenantKey);
      }
    }

    function dispose() {
      disposed = true;
    }

    return Object.freeze({
      synchronize,
      dispose
    });
  }

  return Object.freeze({
    createCoordinator
  });
});
