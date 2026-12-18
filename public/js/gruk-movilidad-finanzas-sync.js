(function (root) {
  "use strict";

  const offline =
    typeof module === "object" && module.exports
      ? require("./gruk-movilidad-finanzas-offline")
      : root.GRUKMovilidadFinanzasOffline;

  const transport =
    typeof module === "object" && module.exports
      ? require("./gruk-movilidad-finanzas-transport")
      : root.GRUKMovilidadFinanzasTransport;

  function crearSincronizador({
    context,
    isSessionCurrent,
    isOnline,
    authenticatedFetch,
    storage = offline,
    sender = transport.sendOperation,
    cryptoSource = root.crypto,
    lockManager = root.navigator?.locks,
    onConfirmed = null
  }) {
    if (
      typeof isSessionCurrent !== "function" ||
      typeof isOnline !== "function" ||
      typeof authenticatedFetch !== "function" ||
      typeof sender !== "function"
    ) {
      throw Error("FINANZAS_SYNC_INVALID");
    }

    const scope = Object.freeze({
      empresaId: context.empresaId,
      sedeId: context.sedeId,
      actorId: context.actorId
    });

    // GRUK_V2000_COORDINACION_MULTITAB_14F03

    for (const campo of ["empresaId", "sedeId", "actorId"]) {
      if (
        typeof scope[campo] !== "string" ||
        !/^[a-f0-9]{24}$/i.test(scope[campo])
      ) {
        throw Error("FINANZAS_SYNC_SCOPE_INVALID");
      }
    }

    const lockName = [
      "gruk-finanzas-sync-v1",
      scope.empresaId.toLowerCase(),
      scope.sedeId.toLowerCase(),
      scope.actorId.toLowerCase()
    ].join(":");

    let activa = null;
    let detenido = false;

    const guard = () =>
      !detenido && isSessionCurrent() === true;

    async function ejecutar() {
      const resumen = {
        examinadas: 0,
        confirmadas: 0,
        pendientes: 0,
        revision: 0,
        estado: "COMPLETADO"
      };

      if (!guard()) {
        return Object.freeze({
          ...resumen,
          estado: "SESSION_BLOCKED"
        });
      }

      if (isOnline() !== true) {
        return Object.freeze({
          ...resumen,
          estado: "OFFLINE"
        });
      }

      try {
        const operaciones = await storage.listPending({
          context: scope,
          limit: 100,
          isSessionCurrent: guard
        });

        for (const operation of operaciones) {
          if (!guard()) {
            resumen.estado = "SESSION_BLOCKED";
            break;
          }

          if (isOnline() !== true) {
            resumen.estado = "OFFLINE";
            break;
          }

          resumen.examinadas++;

          const receipt = await sender({
            context: scope,
            operation,
            isSessionCurrent: guard,
            isOnline,
            authenticatedFetch,
            cryptoSource
          });

          if (!guard()) {
            resumen.estado = "SESSION_BLOCKED";
            break;
          }

          if (
            receipt.status === "SERVER_CONFIRMED" &&
            receipt.serverConfirmed === true
          ) {
            await storage.confirmarPendiente({
              context: scope,
              operation,
              receipt,
              isSessionCurrent: guard,
              cryptoSource
            });

            resumen.confirmadas++;

            // GRUK_V2000_NOTIFICACION_CONFIRMADA_14G08R1

            if (
              guard() &&
              typeof onConfirmed === "function"
            ) {
              try {
                onConfirmed(Object.freeze({
                  operation,
                  receipt
                }));
              } catch {
                // Un error visual no revierte ni duplica
                // una operación financiera confirmada.
              }
            }

            continue;
          }

          resumen.pendientes++;

          if (receipt.status === "SESSION_BLOCKED") {
            resumen.estado = "SESSION_BLOCKED";
            break;
          }

          if (
            [
              "CONFLICT_REVIEW",
              "VALIDATION_REVIEW",
              "CONFIRMATION_INVALID"
            ].includes(receipt.status)
          ) {
            resumen.revision++;
            resumen.estado = "REQUIERE_REVISION";
            continue;
          }

          resumen.estado = receipt.status;
          break;
        }

        if (
          guard() &&
          resumen.estado === "COMPLETADO"
        ) {
          const restantes = await storage.listPending({
            context: scope,
            limit: 1,
            isSessionCurrent: guard
          });

          if (restantes.length > 0) {
            resumen.estado = "PENDIENTES_RESTANTES";
          }
        }

      } catch {
        resumen.estado = guard()
          ? "PENDING_RETRY"
          : "SESSION_BLOCKED";
      }

      return Object.freeze(resumen);
    }

    function resumenSinEnvio(estado) {
      return Object.freeze({
        examinadas: 0,
        confirmadas: 0,
        pendientes: 0,
        revision: 0,
        estado
      });
    }

    async function ejecutarCoordinado() {
      if (!guard()) {
        return resumenSinEnvio("SESSION_BLOCKED");
      }

      if (isOnline() !== true) {
        return resumenSinEnvio("OFFLINE");
      }

      if (
        !lockManager ||
        typeof lockManager.request !== "function"
      ) {
        // En navegadores sin Web Locks se conserva la cola.
        // No se simula una exclusión mutua inexistente.
        return resumenSinEnvio("LOCK_UNAVAILABLE");
      }

      try {
        return await lockManager.request(
          lockName,
          {
            mode: "exclusive",
            ifAvailable: true
          },
          async lock => {
            if (!lock) {
              return resumenSinEnvio("SYNC_BUSY");
            }

            if (!guard()) {
              return resumenSinEnvio("SESSION_BLOCKED");
            }

            return ejecutar();
          }
        );
      } catch {
        return resumenSinEnvio(
          guard() ? "PENDING_RETRY" : "SESSION_BLOCKED"
        );
      }
    }

    function sincronizar() {
      if (activa) return activa;

      activa = ejecutarCoordinado().finally(() => {
        activa = null;
      });

      return activa;
    }

    function detener() {
      detenido = true;
    }

    return Object.freeze({
      sincronizar,
      detener
    });
  }

  const api = Object.freeze({
    crearSincronizador
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GRUKMovilidadFinanzasSync = api;
  }

})(globalThis);
