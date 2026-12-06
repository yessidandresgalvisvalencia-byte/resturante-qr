"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { cents, safeCents } = require("../../core/finanzas/dineroExacto");
test("legacy monetary conversion preserves ordinary COP cents", () => {
  for (const value of [0n, 1n, -1n, 5000000n, 10000001n]) {
    assert.equal(cents(safeCents(value)), value);
  }
});
test("legacy monetary conversion rejects a cent lost in Number representation", () => {
  const value = 9007199254740991n;
  assert.throws(() => safeCents(value), /DINERO_PRECISION/);
  assert.throws(() => safeCents(-value), /DINERO_PRECISION/);
});
