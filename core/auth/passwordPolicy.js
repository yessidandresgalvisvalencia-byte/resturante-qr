"use strict";

// GRUK V2000-P0-01AC
// bcrypt recibe como maximo 72 bytes UTF-8.

const MAX_BCRYPT_BYTES = 72;

function passwordCompatible(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    Buffer.byteLength(value, "utf8") <= MAX_BCRYPT_BYTES &&
    !value.includes("\u0000") &&
    Buffer.from(value, "utf8").toString("utf8") === value
  );
}

function validateNewPassword(value, minimum = 12) {
  if (
    !Number.isSafeInteger(minimum) ||
    minimum < 1 ||
    minimum > MAX_BCRYPT_BYTES
  ) {
    throw new TypeError("Minimo de contraseña invalido");
  }

  if (!passwordCompatible(value)) {
    return false;
  }

  return Array.from(value).length >= minimum;
}

function joiBcryptPassword(value, helpers) {
  if (!passwordCompatible(value)) {
    return helpers.error("any.invalid");
  }

  return value;
}

module.exports = Object.freeze({
  MAX_BCRYPT_BYTES,
  passwordCompatible,
  validateNewPassword,
  joiBcryptPassword
});
