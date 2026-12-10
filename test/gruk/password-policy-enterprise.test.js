"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Joi = require("joi");
const bcrypt = require("bcrypt");

const {
  MAX_BCRYPT_BYTES,
  passwordCompatible,
  validateNewPassword,
  joiBcryptPassword
} = require("../../core/auth/passwordPolicy");

test("politica declara limite bcrypt de 72 bytes", () => {
  assert.equal(MAX_BCRYPT_BYTES, 72);
});

test("admite exactamente 72 bytes ASCII", () => {
  assert.equal(passwordCompatible("A".repeat(72)), true);
});

test("rechaza 73 bytes ASCII", () => {
  assert.equal(passwordCompatible("A".repeat(73)), false);
});

test("admite 72 bytes Unicode", () => {
  assert.equal(passwordCompatible("á".repeat(36)), true);
});

test("rechaza 74 bytes Unicode", () => {
  assert.equal(passwordCompatible("á".repeat(37)), false);
});

test("rechaza objetos y conversiones implicitas", () => {
  for (const value of [
    null, undefined, 123, {}, [], true
  ]) {
    assert.equal(passwordCompatible(value), false);
  }
});

test("rechaza cadenas vacias", () => {
  assert.equal(passwordCompatible(""), false);
});

test("rechaza bytes nulos", () => {
  assert.equal(passwordCompatible("abc\u0000def"), false);
});

test("rechaza Unicode mal formado", () => {
  assert.equal(passwordCompatible("\ud800"), false);
});

test("no elimina espacios de contraseña", () => {
  assert.equal(passwordCompatible("  una clave  "), true);
});

test("registro conserva minimo de doce caracteres", () => {
  assert.equal(validateNewPassword("A".repeat(11)), false);
  assert.equal(validateNewPassword("A".repeat(12)), true);
});

test("registro historico admite minimo configurable", () => {
  assert.equal(validateNewPassword("A".repeat(7), 8), false);
  assert.equal(validateNewPassword("A".repeat(8), 8), true);
});

test("Joi rechaza contraseñas que bcrypt truncaria", () => {
  const schema = Joi.string()
    .min(12)
    .max(200)
    .custom(joiBcryptPassword)
    .required();

  assert.ok(schema.validate("A".repeat(73)).error);
  assert.ok(schema.validate("á".repeat(37)).error);
  assert.equal(schema.validate("á".repeat(36)).error, undefined);
});

test("bcrypt y politica conservan contraseña exacta", async () => {
  const password = "Prueba-".repeat(10);
  assert.equal(passwordCompatible(password), true);

  const hash = await bcrypt.hash(password, 4);

  assert.equal(await bcrypt.compare(password, hash), true);
  assert.equal(
    await bcrypt.compare("X" + password.slice(1), hash),
    false
  );

  assert.equal(passwordCompatible(password + "ABC"), false);
});
