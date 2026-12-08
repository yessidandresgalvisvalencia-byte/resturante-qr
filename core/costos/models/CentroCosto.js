"use strict";

/*
 * GRUK EMPRESARIAL V2000
 * Centro de costo con identidad empresarial.
 *
 * Este modelo no ejecuta movimientos monetarios.
 * No se permite eliminar fisicamente centros
 * mediante la futura API empresarial.
 */

const mongoose = require("mongoose");

const {
  normalizeCenterCode,
  validateCenter
} = require("../costos.contract");

const ObjectId = mongoose.Schema.Types.ObjectId;

const schema = new mongoose.Schema(
  {
    empresaId: {
      type: ObjectId,
      ref: "Empresa",
      required: true,
      immutable: true
    },

    sedeId: {
      type: ObjectId,
      ref: "Sede",
      required: true,
      immutable: true
    },

    codigo: {
      type: String,
      required: true,
      immutable: true,
      maxlength: 32,

      validate: {
        validator(value) {
          try {
            return normalizeCenterCode(value) === value;
          } catch {
            return false;
          }
        },
        message: "Codigo de centro invalido"
      }
    },

    nombre: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },

    estado: {
      type: String,
      enum: ["ACTIVO", "ARCHIVADO"],
      default: "ACTIVO",
      required: true
    },

    creadoPor: {
      type: ObjectId,
      required: true,
      immutable: true
    },

    creadoPorTipo: {
      type: String,
      enum: ["USUARIO", "ADMIN", "RESTAURANTE"],
      required: true,
      immutable: true
    },

    actualizadoPor: {
      type: ObjectId,
      required: true
    },

    actualizadoPorTipo: {
      type: String,
      enum: ["USUARIO", "ADMIN", "RESTAURANTE"],
      required: true
    },

    motivoArchivado: {
      type: String,
      default: null,
      maxlength: 1000,
      validate: {
        validator: function (value) {
          if (value == null) return true;
          return this.estado === "ARCHIVADO" &&
            typeof value === "string" &&
            value.trim() === value &&
            value.length >= 5 &&
            !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
        },
        message: "Motivo de archivado invalido"
      }
    },
    archivadoAt: {
      type: Date,
      default: null
    },

    archivadoPor: {
      type: ObjectId,
      default: null
    },

    archivadoPorTipo: {
      type: String,
      enum: ["USUARIO", "ADMIN", "RESTAURANTE"],
      default: null
    },

    esquemaVersion: {
      type: Number,
      enum: [1],
      default: function () { return this && this.isNew === true ? 1 : undefined; },
      immutable: true
    }
  },

  {
    timestamps: true,
    strict: "throw",
    optimisticConcurrency: true,
    versionKey: "revision",

    autoIndex: false,
    autoCreate: false,

    collection: "gruk_centros_costos"
  }
);

schema.pre("validate", function () {
  try {
    validateCenter({
      codigo: this.codigo,
      nombre: this.nombre
    });
  } catch {
    this.invalidate(
      "nombre",
      "Centro de costo invalido"
    );
  }

  const archived = this.estado === "ARCHIVADO";

  const archiveFields = [
    this.archivadoAt,
    this.archivadoPor,
    this.archivadoPorTipo
  ];

  if (archived && archiveFields.some(v => !v)) {
    this.invalidate(
      "estado",
      "Archivado requiere actor y fecha"
    );
  }

  if (!archived && archiveFields.some(Boolean)) {
    this.invalidate(
      "estado",
      "Centro activo contiene datos de archivado"
    );
  }
});

schema.index(
  {
    empresaId: 1,
    sedeId: 1,
    codigo: 1
  },

  {
    unique: true,
    name: "uq_centro_costo_tenant_sede_codigo"
  }
);

schema.index(
  {
    empresaId: 1,
    sedeId: 1,
    estado: 1,
    codigo: 1
  },

  {
    name: "ix_centro_costo_tenant_estado"
  }
);

module.exports =
  mongoose.models.GrukCentroCosto ||
  mongoose.model(
    "GrukCentroCosto",
    schema
  );
