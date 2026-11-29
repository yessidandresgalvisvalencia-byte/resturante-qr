"use strict";
// UI capability registry. Authorization remains enforced by the API.
const modules = Object.freeze({
  "centro-control": { capability: "inteligencia" },
  auditoria: {}, "junta-directiva": {}, memoria: {}, reportes: {},
  inventario: { capability: "inventario" },
  "offline-status": {}, "offline-conflicts": {},
  finanzas: { capability: "finanzas" }, deudas: {}, laboral: {},
  configuracion: {}, mensajes: {}, costos: {},
  restaurante: { sector: "restaurante", capability: "restaurante" },
  recetas: { sector: "restaurante", capability: "restaurante" }
});
function enabled(name, context) {
  if (!Object.prototype.hasOwnProperty.call(modules, name) || !context) return false;
  const module = modules[name];
  if (module.sector && (context.tipoNegocio !== module.sector || !context.restaurantId)) return false;
  return !module.capability || context.modulos?.[module.capability] === true;
}
const registry = Object.freeze({ enabled, names: Object.freeze(Object.keys(modules)) });
if (typeof module !== "undefined" && module.exports) module.exports = registry;
else window.GRUKModuleRegistry = registry;
