"use strict";

/*
 * GRUK EMPRESARIAL V2000
 *
 * Una distribucion agregada por gasto de origen.
 * La unicidad impide crear contenedores paralelos
 * para distribuir el mismo gasto.
 *
 * Los importes se conservan como cadenas de
 * centavos enteros y se calculan con BigInt.
 */

const mongoose = require("mongoose");

const {
  TYPES,
  METHODS,
  normalizeCenterCode,
  validatePeriod
} = require("../costos.contract");

const {
  formatCents
} = require("../../finance/enterpriseMoney");

const ObjectId = mongoose.Schema.Types.ObjectId;

const MAX_CENTS = BigInt(
  Number.MAX_SAFE_INTEGER
);

const MAX_LINES = 100;

function validCents(value) {
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d{0,15})$/.test(value)
  ) {
    return false;
  }

  return BigInt(value) <= MAX_CENTS;
}

function positiveCents(value) {
  return validCents(value) &&
    BigInt(value) > 0n;
}

const lineSchema = new mongoose.Schema(
  {
    centroId: {
      type: ObjectId,
      ref: "GrukCentroCosto",
      required: true
    },

    codigo: {
      type: String,
      required: true,
      maxlength: 32,

      validate(value) {
        try {
          return normalizeCenterCode(value) === value;
        } catch {
          return false;
        }
      }
    },

    nombreCentro: {
      type: String,
      required: true,
      maxlength: 120
    },

    montoCentavos: {
      type: String,
      required: true,
      validate: positiveCents
    },

    observacion: {
      type: String,
      default: "",
      maxlength: 1000
    }
  },

  {
    _id: false,
    strict: "throw"
  }
);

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

    gastoId: {
      type: ObjectId,
      ref: "Gasto",
      required: true,
      immutable: true
    },

    moneda: {
      type: String,
      enum: ["COP"],
      default: function () { return this && this.isNew === true ? "COP" : undefined; },
      required: true,
      immutable: true
    },

    naturaleza: {
      type: String,
      enum: ["DISTRIBUCION_ANALITICA"],
      default: function () { return this && this.isNew === true ? "DISTRIBUCION_ANALITICA" : undefined; },
      immutable: true
    },

    concepto: {
      type: String,
      required: true,
      maxlength: 200
    },

    tipo: {
      type: String,
      enum: TYPES,
      required: true
    },

    metodo: {
      type: String,
      enum: METHODS,
      required: true
    },

    periodo: {
      type: String,
      required: true,

      validate(value) {
        try {
          validatePeriod(value);
          return true;
        } catch {
          return false;
        }
      }
    },

    montoOrigenCentavos: {
      type: String,
      required: true,
      validate: positiveCents
    },

    origenActualizadoAt: {
      type: Date,
      required: true
    },

    montoDistribuidoCentavos: {
      type: String,
      required: true,
      default: "0",
      validate: validCents
    },

    lineas: {
      type: [lineSchema],
      required: true,
      default: [],

      validate: {
        validator(value) {
          return Array.isArray(value) &&
            value.length <= MAX_LINES;
        },
        message: "Limite de distribuciones excedido"
      }
    },

    estado: {
      type: String,
      enum: [
        "BORRADOR",
        "PARCIAL",
        "COMPLETA",
        "REVERSADA"
      ],
      required: true,
      default: "BORRADOR"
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

    reversadoAt: {
      type: Date,
      default: null
    },

    reversadoPor: {
      type: ObjectId,
      default: null
    },

    reversadoPorTipo: {
      type: String,
      enum: ["USUARIO", "ADMIN", "RESTAURANTE"],
      default: null
    },

    motivoReversion: {
      type: String,
      maxlength: 500,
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

    collection: "gruk_distribuciones_costos"
  }
);

schema.pre("validate", function () {
  if (!positiveCents(this.montoOrigenCentavos)) {
    this.invalidate(
      "montoOrigenCentavos",
      "Monto original invalido"
    );

    return;
  }

  if (
    !Array.isArray(this.lineas) ||
    this.lineas.length > MAX_LINES
  ) {
    this.invalidate(
      "lineas",
      "Cantidad invalida"
    );

    return;
  }

  const source = BigInt(
    this.montoOrigenCentavos
  );

  const centers = new Set();
  const codes = new Set();

  let allocated = 0n;

  for (const line of this.lineas) {
    if (
      !line ||
      !line.centroId ||
      !positiveCents(line.montoCentavos)
    ) {
      this.invalidate(
        "lineas",
        "Linea de distribucion invalida"
      );

      return;
    }

    const centerId = String(
      line.centroId
    );

    if (
      centers.has(centerId) ||
      codes.has(line.codigo)
    ) {
      this.invalidate(
        "lineas",
        "Centro duplicado"
      );

      return;
    }

    centers.add(centerId);
    codes.add(line.codigo);

    allocated += BigInt(
      line.montoCentavos
    );

    if (allocated > source) {
      this.invalidate(
        "lineas",
        "Distribucion excede el gasto de origen"
      );

      return;
    }
  }

  if (
    !validCents(this.montoDistribuidoCentavos) ||
    BigInt(this.montoDistribuidoCentavos) !== allocated
  ) {
    this.invalidate(
      "montoDistribuidoCentavos",
      "Total distribuido inconsistente"
    );
  }

  const reversalFields = [
    this.reversadoAt,
    this.reversadoPor,
    this.reversadoPorTipo,
    this.motivoReversion
  ];

  if (this.estado === "REVERSADA") {
    if (
      reversalFields.some(v => !v) ||
      !this.motivoReversion?.trim()
    ) {
      this.invalidate(
        "estado",
        "Reversion requiere evidencia"
      );
    }

    return;
  }

  if (reversalFields.some(Boolean)) {
    this.invalidate(
      "estado",
      "Estado activo con datos de reversion"
    );
  }

  const expectedState =
    allocated === 0n
      ? "BORRADOR"
      : allocated === source
        ? "COMPLETA"
        : "PARCIAL";

  if (this.estado !== expectedState) {
    this.invalidate(
      "estado",
      "Estado de cobertura inconsistente"
    );
  }
});

schema.methods.resumenAnalitico = function () {
  const original = BigInt(
    this.montoOrigenCentavos
  );

  const historical = BigInt(
    this.montoDistribuidoCentavos
  );

  const effective =
    this.estado === "REVERSADA"
      ? 0n
      : historical;

  return Object.freeze({
    moneda: "COP",

    origen: formatCents(original),

    distribuidoHistorico:
      formatCents(historical),

    distribuidoVigente:
      formatCents(effective),

    pendiente:
      formatCents(original - effective),

    estado: this.estado
  });
};

schema.index(
  {
    empresaId: 1,
    gastoId: 1
  },

  {
    unique: true,
    name: "uq_distribucion_tenant_gasto"
  }
);

schema.index(
  {
    empresaId: 1,
    sedeId: 1,
    periodo: 1,
    estado: 1
  },

  {
    name: "ix_distribucion_tenant_periodo"
  }
);

schema.index(
  {
    empresaId: 1,
    sedeId: 1,
    "lineas.centroId": 1
  },

  {
    name: "ix_distribucion_centro"
  }
);

module.exports =
  mongoose.models.GrukDistribucionCosto ||
  mongoose.model(
    "GrukDistribucionCosto",
    schema
  );
