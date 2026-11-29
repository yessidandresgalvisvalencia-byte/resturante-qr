const test = require("node:test");
const assert = require("node:assert/strict");
const registry = require("../../public/js/gruk-module-registry");
test("non gastronomic tenants never activate restaurant modules", () => {
  for (const tipoNegocio of ["retail", "servicios", "otro"]) {
    const context = {tipoNegocio, restaurantId:"unexpected", modulos:{restaurante:true,inventario:true,finanzas:true,inteligencia:true}};
    assert.equal(registry.enabled("restaurante",context),false);
    assert.equal(registry.enabled("recetas",context),false);
    assert.equal(registry.enabled("inventario",context),true);
    assert.equal(registry.enabled("finanzas",context),true);
  }
});
test("restaurant modules require a linked restaurant and enabled capability", () => {
  const context = {tipoNegocio:"restaurante",restaurantId:"linked",modulos:{restaurante:true}};
  assert.equal(registry.enabled("restaurante",context),true);
  assert.equal(registry.enabled("recetas",{...context,restaurantId:null}),false);
  assert.equal(registry.enabled("recetas",{...context,modulos:{}}),false);
});
test("unknown modules and missing contexts fail closed", () => {
  assert.equal(registry.enabled("constructor",{}),false);
  assert.equal(registry.enabled("finanzas",null),false);
});
