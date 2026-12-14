/* GRUK Movilidad: durable vehicle registration queue.
 * Independent from orders, inventory and financial posting.
 */
(function(root) {
  "use strict";

  const DB_NAME = "gruk-movilidad-offline-v1";
  const STORE = "vehicleOperations";
  const VERSION = 1;

  const ID = /^[a-f0-9]{24}$/i;
  const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
  const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

  const FIELDS = Object.freeze([
    "tipo",
    "marca",
    "modelo",
    "placa",
    "anio",
    "combustible",
    "cilindrajeCC",
    "propiedad",
    "kilometrajeInicial",
    "kilometrajeActual",
    "valorComercialMinor",
    "valorAdquisicionMinor",
    "fechaAdquisicion"
  ]);

  const NUMERIC = new Set([
    "anio",
    "cilindrajeCC",
    "kilometrajeInicial",
    "kilometrajeActual",
    "valorComercialMinor",
    "valorAdquisicionMinor"
  ]);

  const NULLABLE = new Set([
    "cilindrajeCC",
    "valorComercialMinor",
    "valorAdquisicionMinor",
    "fechaAdquisicion"
  ]);

  function fail(code) {
    throw new Error(code);
  }

  function identity(context) {
    if (!context || typeof context !== "object") {
      fail("MOVILIDAD_CONTEXT_REQUIRED");
    }

    const result = {};

    for (const field of ["empresaId", "sedeId", "actorId"]) {
      if (!Object.prototype.hasOwnProperty.call(context, field) ||
          typeof context[field] !== "string" ||
          !ID.test(context[field])) {
        fail("MOVILIDAD_CONTEXT_INVALID");
      }

      result[field] = context[field].toLowerCase();
    }

    return Object.freeze(result);
  }

  function tenantKey(context) {
    const scope = identity(context);

    return [
      scope.empresaId,
      scope.sedeId,
      scope.actorId
    ].join(":");
  }

  function requireSession(guard) {
    if (typeof guard !== "function" || guard() !== true) {
      fail("MOVILIDAD_SESSION_CHANGED");
    }
  }

  function newEventId(
    now = Date.now(),
    cryptoSource = root.crypto
  ) {
    if (!Number.isSafeInteger(now) ||
        now < 0 ||
        now > 281474976710655 ||
        typeof cryptoSource?.getRandomValues !== "function") {
      fail("MOVILIDAD_CRYPTO_REQUIRED");
    }

    let time = BigInt(now);
    let prefix = "";

    for (let i = 0; i < 10; i++) {
      prefix = ALPHABET[Number(time % 32n)] + prefix;
      time /= 32n;
    }

    const bytes = new Uint8Array(16);

    cryptoSource.getRandomValues(bytes);

    return prefix +
      Array.from(bytes, byte => ALPHABET[byte & 31]).join("");
  }

  function snapshotPayload(payload) {
    if (!payload ||
        typeof payload !== "object" ||
        Array.isArray(payload) ||
        ![Object.prototype, null].includes(
          Object.getPrototypeOf(payload)
        )) {
      fail("MOVILIDAD_PAYLOAD_INVALID");
    }

    const result = {};

    for (const key of Reflect.ownKeys(payload)) {
      if (typeof key !== "string" || !FIELDS.includes(key)) {
        fail("MOVILIDAD_FIELD_NOT_ALLOWED");
      }

      const descriptor =
        Object.getOwnPropertyDescriptor(payload, key);

      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(
            descriptor, "value"
          )) {
        fail("MOVILIDAD_PAYLOAD_INVALID");
      }

      const value = descriptor.value;

      if (value === null && NULLABLE.has(key)) {
        result[key] = null;
        continue;
      }

      if (NUMERIC.has(key)) {
        if (!Number.isSafeInteger(value) || value < 0) {
          fail("MOVILIDAD_NUMBER_INVALID");
        }
      } else {
        if (typeof value !== "string" ||
            value.length < 1 ||
            value.length > 200) {
          fail("MOVILIDAD_TEXT_INVALID");
        }
      }

      result[key] = value;
    }

    for (const key of FIELDS) {
      if (!NULLABLE.has(key) &&
          !Object.prototype.hasOwnProperty.call(result, key)) {
        fail("MOVILIDAD_REQUIRED_FIELD");
      }
    }

    if (!["motocicleta", "automovil"].includes(result.tipo)) {
      fail("MOVILIDAD_VEHICLE_TYPE");
    }

    if (!["propio", "financiado", "arrendado", "tercero"]
      .includes(result.propiedad)) {
      fail("MOVILIDAD_OWNERSHIP_INVALID");
    }

    if (!["gasolina", "diesel", "electrico",
          "hibrido", "gas", "otro"]
      .includes(result.combustible)) {
      fail("MOVILIDAD_FUEL_INVALID");
    }

    result.placa = result.placa.trim().toUpperCase();

    if (!/^[A-Z0-9]{5,8}$/.test(result.placa)) {
      fail("MOVILIDAD_PLATE_INVALID");
    }

    if (result.kilometrajeActual <
        result.kilometrajeInicial) {
      fail("MOVILIDAD_ODOMETER_INVALID");
    }

    if (result.anio < 1900 ||
        result.anio > new Date().getUTCFullYear() + 1) {
      fail("MOVILIDAD_YEAR_INVALID");
    }

    if (result.cilindrajeCC != null &&
        (result.cilindrajeCC < 1 ||
         result.cilindrajeCC > 20000)) {
      fail("MOVILIDAD_ENGINE_INVALID");
    }

    result.marca = result.marca.trim();
    result.modelo = result.modelo.trim();

    if (!result.marca || result.marca.length > 80 ||
        !result.modelo || result.modelo.length > 100) {
      fail("MOVILIDAD_DESCRIPTION_INVALID");
    }

    if (result.fechaAdquisicion != null) {
      const value = result.fechaAdquisicion;
      const date = new Date(value);

      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          !Number.isFinite(date.getTime()) ||
          date.toISOString().slice(0, 10) !== value ||
          date.getTime() > Date.now()) {
        fail("MOVILIDAD_DATE_INVALID");
      }
    }

    return Object.freeze(result);
  }

  function createOperation({
    context,
    payload,
    now = Date.now(),
    cryptoSource = root.crypto
  }) {
    const scope = identity(context);
    const data = snapshotPayload(payload);
    const eventId = newEventId(now, cryptoSource);

    return Object.freeze({
      eventId,
      empresaId: scope.empresaId,
      sedeId: scope.sedeId,
      actorId: scope.actorId,
      tenantKey: tenantKey(scope),
      tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
      schemaVersion: 1,
      payload: data,
      syncStatus: "pending",
      createdAt: new Date(now).toISOString()
    });
  }

  function open() {
    return new Promise((resolve, reject) => {
      if (!root.indexedDB) {
        reject(Error("MOVILIDAD_INDEXEDDB_UNAVAILABLE"));
        return;
      }

      const request = root.indexedDB.open(
        DB_NAME,
        VERSION
      );

      let blocked = false;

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
        request.error || Error("MOVILIDAD_DB_OPEN_FAILED")
      );

      request.onblocked = () => {
        blocked = true;
        reject(Error("MOVILIDAD_DB_BLOCKED"));
      };

      request.onsuccess = () => {
        const db = request.result;

        if (blocked) {
          db.close();
          return;
        }

        db.onversionchange = () => db.close();

        resolve(db);
      };
    });
  }

  function transaction(db, mode, work) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);

      let result;

      const setResult = value => {
        result = value;
      };

      tx.oncomplete = () => resolve(result);

      tx.onerror = () => reject(
        tx.error || Error("MOVILIDAD_DB_ERROR")
      );

      tx.onabort = () => reject(
        tx.error || Error("MOVILIDAD_DB_ABORT")
      );

      try {
        work(store, setResult, tx);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  function validateRecord(record, scope) {
    if (!record ||
        !ULID.test(record.eventId) ||
        record.tipo !== "MOVILIDAD_VEHICULO_REGISTRADO" ||
        record.schemaVersion !== 1 ||
        record.tenantKey !== tenantKey(scope) ||
        record.empresaId !== scope.empresaId ||
        record.sedeId !== scope.sedeId ||
        record.actorId !== scope.actorId ||
        record.syncStatus !== "pending") {
      fail("MOVILIDAD_RECORD_INVALID");
    }

    snapshotPayload(record.payload);

    return true;
  }

  async function enqueue({
    context,
    payload,
    isSessionCurrent
  }) {
    requireSession(isSessionCurrent);

    const operation = createOperation({
      context,
      payload
    });

    const db = await open();

    try {
      requireSession(isSessionCurrent);

      await transaction(
        db,
        "readwrite",
        store => store.add(operation)
      );

      // Transaction completion is required before reporting
      // durable local capture.
      requireSession(isSessionCurrent);

      return Object.freeze({
        eventId: operation.eventId,
        syncStatus: "pending",
        serverConfirmed: false
      });

    } finally {
      db.close();
    }
  }

  async function listPending({
    context,
    limit = 100,
    isSessionCurrent
  }) {
    requireSession(isSessionCurrent);

    const scope = identity(context);

    if (!Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100) {
      fail("MOVILIDAD_LIMIT_INVALID");
    }

    const db = await open();

    try {
      requireSession(isSessionCurrent);

      const records = await transaction(
        db,
        "readonly",
        (store, setResult, tx) => {
          const result = [];

          const request = store
            .index("tenantStatus")
            .openCursor(
              root.IDBKeyRange.only([
                tenantKey(scope),
                "pending"
              ])
            );

          request.onsuccess = () => {
            try {
              requireSession(isSessionCurrent);

              const cursor = request.result;

              if (!cursor || result.length >= limit) {
                setResult(result);
                return;
              }

              validateRecord(cursor.value, scope);

              if (!Array.isArray(cursor.primaryKey) ||
                  cursor.primaryKey[0] !== tenantKey(scope) ||
                  cursor.primaryKey[1] !== cursor.value.eventId) {
                fail("MOVILIDAD_RECORD_KEY_INVALID");
              }

              result.push(cursor.value);
              cursor.continue();

            } catch (error) {
              tx.abort();
            }
          };
        }
      );

      requireSession(isSessionCurrent);

      return records;

    } finally {
      db.close();
    }
  }


  function canonicalRecord(value) {
    if (value === null ||
        typeof value === "string" ||
        typeof value === "boolean" ||
        Number.isSafeInteger(value)) {
      return JSON.stringify(value);
    }

    if (!value || typeof value !== "object" ||
        Array.isArray(value) ||
        ![Object.prototype, null].includes(
          Object.getPrototypeOf(value)
        )) {
      fail("MOVILIDAD_CONFIRMATION_PAYLOAD_INVALID");
    }

    return "{" + Object.keys(value).sort().map(key => {
      const descriptor =
        Object.getOwnPropertyDescriptor(value, key);

      if (!descriptor ||
          !Object.prototype.hasOwnProperty.call(
            descriptor, "value"
          ) ||
          ["__proto__", "constructor", "prototype"].includes(key) ||
          /[$.\x00-\x1f]/.test(key)) {
        fail("MOVILIDAD_CONFIRMATION_PAYLOAD_INVALID");
      }

      return JSON.stringify(key) + ":" +
        canonicalRecord(descriptor.value);
    }).join(",") + "}";
  }

  async function confirmationHash(value, cryptoSource) {
    if (!cryptoSource?.subtle) {
      fail("MOVILIDAD_CRYPTO_REQUIRED");
    }

    const bytes = new TextEncoder().encode(
      canonicalRecord(value)
    );

    if (bytes.length > 16384) {
      fail("MOVILIDAD_CONFIRMATION_PAYLOAD_INVALID");
    }

    const digest = await cryptoSource.subtle.digest(
      "SHA-256",
      bytes
    );

    return Array.from(new Uint8Array(digest))
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  async function validateConfirmation({
    context,
    operation,
    confirmation,
    cryptoSource = root.crypto
  }) {
    const scope = identity(context);

    validateRecord(operation, scope);

    const payload = snapshotPayload(operation.payload);
    const canonicalPayload = canonicalRecord(payload);

    if (canonicalPayload !==
        canonicalRecord(operation.payload)) {
      fail("MOVILIDAD_CONFIRMATION_PAYLOAD_INVALID");
    }

    if (confirmation?.status !== "SERVER_CONFIRMED" ||
        confirmation.serverConfirmed !== true ||
        confirmation.eventId !== operation.eventId ||
        typeof confirmation.vehicleId !== "string" ||
        !ID.test(confirmation.vehicleId)) {
      fail("MOVILIDAD_CONFIRMATION_INVALID");
    }

    const receipt = Object.freeze({
      eventId: confirmation.eventId,
      vehicleId: confirmation.vehicleId.toLowerCase(),
      operationKey: confirmation.operationKey,
      payloadHash: confirmation.payloadHash
    });

    const expectedKey = await confirmationHash({
      ...scope,
      tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
      eventId: operation.eventId
    }, cryptoSource);

    const expectedHash = await confirmationHash(
      payload,
      cryptoSource
    );

    if (receipt.operationKey !== expectedKey ||
        receipt.payloadHash !== expectedHash) {
      fail("MOVILIDAD_CONFIRMATION_HASH_MISMATCH");
    }

    return Object.freeze({
      scope,
      receipt,
      canonicalPayload
    });
  }

  async function markConfirmed({
    context,
    operation,
    confirmation,
    isSessionCurrent,
    cryptoSource = root.crypto
  }) {
    requireSession(isSessionCurrent);

    const verified = await validateConfirmation({
      context,
      operation,
      confirmation,
      cryptoSource
    });

    requireSession(isSessionCurrent);

    const { scope, receipt, canonicalPayload } = verified;

    const key = [
      tenantKey(scope),
      receipt.eventId
    ];

    const db = await open();

    try {
      requireSession(isSessionCurrent);

      const committed = await transaction(
        db,
        "readwrite",
        (store, setResult, tx) => {
          const request = store.get(key);

          request.onsuccess = () => {
            try {
              requireSession(isSessionCurrent);

              const record = request.result;

              if (!record) {
                fail("MOVILIDAD_RECORD_NOT_FOUND");
              }

              // Validate the original record regardless of
              // whether another tab already confirmed it.
              validateRecord({
                ...record,
                syncStatus: "pending"
              }, scope);

              if (record.eventId !== receipt.eventId ||
                  canonicalRecord(record.payload) !==
                    canonicalPayload) {
                fail("MOVILIDAD_RECORD_CHANGED");
              }

              const result = Object.freeze({
                committed: true,
                eventId: receipt.eventId,
                vehicleId: receipt.vehicleId
              });

              if (record.syncStatus === "confirmed") {
                const previous = record.confirmation;

                if (!previous ||
                    previous.eventId !== receipt.eventId ||
                    previous.vehicleId !== receipt.vehicleId ||
                    previous.operationKey !== receipt.operationKey ||
                    previous.payloadHash !== receipt.payloadHash) {
                  fail("MOVILIDAD_CONFIRMATION_CONFLICT");
                }

                setResult(result);
                return;
              }

              if (record.syncStatus !== "pending") {
                fail("MOVILIDAD_RECORD_STATE_INVALID");
              }

              requireSession(isSessionCurrent);

              const write = store.put({
                ...record,
                syncStatus: "confirmed",
                confirmation: {
                  ...receipt,
                  confirmedAt: new Date().toISOString()
                }
              });

              write.onsuccess = () => {
                try {
                  requireSession(isSessionCurrent);
                  setResult(result);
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

      requireSession(isSessionCurrent);

      return committed;

    } finally {
      db.close();
    }
  }

  const api = Object.freeze({
    identity,
    tenantKey,
    newEventId,
    snapshotPayload,
    createOperation,
    validateRecord,
    enqueue,
    listPending,
    validateConfirmation,
    markConfirmed
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GRUKMovilidadOutbox = api;
  }

})(typeof globalThis !== "undefined" ? globalThis : this);
