"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const Admin = require("../../models/admin");
const Personal = require("../../models/personal");
const Restaurante = require("../../models/restaurante");
const Usuario = require("../../models/usuario");
const { revocarIdentidad } = require("../../core/auth/sessionRevocation.service");
const { validarVersionSesion } = require("../../core/auth/sessionVersion.service");

const uri = process.env.TEST_MONGO_URI;
const enabled = process.env.NODE_ENV === "test" &&
  uri === "mongodb://127.0.0.1:27017/?replicaSet=rs0";

test("real MongoDB: revocation persists for all four identity models", {
  skip: !enabled, timeout: 90000
}, async () => {
  const nonce = randomUUID().replace(/-/g, "");
  const dbName = "gruk_audit_session_ci_" + nonce;
  const options = { dbName, serverSelectionTimeoutMS: 5000 };
  const cases = [
    ["ADMIN", Admin, { restaurantId: nonce, usuario: nonce, password: "fixture-only" }],
    ["PERSONAL", Personal, { restaurantId: nonce, nombre: "Fixture", cargo: "Fixture", usuario: nonce, password: "fixture-only" }],
    ["RESTAURANTE", Restaurante, { restaurantId: nonce, nombreRestaurante: "Fixture", correo: nonce + "@example.invalid", usuarioAdmin: nonce, passwordAdmin: "fixture-only" }],
    ["USUARIO", Usuario, { nombre: "Fixture", usuario: nonce, password: "fixture-only" }]
  ];
  try {
    await mongoose.connect(uri, options);
    assert.equal(mongoose.connection.name, dbName);
    for (const [identityType, Model, fields] of cases) {
      await Model.init();
      const id = new mongoose.Types.ObjectId();
      const other = await Model.create({ ...fields, restaurantId: nonce + "-other", usuario: nonce + "-other", usuarioAdmin: nonce + "-other" });
      await Model.create({ ...fields, _id: id });
      const payload = { identityType, sub: String(id), tokenVersion: 0 };
      assert.equal(await validarVersionSesion(payload), true);
      assert.equal(await revocarIdentidad({ identityType, usuarioId: id }), true);
      assert.equal(await validarVersionSesion(payload), false);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 1 }), true);
      const results = await Promise.all(Array.from({length: 4}, () =>
        revocarIdentidad({ identityType, usuarioId: id })));
      assert.ok(results.every(Boolean));
      assert.equal((await Model.findById(id).lean()).tokenVersion, 5);
      assert.equal((await Model.findById(other._id).lean()).tokenVersion, 0);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 1 }), false);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 5 }), true);
      const absent = new mongoose.Types.ObjectId();
      assert.equal(await revocarIdentidad({ identityType, usuarioId: absent }), false);
      assert.equal(await validarVersionSesion({ ...payload, sub: String(absent) }), false);
      assert.equal(await validarVersionSesion({ ...payload, identityType: "UNKNOWN" }), false);
      await mongoose.disconnect();
      await mongoose.connect(uri, options);
      assert.equal(await validarVersionSesion(payload), false);
      assert.equal(await validarVersionSesion({ ...payload, tokenVersion: 5 }), true);
    }
  } finally {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName)
        await mongoose.connection.dropDatabase();
    } finally { await mongoose.disconnect(); }
  }
});
