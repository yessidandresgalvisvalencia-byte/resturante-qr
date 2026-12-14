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


test("Movilidad exige actividad empresarial autorizada", () => {
  const context = {
    empresaId: "a".repeat(24),
    sedeId: "b".repeat(24),
    tipoNegocio: "servicios",
    actividadEconomica: "mensajeria_movilidad",
    restaurantId: null
  };

  assert.equal(
    registry.enabled("movilidad", context),
    true
  );

  assert.equal(
    registry.enabled("restaurante", context),
    false
  );

  assert.equal(
    registry.enabled("recetas", context),
    false
  );
});

test("Movilidad rechaza servicios generales", () => {
  assert.equal(
    registry.enabled("movilidad", {
      empresaId: "a".repeat(24),
      sedeId: "b".repeat(24),
      tipoNegocio: "servicios",
      actividadEconomica: null
    }),
    false
  );
});

test("Movilidad rechaza sectores incompatibles", () => {
  for (const tipoNegocio of [
    "restaurante", "retail", "otro"
  ]) {
    assert.equal(
      registry.enabled("movilidad", {
        empresaId: "a".repeat(24),
        sedeId: "b".repeat(24),
        tipoNegocio,
        actividadEconomica: "mensajeria_movilidad"
      }),
      false
    );
  }
});

test("Movilidad exige empresa y sede validas", () => {
  const context = {
    empresaId: "a".repeat(24),
    sedeId: "b".repeat(24),
    tipoNegocio: "servicios",
    actividadEconomica: "mensajeria_movilidad"
  };

  for (const field of ["empresaId", "sedeId"]) {
    for (const value of [null, "", "invalido"]) {
      assert.equal(
        registry.enabled("movilidad", {
          ...context,
          [field]: value
        }),
        false
      );
    }
  }
});

test("Movilidad conserva departamentos empresariales", () => {
  const context = {
    empresaId: "a".repeat(24),
    sedeId: "b".repeat(24),
    tipoNegocio: "servicios",
    actividadEconomica: "mensajeria_movilidad",
    modulos: {
      finanzas: true,
      inventario: true
    }
  };

  for (const name of [
    "centro-control",
    "finanzas",
    "costos",
    "auditoria",
    "junta-directiva",
    "deudas",
    "reportes"
  ]) {
    assert.equal(
      registry.enabled(name, context),
      true
    );
  }
});
