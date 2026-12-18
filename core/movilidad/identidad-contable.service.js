"use strict";

const { createHash } = require("node:crypto");

function validarIdentificador(valor, campo) {
  const texto = String(valor ?? "").toLowerCase();

  if (!/^[a-f0-9]{24}$/.test(texto)) {
    const error = new Error(
      "IDENTIDAD_CONTABLE_INVALIDA"
    );
    error.code = "IDENTIDAD_CONTABLE_INVALIDA";
    error.campo = campo;
    throw error;
  }

  return texto;
}

function validarHash(valor, campo) {
  if (
    typeof valor !== "string" ||
    !/^[a-f0-9]{64}$/.test(valor)
  ) {
    const error = new Error(
      "IDENTIDAD_CONTABLE_INVALIDA"
    );
    error.code = "IDENTIDAD_CONTABLE_INVALIDA";
    error.campo = campo;
    throw error;
  }

  return valor;
}

function construirIdentidadContable({
  scope,
  operacion,
  tipo
} = {}) {
  if (!["INGRESO", "GASTO"].includes(tipo)) {
    throw new Error("TIPO_CONTABLE_INVALIDO");
  }

  const empresaId = validarIdentificador(
    scope?.empresaId, "empresaId"
  );

  const sedeId = validarIdentificador(
    scope?.sedeId, "sedeId"
  );

  const usuarioId = validarIdentificador(
    scope?.usuarioId, "usuarioId"
  );

  const operationKey = validarHash(
    operacion?.operationKey, "operationKey"
  );

  const payloadHash = validarHash(
    operacion?.payloadHash, "payloadHash"
  );

  const identidad = JSON.stringify([
    "GRUK",
    "MOVILIDAD",
    "CONTABILIDAD",
    "V1",
    empresaId,
    sedeId,
    usuarioId,
    tipo,
    operationKey
  ]);

  const clave = createHash("sha256")
    .update(identidad, "utf8")
    .digest("hex");

  return Object.freeze({
    version: 1,
    empresaId,
    sedeId,
    usuarioId,
    tipo,
    operationKey,
    payloadHash,
    clave,
    origenId: clave.slice(0, 24)
  });
}

function verificarRepeticion(
  existente,
  solicitada
) {
  if (!existente || !solicitada) {
    throw new Error(
      "EVIDENCIA_CONTABLE_REQUERIDA"
    );
  }

  const campos = [
    "version",
    "empresaId",
    "sedeId",
    "usuarioId",
    "tipo",
    "operationKey",
    "clave",
    "origenId"
  ];

  for (const campo of campos) {
    if (
      existente[campo] !==
      solicitada[campo]
    ) {
      const error = new Error(
        "IDENTIDAD_CONTABLE_INCONSISTENTE"
      );
      error.code =
        "IDENTIDAD_CONTABLE_INCONSISTENTE";
      throw error;
    }
  }

  if (
    existente.payloadHash !==
    solicitada.payloadHash
  ) {
    const error = new Error(
      "MOVILIDAD_EVENT_CONFLICT"
    );

    error.code = "MOVILIDAD_EVENT_CONFLICT";
    error.estado = 409;

    throw error;
  }

  return Object.freeze({
    repetida: true,
    origenId: existente.origenId,
    clave: existente.clave
  });
}

module.exports = Object.freeze({
  construirIdentidadContable,
  verificarRepeticion
});
