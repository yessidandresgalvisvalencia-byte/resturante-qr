"use strict";

// GRUK Movilidad · Distancias.
// Sin configuración usa línea recta x 1.3 (las calles reales son más largas).
// Si defines GRUK_OSRM_URL (ej: https://osrm.tu-dominio.com) usa la ruta real.

const FACTOR_RODEO_PPM = 1300; // 1.300 = x1.3 (entero, sin flotantes en el factor)
const TIMEOUT_MS = 4000;

function fallar(codigo) {
  const error = new Error(codigo);
  error.code = codigo;
  throw error;
}

function validarPunto(punto, nombre = "punto") {
  const lat = typeof punto?.lat === "number" ? punto.lat : Number.NaN;
  const lng = typeof punto?.lng === "number" ? punto.lng : Number.NaN;

  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180
  ) {
    fallar(`COORDENADAS_INVALIDAS:${nombre}`);
  }

  return Object.freeze({
    lat,
    lng,
    nombre: typeof punto.nombre === "string"
      ? punto.nombre.trim().slice(0, 120)
      : undefined
  });
}

function haversineMetros(a, b) {
  const R = 6371000;
  const rad = grados => (grados * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function aproximadoMetros(a, b) {
  return Math.ceil((haversineMetros(a, b) * FACTOR_RODEO_PPM) / 1000);
}

async function distanciaMetros(a, b, {
  osrmUrl = process.env.GRUK_OSRM_URL,
  fetchImpl = globalThis.fetch
} = {}) {
  if (osrmUrl && typeof fetchImpl === "function") {
    let base;
    try {
      base = new URL(osrmUrl);
      if (!["http:", "https:"].includes(base.protocol)) base = null;
    } catch {
      base = null;
    }

    if (base) {
      const control = new AbortController();
      const temporizador = setTimeout(() => control.abort(), TIMEOUT_MS);
      try {
        const ruta = `${base.origin}/route/v1/driving/` +
          `${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`;
        const respuesta = await fetchImpl(ruta, { signal: control.signal });
        const datos = await respuesta.json();
        const metros = datos?.routes?.[0]?.distance;
        if (Number.isFinite(metros) && metros >= 0) return Math.ceil(metros);
      } catch {
        // Cae al cálculo aproximado: la cotización nunca se bloquea por el mapa.
      } finally {
        clearTimeout(temporizador);
      }
    }
  }

  return aproximadoMetros(a, b);
}

module.exports = {
  validarPunto,
  haversineMetros,
  aproximadoMetros,
  distanciaMetros
};
