const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  parsePublish, parsePublishJSON
} = require(process.argv[2]);

const valid = {
  fileId: "archivo-1",
  digest: "a".repeat(64),
  expectedVersion: 0,
  operationId: "12345678-1234-4234-8234-123456789abc"
};

test("valid request", () => {
  const result = parsePublishJSON(JSON.stringify(valid));
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, valid);
  assert.equal(Object.isFrozen(result.value), true);
});

test("tenant injection rejected", () => {
  assert.equal(parsePublish({
    ...valid, tenantId: "otra-empresa"
  }).ok, false);
});

test("role injection rejected", () => {
  assert.equal(parsePublish({
    ...valid, role: "admin"
  }).ok, false);
});

test("path traversal rejected", () => {
  assert.equal(parsePublish({
    ...valid, fileId: "../archivo"
  }).ok, false);
});

test("uppercase identifier rejected", () => {
  assert.equal(parsePublish({
    ...valid, fileId: "ARCHIVO"
  }).ok, false);
});

test("invalid digest rejected", () => {
  assert.equal(parsePublish({
    ...valid, digest: "incorrecto"
  }).ok, false);
});

test("negative version rejected", () => {
  assert.equal(parsePublish({
    ...valid, expectedVersion: -1
  }).ok, false);
});

test("fractional version rejected", () => {
  assert.equal(parsePublish({
    ...valid, expectedVersion: 0.5
  }).ok, false);
});

test("unsafe integer rejected", () => {
  assert.equal(parsePublish({
    ...valid, expectedVersion: 2 ** 53
  }).ok, false);
});

test("invalid operation rejected", () => {
  assert.equal(parsePublish({
    ...valid, operationId: "invalid"
  }).ok, false);
});

test("missing field rejected", () => {
  const { digest, ...missing } = valid;
  assert.equal(parsePublish(missing).ok, false);
});

test("malformed JSON rejected", () => {
  assert.equal(parsePublishJSON("{bad").ok, false);
});

test("oversized payload rejected", () => {
  assert.equal(parsePublishJSON(" ".repeat(4097)).ok, false);
});

test("array and null rejected", () => {
  assert.equal(parsePublish([]).ok, false);
  assert.equal(parsePublish(null).ok, false);
});
