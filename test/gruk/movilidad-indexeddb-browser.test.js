"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");

let chromium;

try {
  ({ chromium } = require("playwright"));
} catch {
  chromium = null;
}

const source = path.resolve(
  __dirname,
  "../../public/js/gruk-movilidad-outbox.js"
);

const A = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

const B = {
  ...A,
  empresaId: "d".repeat(24)
};

const C = {
  ...A,
  sedeId: "e".repeat(24)
};

const D = {
  ...A,
  actorId: "f".repeat(24)
};

const payload = {
  tipo: "motocicleta",
  marca: "Marca de prueba",
  modelo: "Modelo de prueba",
  placa: "ABC12D",
  anio: 2025,
  combustible: "gasolina",
  cilindrajeCC: 150,
  propiedad: "propio",
  kilometrajeInicial: 1000,
  kilometrajeActual: 1200,
  valorComercialMinor: 700000000,
  valorAdquisicionMinor: null,
  fechaAdquisicion: "2025-01-01"
};

test(
  "Movilidad: persistencia real IndexedDB Chromium",
  {
    timeout: 120000,
    skip: !chromium && !process.env.CI
      ? "Playwright no disponible localmente"
      : false
  },
  async t => {

    assert.ok(
      chromium,
      "Playwright obligatorio en CI"
    );

    const profile = await fs.mkdtemp(
      path.join(os.tmpdir(), "gruk-movilidad-browser-")
    );

    const script = await fs.readFile(source);

    const server = http.createServer((req, res) => {
      if (req.url === "/outbox.js") {
        res.writeHead(200, {
          "Content-Type": "application/javascript"
        });
        res.end(script);
        return;
      }

      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8"
      });

      res.end(
        '<!doctype html><html><head>' +
        '<script src="/outbox.js"></script>' +
        '</head><body>GRUK Test</body></html>'
      );
    });

    let browserContext;
    let page;
    let saved;

    try {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });

      const origin =
        `http://127.0.0.1:${server.address().port}`;

      async function openBrowser() {
        browserContext =
          await chromium.launchPersistentContext(
            profile,
            { headless: true }
          );

        page = browserContext.pages()[0] ||
          await browserContext.newPage();

        await page.goto(origin);

        await page.waitForFunction(
          () => !!window.GRUKMovilidadOutbox
        );
      }

      async function list(context, limit = 100) {
        return page.evaluate(
          ({ context, limit }) =>
            window.GRUKMovilidadOutbox.listPending({
              context,
              limit,
              isSessionCurrent: () => true
            }),
          { context, limit }
        );
      }

      async function enqueue(context, data = payload) {
        return page.evaluate(
          ({ context, data }) =>
            window.GRUKMovilidadOutbox.enqueue({
              context,
              payload: data,
              isSessionCurrent: () => true
            }),
          { context, data }
        );
      }

      await openBrowser();

      await t.test(
        "01. Almacen inicial vacio",
        async () => {
          assert.deepEqual(await list(A), []);
        }
      );

      await t.test(
        "02. Escritura real en IndexedDB",
        async () => {
          saved = await enqueue(A);

          assert.equal(saved.syncStatus, "pending");
          assert.equal(saved.serverConfirmed, false);

          const rows = await list(A);

          assert.equal(rows.length, 1);
          assert.equal(rows[0].eventId, saved.eventId);
          assert.equal(rows[0].payload.placa, "ABC12D");
        }
      );

      await t.test(
        "03. Persiste despues de recargar",
        async () => {
          await page.reload();

          const rows = await list(A);

          assert.equal(rows.length, 1);
          assert.equal(rows[0].eventId, saved.eventId);
        }
      );

      await t.test(
        "04. Persiste despues de cerrar Chromium",
        async () => {
          await browserContext.close();

          browserContext = null;

          await openBrowser();

          const rows = await list(A);

          assert.equal(rows.length, 1);
          assert.equal(rows[0].eventId, saved.eventId);
        }
      );

      await t.test(
        "05. Captura real sin conexion",
        async () => {
          await browserContext.setOffline(true);

          try {
            const result = await enqueue(A, {
              ...payload,
              placa: "OFF12A"
            });

            assert.equal(result.serverConfirmed, false);
            assert.equal((await list(A)).length, 2);
          } finally {
            await browserContext.setOffline(false);
          }
        }
      );

      await t.test(
        "06. Aislamiento real entre empresas",
        async () => {
          assert.deepEqual(await list(B), []);

          await enqueue(B);

          assert.equal((await list(B)).length, 1);
          assert.equal((await list(A)).length, 2);
        }
      );

      await t.test(
        "07. Aislamiento real entre sedes",
        async () => {
          assert.deepEqual(await list(C), []);

          await enqueue(C);

          assert.equal((await list(C)).length, 1);
          assert.equal((await list(A)).length, 2);
        }
      );

      await t.test(
        "08. Aislamiento real entre usuarios",
        async () => {
          assert.deepEqual(await list(D), []);

          await enqueue(D);

          assert.equal((await list(D)).length, 1);
          assert.equal((await list(A)).length, 2);
        }
      );

      await t.test(
        "09. Sesion invalida impide escritura",
        async () => {
          await assert.rejects(
            page.evaluate(
              ({ context, payload }) =>
                window.GRUKMovilidadOutbox.enqueue({
                  context,
                  payload,
                  isSessionCurrent: () => false
                }),
              { context: A, payload }
            ),
            /SESSION_CHANGED/
          );

          assert.equal((await list(A)).length, 2);
        }
      );

      await t.test(
        "10. Sesion invalida impide lectura",
        async () => {
          await assert.rejects(
            page.evaluate(
              context =>
                window.GRUKMovilidadOutbox.listPending({
                  context,
                  isSessionCurrent: () => false
                }),
              A
            ),
            /SESSION_CHANGED/
          );
        }
      );

      await t.test(
        "11. Limite de lectura respetado",
        async () => {
          assert.equal((await list(A, 1)).length, 1);

          await assert.rejects(
            list(A, 101),
            /LIMIT_INVALID/
          );
        }
      );

      await t.test(
        "12. Capturas concurrentes conservan identidad",
        async () => {
          const results = await page.evaluate(
            ({ context, payload }) =>
              Promise.all(
                Array.from({ length: 10 }, (_, i) =>
                  window.GRUKMovilidadOutbox.enqueue({
                    context,
                    payload: {
                      ...payload,
                      placa: `TEST${i}`
                    },
                    isSessionCurrent: () => true
                  })
                )
              ),
            { context: A, payload }
          );

          assert.equal(
            new Set(results.map(x => x.eventId)).size,
            10
          );

          assert.equal((await list(A)).length, 12);
        }
      );

      await t.test(
        "13. No almacena credenciales",
        async () => {
          await assert.rejects(
            enqueue(A, {
              ...payload,
              token: "credencial-de-prueba"
            }),
            /FIELD_NOT_ALLOWED/
          );

          assert.equal((await list(A)).length, 12);
        }
      );

      await t.test(
        "14. No modifica almacenamiento de pedidos",
        async () => {
          const databases = await page.evaluate(
            () => indexedDB.databases()
          );

          assert.ok(
            databases.some(
              db => db.name === "gruk-movilidad-offline-v1"
            )
          );

          assert.equal(
            databases.some(
              db => db.name === "gruk-offline-v1"
            ),
            false
          );
        }
      );

      await t.test(
        "15. Integridad final de operaciones pendientes",
        async () => {
          await page.reload();

          const rows = await list(A);

          assert.equal(rows.length, 12);
          assert.equal((await list(B)).length, 1);
          assert.equal((await list(C)).length, 1);
          assert.equal((await list(D)).length, 1);

          for (const row of rows) {
            assert.equal(row.syncStatus, "pending");
            assert.equal(row.empresaId, A.empresaId);
            assert.equal(row.sedeId, A.sedeId);
            assert.equal(row.actorId, A.actorId);
          }

          assert.ok(
            rows.some(row => row.eventId === saved.eventId)
          );
        }
      );


      async function receipt(operation) {
        const { buildOperationIdentity } = require(
          "../../core/offline/offlineMovilidadIdentity.contract"
        );

        const hashes = buildOperationIdentity({
          context: A,
          eventId: operation.eventId,
          payload: operation.payload
        });

        return {
          status: "SERVER_CONFIRMED",
          serverConfirmed: true,
          eventId: operation.eventId,
          vehicleId: "9".repeat(24),
          operationKey: hashes.operationKey,
          payloadHash: hashes.payloadHash
        };
      }

      async function confirm(
        target,
        operation,
        confirmation,
        context = A,
        active = true
      ) {
        return target.evaluate(
          args => window.GRUKMovilidadOutbox.markConfirmed({
            context: args.context,
            operation: args.operation,
            confirmation: args.confirmation,
            isSessionCurrent: () => args.active
          }),
          { context, operation, confirmation, active }
        );
      }

      async function readStored(operation) {
        return page.evaluate(
          operation => new Promise((resolve, reject) => {
            const request = indexedDB.open(
              "gruk-movilidad-offline-v1", 1
            );

            request.onerror = () => reject(request.error);

            request.onsuccess = () => {
              const db = request.result;

              const tx = db.transaction(
                "vehicleOperations", "readonly"
              );

              const read = tx.objectStore(
                "vehicleOperations"
              ).get([
                operation.tenantKey,
                operation.eventId
              ]);

              let result;

              read.onsuccess = () => {
                result = read.result;
              };

              tx.oncomplete = () => {
                db.close();
                resolve(result);
              };

              tx.onabort = tx.onerror = () => {
                db.close();
                reject(tx.error);
              };
            };
          }),
          operation
        );
      }

      let operation;
      let confirmation;

      await t.test(
        "16. Confirmacion criptografica y escritura real",
        async () => {
          operation = (await list(A))[0];
          confirmation = await receipt(operation);

          const result = await confirm(
            page, operation, confirmation
          );

          assert.equal(result.committed, true);
          assert.equal(result.eventId, operation.eventId);
          assert.equal(
            result.vehicleId,
            confirmation.vehicleId
          );

          const stored = await readStored(operation);

          assert.equal(stored.syncStatus, "confirmed");
          assert.equal(
            stored.confirmation.operationKey,
            confirmation.operationKey
          );
          assert.equal(
            stored.confirmation.payloadHash,
            confirmation.payloadHash
          );
          assert.deepEqual(
            stored.payload,
            operation.payload
          );
          assert.equal((await list(A)).length, 11);
        }
      );

      await t.test(
        "17. Confirmacion repetida es idempotente",
        async () => {
          const before = await readStored(operation);

          const result = await confirm(
            page, operation, confirmation
          );

          assert.equal(result.committed, true);

          assert.deepEqual(
            await readStored(operation),
            before
          );

          assert.equal((await list(A)).length, 11);
        }
      );

      await t.test(
        "18. Comprobante contradictorio no sobrescribe",
        async () => {
          const before = await readStored(operation);

          await assert.rejects(
            confirm(page, operation, {
              ...confirmation,
              vehicleId: "8".repeat(24)
            })
          );

          assert.deepEqual(
            await readStored(operation),
            before
          );
        }
      );

      await t.test(
        "19. Huella alterada conserva operacion pendiente",
        async () => {
          const pending = (await list(A))[0];
          const ack = await receipt(pending);

          await assert.rejects(
            confirm(page, pending, {
              ...ack,
              payloadHash: "0".repeat(64)
            }),
            /HASH_MISMATCH/
          );

          assert.equal(
            (await readStored(pending)).syncStatus,
            "pending"
          );
        }
      );

      for (const [name, scope] of [
        ["empresa", B],
        ["sede", C],
        ["usuario", D]
      ]) {
        await t.test(
          `20. Bloquea confirmacion de otra ${name}`,
          async () => {
            const pending = (await list(A))[0];

            await assert.rejects(
              confirm(
                page,
                pending,
                await receipt(pending),
                scope
              ),
              /RECORD_INVALID/
            );

            assert.equal(
              (await readStored(pending)).syncStatus,
              "pending"
            );
          }
        );
      }

      await t.test(
        "21. Sesion vencida no confirma",
        async () => {
          const pending = (await list(A))[0];

          await assert.rejects(
            confirm(
              page,
              pending,
              await receipt(pending),
              A,
              false
            ),
            /SESSION_CHANGED/
          );

          assert.equal(
            (await readStored(pending)).syncStatus,
            "pending"
          );
        }
      );

      await t.test(
        "22. Evento inexistente no crea registro",
        async () => {
          const pending = (await list(A))[0];

          const missing = {
            ...pending,
            eventId: "01ARZ3NDEKTSV4RRFFQ69G5FAV"
          };

          await assert.rejects(
            confirm(
              page,
              missing,
              await receipt(missing)
            )
          );

          assert.equal(
            await readStored(missing),
            undefined
          );

          assert.equal((await list(A)).length, 11);
        }
      );

      await t.test(
        "23. Confirmaciones concurrentes entre pestanas",
        async () => {
          const pending = (await list(A))[0];
          const ack = await receipt(pending);

          const second =
            await browserContext.newPage();

          try {
            await second.goto(origin);

            await second.waitForFunction(
              () => !!window.GRUKMovilidadOutbox
            );

            const results = await Promise.all([
              confirm(page, pending, ack),
              confirm(second, pending, ack)
            ]);

            assert.equal(results.length, 2);

            for (const result of results) {
              assert.equal(result.committed, true);
              assert.equal(
                result.eventId,
                pending.eventId
              );
            }

            const stored = await readStored(pending);

            assert.equal(stored.syncStatus, "confirmed");
            assert.equal(
              stored.confirmation.operationKey,
              ack.operationKey
            );

            assert.equal((await list(A)).length, 10);

          } finally {
            await second.close();
          }
        }
      );

      await t.test(
        "24. Confirmacion persiste despues de recargar",
        async () => {
          await page.reload();

          const stored = await readStored(operation);

          assert.equal(stored.syncStatus, "confirmed");
          assert.equal(
            stored.confirmation.vehicleId,
            confirmation.vehicleId
          );

          assert.equal((await list(A)).length, 10);
        }
      );

      await t.test(
        "25. Confirmacion persiste al reiniciar Chromium",
        async () => {
          await browserContext.close();
          browserContext = null;

          await openBrowser();

          const stored = await readStored(operation);

          assert.equal(stored.syncStatus, "confirmed");
          assert.equal(
            stored.confirmation.payloadHash,
            confirmation.payloadHash
          );

          assert.equal((await list(A)).length, 10);
          assert.equal((await list(B)).length, 1);
          assert.equal((await list(C)).length, 1);
          assert.equal((await list(D)).length, 1);
        }
      );

      await t.test(
        "26. Conserva confirmados sin eliminar registros",
        async () => {
          const counts = await page.evaluate(
            () => new Promise((resolve, reject) => {
              const request = indexedDB.open(
                "gruk-movilidad-offline-v1", 1
              );

              request.onerror = () => reject(request.error);

              request.onsuccess = () => {
                const db = request.result;

                const tx = db.transaction(
                  "vehicleOperations", "readonly"
                );

                const read = tx.objectStore(
                  "vehicleOperations"
                ).getAll();

                let result;

                read.onsuccess = () => {
                  const rows = read.result;

                  result = {
                    total: rows.length,
                    pending: rows.filter(
                      x => x.syncStatus === "pending"
                    ).length,
                    confirmed: rows.filter(
                      x => x.syncStatus === "confirmed"
                    ).length
                  };
                };

                tx.oncomplete = () => {
                  db.close();
                  resolve(result);
                };

                tx.onabort = tx.onerror = () => {
                  db.close();
                  reject(tx.error);
                };
              };
            })
          );

          assert.deepEqual(counts, {
            total: 15,
            pending: 13,
            confirmed: 2
          });
        }
      );

    } finally {
      try {
        if (browserContext) {
          await browserContext.close();
        }
      } finally {
        await new Promise(resolve => server.close(resolve));

        await fs.rm(profile, {
          recursive: true,
          force: true
        });
      }
    }
  }
);
