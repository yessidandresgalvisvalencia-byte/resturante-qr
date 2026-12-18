"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Server } = require("socket.io");
const { io: cliente } = require("socket.io-client");

const { registrar, crearStore } = require("../../core/movilidad/ubicacion.socket");

const base = { usuarioId: "a".repeat(24), empresaId: "b".repeat(24), sedeId: "c".repeat(24), identityType: "USUARIO", rol: "DUEÑO" };

async function conSocket(auth, callback) {
  const servidor = http.createServer();
  const io = new Server(servidor);
  const almacen = crearStore();
  io.use((socket, next) => { socket.auth = Object.freeze({ ...auth }); next(); });
  registrar(io, { almacen });
  await new Promise(r => servidor.listen(0, r));
  const c = cliente(`http://127.0.0.1:${servidor.address().port}`, { transports: ["websocket"] });
  await new Promise(r => c.on("connect", r));
  try { await callback({ c, almacen }); } finally { c.close(); io.close(); servidor.close(); }
}

const enviar = (c, evento, datos) => new Promise(r => c.emit(evento, datos, r));
const scope = { empresaId: base.empresaId, sedeId: base.sedeId, usuarioId: base.usuarioId };

test("guarda la ubicación válida del conductor autorizado", async () => {
  await conSocket(base, async ({ c, almacen }) => {
    const r = await enviar(c, "movilidad:ubicacion", { lat: 6.24, lng: -75.58 });
    assert.equal(r.ok, true);
    assert.deepEqual(almacen.obtener(scope), { lat: 6.24, lng: -75.58 });
  });
});

test("rechaza coordenadas inválidas y limita la frecuencia", async () => {
  await conSocket(base, async ({ c, almacen }) => {
    assert.equal((await enviar(c, "movilidad:ubicacion", { lat: 200, lng: 0 })).ok, false);
    assert.equal(almacen.obtener(scope), null);
    // Dentro de 1 s de la anterior: se rechaza por frecuencia.
    assert.equal((await enviar(c, "movilidad:ubicacion", { lat: 1, lng: 1 })).ok, false);
  });
});

test("un rol sin autorización no registra ubicación", async () => {
  await conSocket({ ...base, rol: "MESERO" }, async ({ c, almacen }) => {
    const r = await Promise.race([
      enviar(c, "movilidad:ubicacion", { lat: 6, lng: -75 }),
      new Promise(r => setTimeout(() => r("sin-respuesta"), 300))
    ]);
    assert.equal(r, "sin-respuesta");
    assert.equal(almacen.obtener(scope), null);
  });
});

test("al detener o desconectar se borra la ubicación", async () => {
  await conSocket(base, async ({ c, almacen }) => {
    await enviar(c, "movilidad:ubicacion", { lat: 6.24, lng: -75.58 });
    c.emit("movilidad:ubicacion:detener");
    await new Promise(r => setTimeout(r, 100));
    assert.equal(almacen.obtener(scope), null);
  });
});
