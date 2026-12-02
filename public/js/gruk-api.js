(function () {
  "use strict";

  async function grukFetch(url, options = {}) {
    const token = localStorage.getItem("grukAuthToken");
    const headers = new Headers(options.headers || {});

    const destino = new URL(url, window.location.origin);
    const esMismoOrigen = destino.origin === window.location.origin;

    if (token && esMismoOrigen && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return fetch(url, {
      ...options,
      headers
    });
  }

  async function cargarContextoEmpresaGRUK() {
    const token = localStorage.getItem("grukAuthToken");
    if (!token) throw new Error("Sesión requerida");
    const response = await grukFetch("/api/onboarding/me", {cache:"no-store", redirect:"error"});
    if (!response.ok) throw new Error("Contexto no autorizado");
    const data = await response.json();
    if (!data.ok || !/^[a-f0-9]{24}$/i.test(data.empresaId) || !/^[a-f0-9]{24}$/i.test(data.sedeId) || token !== localStorage.getItem("grukAuthToken")) throw new Error("Contexto inválido");
    return Object.freeze({...data, modulos:Object.freeze({...data.modulos}), restaurantId:data.tipoNegocio === "restaurante" && data.modulos?.restaurante === true ? data.restaurantId || null : null});
  }
  window.cargarContextoEmpresaGRUK = cargarContextoEmpresaGRUK;
  window.grukFetch = grukFetch;
})();
