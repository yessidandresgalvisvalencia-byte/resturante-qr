"use strict";
// UI capability registry. Authorization remains enforced by the API.
const modules = Object.freeze({
  "centro-control": {},
  auditoria: {}, "junta-directiva": {}, memoria: {}, reportes: {},
  inventario: { capability: "inventario" },
  "offline-status": {}, "offline-conflicts": {},
  finanzas: { capability: "finanzas" }, deudas: {}, laboral: {},
  configuracion: {}, mensajes: {}, costos: {},
  movilidad: {
    sector: "servicios",
    activity: "mensajeria_movilidad",
    requiresEnterpriseScope: true
  },
  restaurante: { sector: "restaurante", capability: "restaurante" },
  recetas: { sector: "restaurante", capability: "restaurante" }
});
function enabled(name, context) {
  if (!Object.prototype.hasOwnProperty.call(modules, name) || !context) return false;
  const module = modules[name];
  if (
    module.sector &&
    context.tipoNegocio !== module.sector
  ) return false;

  if (
    module.sector === "restaurante" &&
    !context.restaurantId
  ) return false;

  if (
    module.activity &&
    context.actividadEconomica !== module.activity
  ) return false;

  if (module.requiresEnterpriseScope) {
    const validId = value =>
      typeof value === "string" &&
      /^[a-f0-9]{24}$/i.test(value);

    if (
      !validId(context.empresaId) ||
      !validId(context.sedeId)
    ) return false;
  }
  return !module.capability || context.modulos?.[module.capability] === true;
}
const registry = Object.freeze({ enabled, names: Object.freeze(Object.keys(modules)) });
if (typeof module !== "undefined" && module.exports) module.exports = registry;
else window.GRUKModuleRegistry = registry;
