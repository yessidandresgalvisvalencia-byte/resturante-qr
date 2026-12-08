"use strict";

class CostServiceError extends Error {
  constructor(code, statusCode = 400) {
    super(code);
    this.name = "CostServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

function fail(code, statusCode = 400) {
  throw new CostServiceError(code, statusCode);
}

module.exports = Object.freeze({
  CostServiceError,
  fail
});
