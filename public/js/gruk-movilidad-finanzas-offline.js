(function (root) {
  "use strict";

  const identidad = typeof module === "object" && module.exports
    ? require("./gruk-movilidad-outbox.js")
    : root.GRUKMovilidadOutbox;

  const ID = /^[a-f0-9]{24}$/i;
  const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

  const TIPOS = Object.freeze({
    INGRESO: "/api/movilidad/finanzas/ingresos",
    GASTO: "/api/movilidad/finanzas/gastos"
  });

  const CATEGORIAS = Object.freeze([
    "combustible",
    "mantenimiento",
    "repuestos",
    "llantas",
    "lavado",
    "parqueadero",
    "peajes",
    "seguro",
    "tecnomecanica",
    "multas",
    "otro"
  ]);

  function fallar(codigo) {
    throw new Error(codigo);
  }

  function exigirSesion(guard) {
    if (typeof guard !== "function" || guard() !== true) {
      fallar("FINANZAS_SESSION_CHANGED");
    }
  }

  function validarPayload(tipo, payload) {
    if (!Object.hasOwn(TIPOS, tipo)) {
      fallar("FINANZAS_OPERATION_NOT_ALLOWED");
    }

    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload) ||
      ![Object.prototype, null].includes(
        Object.getPrototypeOf(payload)
      )
    ) {
      fallar("FINANZAS_PAYLOAD_INVALID");
    }

    const campos = tipo === "INGRESO"
      ? ["montoMinor", "tipo", "descripcion", "fecha"]
      : ["valorMinor", "categoria", "descripcion", "fecha"];

    const datos = {};

    for (const campo of Reflect.ownKeys(payload)) {
      if (
        typeof campo !== "string" ||
        !campos.includes(campo)
      ) {
        fallar("FINANZAS_FIELD_NOT_ALLOWED");
      }

      const descriptor =
        Object.getOwnPropertyDescriptor(payload, campo);

      if (!descriptor || !Object.hasOwn(descriptor, "value")) {
        fallar("FINANZAS_PAYLOAD_INVALID");
      }

      datos[campo] = descriptor.value;
    }

    const importe = tipo === "INGRESO"
      ? datos.montoMinor
      : datos.valorMinor;

    if (!Number.isSafeInteger(importe) || importe <= 0) {
      fallar("FINANZAS_AMOUNT_INVALID");
    }

    if (
      tipo === "INGRESO" &&
      !["viaje", "propina", "otro"].includes(datos.tipo)
    ) {
      fallar("FINANZAS_INCOME_TYPE_INVALID");
    }

    if (
      tipo === "GASTO" &&
      !CATEGORIAS.includes(datos.categoria)
    ) {
      fallar("FINANZAS_EXPENSE_CATEGORY_INVALID");
    }

    if (
      typeof datos.descripcion !== "string" ||
      datos.descripcion.length > 300
    ) {
      fallar("FINANZAS_DESCRIPTION_INVALID");
    }

    if (typeof datos.fecha !== "string") {
      fallar("FINANZAS_DATE_REQUIRED");
    }

    const fecha = new Date(datos.fecha);

    if (
      !Number.isFinite(fecha.getTime()) ||
      fecha.toISOString() !== datos.fecha
    ) {
      fallar("FINANZAS_DATE_INVALID");
    }

    return Object.freeze(datos);
  }

  function crearOperacion({
    context,
    tipo,
    payload,
    isSessionCurrent,
    now = Date.now(),
    cryptoSource = root.crypto
  }) {
    exigirSesion(isSessionCurrent);

    const scope = identidad.identity(context);

    if (
      !Number.isSafeInteger(now) ||
      now < 0 ||
      now > 281474976710655
    ) {
      fallar("FINANZAS_TIMESTAMP_INVALID");
    }

    const datos = validarPayload(tipo, {
      ...validarEntrada(payload),
      fecha: new Date(now).toISOString()
    });

    const eventId = identidad.newEventId(
      now,
      cryptoSource
    );

    exigirSesion(isSessionCurrent);

    return Object.freeze({
      ...scope,
      tenantKey: identidad.tenantKey(scope),
      eventId,
      tipo,
      schemaVersion: 1,
      payload: datos,
      syncStatus: "pending",
      serverConfirmed: false,
      createdAt: new Date(now).toISOString()
    });
  }

  function validarEntrada(payload) {
    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload) ||
      ![Object.prototype, null].includes(
        Object.getPrototypeOf(payload)
      )
    ) {
      fallar("FINANZAS_PAYLOAD_INVALID");
    }

    const resultado = {};

    for (const campo of Reflect.ownKeys(payload)) {
      if (
        typeof campo !== "string" ||
        ![
          "montoMinor",
          "valorMinor",
          "tipo",
          "categoria",
          "descripcion"
        ].includes(campo)
      ) {
        fallar("FINANZAS_FIELD_NOT_ALLOWED");
      }

      const descriptor =
        Object.getOwnPropertyDescriptor(payload, campo);

      if (!descriptor || !Object.hasOwn(descriptor, "value")) {
        fallar("FINANZAS_PAYLOAD_INVALID");
      }

      resultado[campo] = descriptor.value;
    }

    return resultado;
  }

  function validarOperacion({
    context,
    operation,
    isSessionCurrent
  }) {
    exigirSesion(isSessionCurrent);

    const scope = identidad.identity(context);

    if (
      !operation ||
      operation.schemaVersion !== 1 ||
      operation.syncStatus !== "pending" ||
      operation.serverConfirmed !== false ||
      typeof operation.eventId !== "string" ||
      !ULID.test(operation.eventId) ||
      operation.tenantKey !== identidad.tenantKey(scope)
    ) {
      fallar("FINANZAS_RECORD_INVALID");
    }

    for (const campo of ["empresaId", "sedeId", "actorId"]) {
      if (
        !ID.test(operation[campo] || "") ||
        operation[campo] !== scope[campo]
      ) {
        fallar("FINANZAS_SCOPE_MISMATCH");
      }
    }

    const payload = validarPayload(
      operation.tipo,
      operation.payload
    );

    if (payload.fecha !== operation.createdAt) {
      fallar("FINANZAS_DATE_MISMATCH");
    }

    exigirSesion(isSessionCurrent);

    return Object.freeze({
      endpoint: TIPOS[operation.tipo],
      eventId: operation.eventId,
      payload
    });
  }

  // GRUK_V2000_FINANZAS_INDEXEDDB_14D

  const DB_NAME = "gruk-movilidad-finanzas-offline-v1";
  const STORE = "financialOperations";
  const VERSION = 1;

  function abrirBase() {
    return new Promise((resolve, reject) => {
      if (!root.indexedDB) {
        reject(Error("FINANZAS_INDEXEDDB_UNAVAILABLE"));
        return;
      }

      const request = root.indexedDB.open(
        DB_NAME,
        VERSION
      );

      let bloqueada = false;

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, {
            keyPath: ["tenantKey", "eventId"]
          });

          store.createIndex(
            "tenantStatus",
            ["tenantKey", "syncStatus"],
            { unique: false }
          );
        }
      };

      request.onerror = () => reject(
        request.error || Error("FINANZAS_DB_OPEN_FAILED")
      );

      request.onblocked = () => {
        bloqueada = true;
        reject(Error("FINANZAS_DB_BLOCKED"));
      };

      request.onsuccess = () => {
        const db = request.result;

        if (bloqueada) {
          db.close();
          return;
        }

        db.onversionchange = () => db.close();

        resolve(db);
      };
    });
  }

  function transaccion(db, modo, trabajo) {
    return new Promise((resolve, reject) => {
      const tx = modo === "readwrite"
        ? db.transaction(STORE, modo, {
            durability: "strict"
          })
        : db.transaction(STORE, modo);

      const store = tx.objectStore(STORE);

      let resultado;

      tx.oncomplete = () => resolve(resultado);

      tx.onerror = () => reject(
        tx.error || Error("FINANZAS_DB_ERROR")
      );

      tx.onabort = () => reject(
        tx.error || Error("FINANZAS_DB_ABORT")
      );

      try {
        trabajo(
          store,
          valor => { resultado = valor; },
          tx
        );
      } catch (error) {
        try { tx.abort(); } catch {}
        reject(error);
      }
    });
  }

  async function guardarPendiente({
    context,
    operation,
    isSessionCurrent
  }) {
    exigirSesion(isSessionCurrent);

    const scope = identidad.identity(context);

    const validada = validarOperacion({
      context: scope,
      operation,
      isSessionCurrent
    });

    // Reconstruir únicamente campos autorizados.
    const registro = {
      ...scope,
      tenantKey: identidad.tenantKey(scope),
      eventId: validada.eventId,
      tipo: operation.tipo,
      schemaVersion: 1,
      payload: { ...validada.payload },
      syncStatus: "pending",
      serverConfirmed: false,
      createdAt: validada.payload.fecha
    };

    const db = await abrirBase();

    try {
      exigirSesion(isSessionCurrent);

      await transaccion(
        db,
        "readwrite",
        (store, resultado, tx) => {
          const clave = [
            registro.tenantKey,
            registro.eventId
          ];

          const consulta = store.get(clave);

          consulta.onsuccess = () => {
            try {
              exigirSesion(isSessionCurrent);

              const anterior = consulta.result;

              if (anterior) {
                const previa = validarOperacion({
                  context: scope,
                  operation: anterior,
                  isSessionCurrent
                });

                const canonico = datos =>
                  JSON.stringify(
                    Object.keys(datos).sort().map(
                      clave => [clave, datos[clave]]
                    )
                  );

                if (
                  anterior.tipo !== registro.tipo ||
                  canonico(previa.payload) !==
                    canonico(registro.payload)
                ) {
                  fallar("FINANZAS_EVENT_CONFLICT");
                }

                resultado(true);
                return;
              }

              const escritura = store.add(registro);

              escritura.onsuccess = () => {
                try {
                  exigirSesion(isSessionCurrent);
                  resultado(true);
                } catch {
                  tx.abort();
                }
              };

            } catch {
              tx.abort();
            }
          };
        }
      );

      exigirSesion(isSessionCurrent);

      return Object.freeze({
        eventId: registro.eventId,
        syncStatus: "pending",
        serverConfirmed: false,
        localCommitted: true
      });

    } finally {
      db.close();
    }
  }

  async function enqueue({
    context,
    tipo,
    payload,
    isSessionCurrent,
    now = Date.now(),
    cryptoSource = root.crypto
  }) {
    const operation = crearOperacion({
      context,
      tipo,
      payload,
      isSessionCurrent,
      now,
      cryptoSource
    });

    await guardarPendiente({
      context,
      operation,
      isSessionCurrent
    });

    return operation;
  }

  async function listPending({
    context,
    limit = 100,
    isSessionCurrent
  }) {
    exigirSesion(isSessionCurrent);

    const scope = identidad.identity(context);

    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      fallar("FINANZAS_LIMIT_INVALID");
    }

    const tenant = identidad.tenantKey(scope);
    const db = await abrirBase();

    try {
      exigirSesion(isSessionCurrent);

      const registros = await transaccion(
        db,
        "readonly",
        (store, resultado, tx) => {
          const pendientes = [];

          const request = store
            .index("tenantStatus")
            .openCursor(
              root.IDBKeyRange.only([
                tenant,
                "pending"
              ])
            );

          request.onsuccess = () => {
            try {
              exigirSesion(isSessionCurrent);

              const cursor = request.result;

              if (!cursor || pendientes.length >= limit) {
                resultado(pendientes);
                return;
              }

              const registro = cursor.value;

              validarOperacion({
                context: scope,
                operation: registro,
                isSessionCurrent
              });

              if (
                !Array.isArray(cursor.primaryKey) ||
                cursor.primaryKey[0] !== tenant ||
                cursor.primaryKey[1] !== registro.eventId
              ) {
                fallar("FINANZAS_RECORD_KEY_INVALID");
              }

              pendientes.push(
                Object.freeze({
                  ...registro,
                  payload: Object.freeze({
                    ...registro.payload
                  })
                })
              );

              cursor.continue();

            } catch {
              tx.abort();
            }
          };
        }
      );

      exigirSesion(isSessionCurrent);

      return Object.freeze(registros);

    } finally {
      db.close();
    }
  }

  // GRUK_V2000_CONFIRMACION_LOCAL_14F01

  async function confirmarPendiente({
    context,
    operation,
    receipt,
    isSessionCurrent,
    cryptoSource = root.crypto
  }) {
    exigirSesion(isSessionCurrent);

    const scope = identidad.identity(context);

    const validada = validarOperacion({
      context: scope,
      operation,
      isSessionCurrent
    });

    if (
      !receipt ||
      receipt.status !== "SERVER_CONFIRMED" ||
      receipt.serverConfirmed !== true ||
      receipt.eventId !== operation.eventId ||
      !ID.test(receipt.registroId || "") ||
      !/^[a-f0-9]{64}$/.test(receipt.operationKey || "") ||
      !/^[a-f0-9]{64}$/.test(receipt.payloadHash || "")
    ) {
      fallar("FINANZAS_RECEIPT_INVALID");
    }

    const transport =
      typeof module === "object" && module.exports
        ? require("./gruk-movilidad-finanzas-transport")
        : root.GRUKMovilidadFinanzasTransport;

    if (!transport) {
      fallar("FINANZAS_TRANSPORT_REQUIRED");
    }

    const expectedKey = await transport.sha256({
      ...scope,
      tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
      eventId: operation.eventId
    }, cryptoSource);

    const expectedHash = await transport.sha256(
      validada.payload,
      cryptoSource
    );

    exigirSesion(isSessionCurrent);

    if (
      receipt.operationKey !== expectedKey ||
      receipt.payloadHash !== expectedHash
    ) {
      fallar("FINANZAS_RECEIPT_MISMATCH");
    }

    const db = await abrirBase();

    try {
      exigirSesion(isSessionCurrent);

      const eliminado = await transaccion(
        db,
        "readwrite",
        (store, resultado, tx) => {
          const key = [
            identidad.tenantKey(scope),
            operation.eventId
          ];

          const consulta = store.get(key);

          consulta.onsuccess = () => {
            try {
              exigirSesion(isSessionCurrent);

              if (!consulta.result) {
                resultado(false);
                return;
              }

              const anterior = validarOperacion({
                context: scope,
                operation: consulta.result,
                isSessionCurrent
              });

              if (
                consulta.result.tipo !== operation.tipo ||
                transport.canonico(anterior.payload) !==
                  transport.canonico(validada.payload)
              ) {
                fallar("FINANZAS_LOCAL_CONFLICT");
              }

              const borrar = store.delete(key);

              borrar.onsuccess = () => {
                try {
                  exigirSesion(isSessionCurrent);
                  resultado(true);
                } catch {
                  tx.abort();
                }
              };

            } catch {
              tx.abort();
            }
          };
        }
      );

      exigirSesion(isSessionCurrent);

      return Object.freeze({
        eventId: operation.eventId,
        eliminado,
        serverConfirmed: true
      });

    } finally {
      db.close();
    }
  }

  const api = Object.freeze({
    crearOperacion,
    validarOperacion,
    validarPayload,
    guardarPendiente,
    enqueue,
    listPending,
    confirmarPendiente
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GRUKMovilidadFinanzasOffline = api;
  }

})(globalThis);
