"use strict";

const {test}=require("node:test");
const assert=require("node:assert/strict");

const registry=require(
  "../../public/js/gruk-module-registry.js"
);

const sectors=[
  "restaurante",
  "retail",
  "servicios",
  "otro",
  "industria",
  "distribucion"
];

for(const sector of sectors){
  for(const inteligencia of [true,false,undefined]){

    test(
      `Centro de Control universal: ${sector}/${inteligencia}`,
      ()=>{

        const context={
          empresaId:"empresa-test",
          sedeId:"sede-test",
          tipoNegocio:sector,
          restaurantId:
            sector==="restaurante"?"rest-test":null,
          modulos:{
            inteligencia,
            restaurante:sector==="restaurante",
            inventario:true,
            finanzas:true
          }
        };

        for(const name of [
          "centro-control",
          "junta-directiva",
          "auditoria"
        ]){
          assert.equal(
            registry.enabled(name,context),
            true
          );
        }

        assert.equal(
          registry.enabled("restaurante",context),
          sector==="restaurante"
        );

        assert.equal(
          registry.enabled("recetas",context),
          sector==="restaurante"
        );
      }
    );
  }
}

test("Sin contexto empresarial no hay acceso",()=>{
  assert.equal(
    registry.enabled("centro-control",null),
    false
  );
});

test("Modulos desconocidos permanecen bloqueados",()=>{
  assert.equal(
    registry.enabled("modulo-inexistente",{}),
    false
  );
});
