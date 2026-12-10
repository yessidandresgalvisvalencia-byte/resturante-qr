"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const models = [
  require("../../core/costos/models/CentroCosto"),
  require("../../core/costos/models/DistribucionCosto"),
  require("../../core/costos/models/OperacionCosto")
];

const expected = {
  moneda: "COP",
  naturaleza: "DISTRIBUCION_ANALITICA"
};

for (const Model of models) {

  const prefix = Model.modelName;

  test(prefix + ": mantiene modo estricto", () => {

    assert.equal(
      Model.schema.options.strict,
      "throw"
    );
  });

  test(prefix + ": hidrata documento existente", () => {

    const raw = {
      _id: new mongoose.Types.ObjectId()
    };

    Model.schema.eachPath((name, path) => {

      if (
        path.options.immutable === true &&
        typeof path.options.default === "function"
      ) {

        const fresh = new Model();

        const value = fresh.get(name);

        if (value !== undefined) {
          raw[name] = value;
        }
      }
    });

    const doc = Model.hydrate(raw);

    assert.equal(doc.isNew, false);

    for (const [name, value] of Object.entries(raw)) {

      if (name === "_id") continue;

      assert.equal(doc.get(name), value);

      assert.equal(
        doc.$errors?.[name],
        undefined,

        "Error de hidratacion: " + name
      );
    }
  });

  test(prefix + ": conserva inmutabilidad", () => {

    const raw = {
      _id: new mongoose.Types.ObjectId()
    };

    const immutable = [];

    Model.schema.eachPath((name, path) => {

      if (
        path.options.immutable !== true ||
        typeof path.options.default !== "function"
      ) {
        return;
      }

      const fresh = new Model();
      const value = fresh.get(name);

      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {

        raw[name] = value;
        immutable.push(name);
      }
    });

    const doc = Model.hydrate(raw);

    for (const name of immutable) {

      const old = doc.get(name);

      const different =
        typeof old === "number"
          ? old + 1
          : typeof old === "boolean"
            ? !old
            : old + "_ALTERADO";

      try {
        doc.set(name, different);
      } catch {}

      assert.equal(
        doc.get(name),
        old,

        "Campo inmutable modificado: " + name
      );
    }
  });

  test(prefix + ": conserva valores iniciales", () => {

    const doc = new Model();

    for (const [name, value] of Object.entries(expected)) {

      if (Model.schema.path(name)) {

        assert.equal(doc.get(name), value);
      }
    }

    const version =
      Model.schema.path("esquemaVersion");

    if (version) {

      assert.ok(
        Number.isSafeInteger(
          doc.esquemaVersion
        )
      );

      assert.ok(
        doc.esquemaVersion >= 1
      );
    }
  });
}

test("hidratacion no establece conexion MongoDB", () => {

  assert.equal(
    mongoose.connection.readyState,
    0
  );
});
