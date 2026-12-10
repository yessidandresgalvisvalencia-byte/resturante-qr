"use strict";

/*
 * GRUK EMPRESARIAL.
 * El contexto procede exclusivamente del middleware
 * autenticado. Nunca se construye desde req.body.
 */

const { fail } = require("./costos.errors");

const ALLOWED_ROLES = new Set([
  "DUEÑO",
  "ADMIN_SEDE"
]);

const ALLOWED_IDENTITIES = new Set([
  "USUARIO",
  "ADMIN",
  "RESTAURANTE"
]);

function canonicalId(value) {
  if (
    typeof value !== "string" ||
    !/^[a-f0-9]{24}$/i.test(value)
  ) {
    fail("COSTOS_IDENTIDAD_INVALIDA", 403);
  }

  return value.toLowerCase();
}

function validateScope(auth) {
  if (!auth || typeof auth !== "object") {
    fail("COSTOS_AUTENTICACION_REQUERIDA", 401);
  }

  if (!ALLOWED_ROLES.has(auth.rol)) {
    fail("COSTOS_ROL_NO_AUTORIZADO", 403);
  }

  if (!ALLOWED_IDENTITIES.has(auth.identityType)) {
    fail("COSTOS_ACTOR_NO_ACREDITADO", 403);
  }

  if (
    auth.identityType !== "USUARIO" &&
    auth.rol !== "DUEÑO"
  ) {
    fail("COSTOS_IDENTIDAD_NO_AUTORIZADA", 403);
  }

  if (
    !Number.isSafeInteger(auth.tokenVersion) ||
    auth.tokenVersion < 0
  ) {
    fail("COSTOS_VERSION_SESION_INVALIDA", 403);
  }

  return Object.freeze({
    empresaId: canonicalId(auth.empresaId),
    sedeId: canonicalId(auth.sedeId),
    actorId: canonicalId(auth.usuarioId),
    actorTipo: auth.identityType,
    rol: auth.rol,
    tokenVersion: auth.tokenVersion
  });
}

async function verifyScopeInDatabase(
  scope,
  dependencies,
  session
) {
  const {
    Empresa,
    Sede,
    Usuario,
    Admin,
    Restaurante
  } = dependencies;

  const empresa = await Empresa.findOne({
    _id: scope.empresaId,
    estado: "activa"
  }).session(session).lean();

  if (!empresa) {
    fail("COSTOS_EMPRESA_NO_AUTORIZADA", 403);
  }

  if (empresa.configuracion?.moneda !== "COP") {
    fail("COSTOS_MONEDA_NO_COMPATIBLE", 409);
  }

  const sede = await Sede.findOne({
    _id: scope.sedeId,
    empresaId: scope.empresaId
  }).session(session).lean();

  if (!sede) {
    fail("COSTOS_SEDE_NO_AUTORIZADA", 403);
  }

  if (scope.actorTipo === "USUARIO") {
    const expectedRole =
      scope.rol === "DUEÑO"
        ? "admin_general"
        : "admin_sede";

    const actor = await Usuario.findOne({
      _id: scope.actorId,
      empresaId: scope.empresaId,
      sedeId: scope.sedeId,
      estado: "activo",
      rol: expectedRole
    }).session(session).lean();

    if (
      !actor ||
      (actor.tokenVersion ?? 0) !== scope.tokenVersion
    ) {
      fail("COSTOS_ACTOR_NO_AUTORIZADO", 403);
    }
  } else {
    /*
     * Las identidades historicas requieren acreditar
     * su enlace exacto con Empresa y Sede.
     *
     * No se infieren equivalencias por nombre,
     * correo ni identificadores del navegador.
     */

    const Model =
      scope.actorTipo === "ADMIN"
        ? Admin
        : Restaurante;

    if (!Model) {
      fail("COSTOS_IDENTIDAD_LEGADA_NO_ACREDITADA", 403);
    }

    const actor = await Model.findById(
      scope.actorId
    ).session(session).lean();

    // GRUK V2000-P0-01AH-R1
    // La identidad ADMIN se vincula mediante el
    // restaurante persistido, nunca desde el cliente.

    if (
      !actor ||
      (actor.tokenVersion ?? 0) !== scope.tokenVersion
    ) {
      fail("COSTOS_ACTOR_LEGADO_NO_ACREDITADO", 403);
    }

    if (
      empresa.tipoNegocio !== "restaurante" ||
      !sede.restauranteId ||
      typeof actor.restaurantId !== "string" ||
      actor.restaurantId !== String(sede.restauranteId)
    ) {
      fail("COSTOS_SEDE_LEGADA_NO_ACREDITADA", 403);
    }

    if (
      actor.empresaId != null &&
      String(actor.empresaId) !== scope.empresaId
    ) {
      fail("COSTOS_ACTOR_LEGADO_NO_ACREDITADO", 403);
    }

    if (!Restaurante || !Sede) {
      fail("COSTOS_IDENTIDAD_LEGADA_NO_ACREDITADA", 403);
    }

    const restaurantesVinculados = await Restaurante.find({
      restaurantId: actor.restaurantId
    }).select("_id restaurantId empresaId")
      .limit(2)
      .session(session)
      .lean();

    if (restaurantesVinculados.length !== 1) {
      fail("COSTOS_ACTOR_LEGADO_NO_ACREDITADO", 403);
    }

    const restauranteVinculado = restaurantesVinculados[0];

    if (
      String(restauranteVinculado.empresaId || "") !==
        scope.empresaId ||
      (
        scope.actorTipo === "RESTAURANTE" &&
        String(restauranteVinculado._id) !== scope.actorId
      )
    ) {
      fail("COSTOS_ACTOR_LEGADO_NO_ACREDITADO", 403);
    }

    const sedesVinculadas = await Sede.find({
      empresaId: scope.empresaId,
      restauranteId: actor.restaurantId
    }).select("_id")
      .limit(2)
      .session(session)
      .lean();

    if (
      sedesVinculadas.length !== 1 ||
      String(sedesVinculadas[0]._id) !== scope.sedeId
    ) {
      fail("COSTOS_SEDE_LEGADA_NO_ACREDITADA", 403);
    }
  }

  return Object.freeze({
    empresaId: scope.empresaId,
    sedeId: scope.sedeId,
    tipoNegocio: empresa.tipoNegocio
  });
}

module.exports = Object.freeze({
  canonicalId,
  validateScope,
  verifyScopeInDatabase
});
