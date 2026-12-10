"use strict";

/*
 * GRUK EMPRESARIAL V2000
 * Evidencia de operaciones e idempotencia.
 *
 * El servicio futuro debe insertar esta evidencia
 * dentro de la misma transaccion que la operacion
 * empresarial correspondiente.
 */

const mongoose = require("mongoose");

const {
  validateOperationId
} = require("../costos.contract");

const ObjectId = mongoose.Schema.Types.ObjectId;

const ACTIONS = Object.freeze([
  "CENTRO_CREADO",
  "CENTRO_ACTUALIZADO",
  "CENTRO_ARCHIVADO",
  "DISTRIBUCION_CREADA",
  "DISTRIBUCION_ACTUALIZADA",
  "DISTRIBUCION_REVERSADA"
]);

const schema = new mongoose.Schema(
  {
    empresaId: {
      type: ObjectId,
      required: true,
      immutable: true
    },

    sedeId: {
      type: ObjectId,
      required: true,
      immutable: true
    },

    actorId: {
      type: ObjectId,
      required: true,
      immutable: true
    },

    actorTipo: {
      type: String,
      enum: ["USUARIO", "ADMIN", "RESTAURANTE"],
      required: true,
      immutable: true
    },

    operationId: {
      type: String,
      required: true,
      immutable: true,

      validate(value) {
        try {
          return validateOperationId(value) === value;
        } catch {
          return false;
        }
      }
    },

    requestHash: {
      type: String,
      required: true,
      immutable: true,
      match: /^[a-f0-9]{64}$/
    },

    action: {
      type: String,
      enum: ACTIONS,
      required: true,
      immutable: true
    },

    resourceId: {
      type: ObjectId,
      required: true,
      immutable: true
    },

    revisionAnterior: {
      type: Number,
      default: null,
      immutable: true,

      validate(value) {
        return value === null ||
          (
            Number.isSafeInteger(value) &&
            value >= 0
          );
      }
    },

    revisionPosterior: {
      type: Number,
      required: true,
      immutable: true,

      validate(value) {
        return Number.isSafeInteger(value) &&
          value >= 0;
      }
    },

    hashAnterior: {
      type: String,
      default: null,
      immutable: true,

      validate(value) {
        return value === null ||
          /^[a-f0-9]{64}$/.test(value);
      }
    },

    hashPosterior: {
      type: String,
      required: true,
      immutable: true,
      match: /^[a-f0-9]{64}$/
    },

    resultado: {
      type: String,
      enum: ["CONFIRMADO"],
      default: function () { return this && this.isNew === true ? "CONFIRMADO" : undefined; },
      immutable: true
    },

    ocurridoAt: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true
    },

    esquemaVersion: {
      type: Number,
      enum: [1],
      default: function () { return this && this.isNew === true ? 1 : undefined; },
      immutable: true
    }
  },

  {
    strict: "throw",
    versionKey: false,

    autoIndex: false,
    autoCreate: false,

    collection: "gruk_operaciones_costos"
  }
);

schema.pre("validate", function () {
  if (this.revisionAnterior === null) {
    if (
      this.revisionPosterior !== 0 ||
      this.hashAnterior !== null ||
      ![
        "CENTRO_CREADO",
        "DISTRIBUCION_CREADA"
      ].includes(this.action)
    ) {
      this.invalidate(
        "revisionPosterior",
        "Operacion inicial inconsistente"
      );
    }

    return;
  }

  if (
    this.revisionPosterior !==
      this.revisionAnterior + 1 ||
    !this.hashAnterior ||
    [
      "CENTRO_CREADO",
      "DISTRIBUCION_CREADA"
    ].includes(this.action)
  ) {
    this.invalidate(
      "revisionPosterior",
      "Secuencia de revisiones inconsistente"
    );
  }
});

/*
 * Defensa adicional dentro de Mongoose.
 * No sustituye permisos de base de datos
 * ni almacenamiento externo inmutable.
 */

function rejectMutation() {
  throw new Error(
    "GRUK_COSTOS_EVIDENCIA_NO_MUTABLE"
  );
}

for (const operation of [
  "updateOne",
  "updateMany",
  "replaceOne",
  "findOneAndUpdate",
  "findOneAndReplace",
  "findOneAndDelete",
  "deleteOne",
  "deleteMany"
]) {
  schema.pre(operation, rejectMutation);
}

schema.pre(
  "deleteOne",
  {
    document: true,
    query: false
  },
  rejectMutation
);

schema.pre("save", function () {
  if (!this.isNew) {
    rejectMutation();
  }
});

schema.index(
  {
    empresaId: 1,
    operationId: 1
  },

  {
    unique: true,
    name: "uq_operacion_costo_tenant_uuid"
  }
);

schema.index(
  {
    empresaId: 1,
    sedeId: 1,
    resourceId: 1,
    revisionPosterior: 1
  },

  {
    unique: true,
    name: "uq_operacion_costo_revision"
  }
);

schema.index(
  {
    empresaId: 1,
    sedeId: 1,
    ocurridoAt: -1
  },

  {
    name: "ix_operacion_costo_historial"
  }
);

module.exports =
  mongoose.models.GrukOperacionCosto ||
  mongoose.model(
    "GrukOperacionCosto",
    schema
  );
