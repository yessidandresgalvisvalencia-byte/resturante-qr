"use strict";

// GRUK Movilidad · Ubicación en tiempo real del conductor.
// El navegador emite "movilidad:ubicacion" con { lat, lng }. Se guarda solo en
// memoria, por empresa + sede + usuario, con vigencia corta. No se persiste.
// Nota: la memoria es por instancia. Si Render corre dos instancias a la vez,
// /cotizar también acepta "origen" en el cuerpo como respaldo.

const { validarPunto } = require("./geo.service");

const VIGENCIA_MS = 2 * 60 * 1000;
const MAX_ENTRADAS = 5000;
const INTERVALO_MIN_MS = 1000;
const ROLES = new Set(["DUEÑO", "ADMIN_SEDE"]);

const claveDe = scope => `${scope.empresaId}:${scope.sedeId}:${scope.usuarioId}`;

function crearStore({ ahora = () => Date.now() } = {}) {
  const datos = new Map();

  function purgar() {
    const limite = ahora() - VIGENCIA_MS;
    for (const [clave, valor] of datos) {
      if (valor.ts < limite) datos.delete(clave);
    }
  }

  return {
    guardar(scope, punto) {
      if (datos.size >= MAX_ENTRADAS) purgar();
      if (datos.size >= MAX_ENTRADAS && !datos.has(claveDe(scope))) return false;
      datos.set(claveDe(scope), { lat: punto.lat, lng: punto.lng, ts: ahora() });
      return true;
    },
    obtener(scope) {
      const valor = datos.get(claveDe(scope));
      if (!valor) return null;
      if (ahora() - valor.ts > VIGENCIA_MS) {
        datos.delete(claveDe(scope));
        return null;
      }
      return { lat: valor.lat, lng: valor.lng };
    },
    borrar(scope) {
      datos.delete(claveDe(scope));
    },
    get tamano() {
      return datos.size;
    }
  };
}

const store = crearStore();

function registrar(io, { almacen = store } = {}) {
  io.on("connection", socket => {
    const auth = socket.auth;

    if (
      !auth ||
      auth.identityType !== "USUARIO" ||
      !ROLES.has(auth.rol) ||
      !auth.empresaId ||
      !auth.sedeId ||
      !auth.usuarioId
    ) {
      return;
    }

    const scope = {
      empresaId: auth.empresaId,
      sedeId: auth.sedeId,
      usuarioId: auth.usuarioId
    };

    let ultimo = 0;

    socket.on("movilidad:ubicacion", (payload, ack) => {
      const responder = typeof ack === "function" ? ack : () => {};
      const ahora = Date.now();

      if (ahora - ultimo < INTERVALO_MIN_MS) {
        return responder({ ok: false, error: "Demasiadas actualizaciones" });
      }
      ultimo = ahora;

      try {
        const punto = validarPunto(payload, "ubicación");
        if (!almacen.guardar(scope, punto)) {
          return responder({ ok: false, error: "Servicio ocupado" });
        }
        return responder({ ok: true });
      } catch {
        return responder({ ok: false, error: "Ubicación inválida" });
      }
    });

    socket.on("movilidad:ubicacion:detener", () => almacen.borrar(scope));
    socket.on("disconnect", () => almacen.borrar(scope));
  });
}

module.exports = { crearStore, store, registrar };
