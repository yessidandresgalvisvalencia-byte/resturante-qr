"use strict";

// GRUK Movilidad · Finanzas del conductor.
// Colecciones nuevas y aisladas por empresaId + sedeId + usuarioId.
// No toca models/sede.js (su subdocumento movilidad es strict:"throw").
// El saldo de la cuenta virtual NO se guarda: se calcula sumando ingresos y
// gastos, así nunca se descuadra.

const mongoose = require("mongoose");

const { Schema } = mongoose;

const enteroSeguro = {
  type: Number,
  min: 0,
  default: 0,
  validate: {
    validator: Number.isSafeInteger,
    message: "Debe ser un entero seguro"
  }
};

const enteroPositivo = {
  type: Number,
  required: true,
  min: 1,
  validate: {
    validator: Number.isSafeInteger,
    message: "Debe ser un entero positivo"
  }
};

const alcance = {
  empresaId: { type: Schema.Types.ObjectId, required: true },
  sedeId: { type: Schema.Types.ObjectId, required: true },
  usuarioId: { type: Schema.Types.ObjectId, required: true }
};

const moneda = { type: String, required: true, match: /^[A-Z]{3}$/ };

/* ------------------------------- PERFIL -------------------------------- */
const perfilSchema = new Schema({
  ...alcance,
  moneda,

  propiedad: {
    type: String,
    enum: ["propio", "financiado", "arrendado", "tercero"],
    required: true
  },

  arriendoMensualMinor: enteroSeguro,
  cuotaVehiculoMensualMinor: enteroSeguro, // solo financiado
  liquidacionTerceroMensualMinor: enteroSeguro, // solo tercero
  saldoPendienteMinor: enteroSeguro, // cuánto falta por pagar del vehículo
  acreedor: { type: String, trim: true, maxlength: 120, default: "" },

  costoRecargaMinor: enteroSeguro, // cuánto cuesta una tanqueada
  kilometrosAutonomia: { ...enteroSeguro, min: 1, default: 1 }, // km que dura
  kilometrosMensuales: { ...enteroSeguro, min: 1, default: 1 },

  porcentajes: {
    _id: false,
    type: new Schema({
      gananciaBps: { type: Number, default: 1000, min: 1000, max: 10000 },
      compensacionDuenoBps: { type: Number, default: 600, min: 0, max: 10000 },
      impuestosBps: { type: Number, default: 600, min: 0, max: 10000 }
    }, { _id: false }),
    default: () => ({})
  },

  tarifa: {
    _id: false,
    type: new Schema({
      factorRecogidaBps: { type: Number, default: 5000, min: 2000, max: 9000 },
      minimaViajeMinor: enteroSeguro,
      redondeoMinor: { ...enteroSeguro, min: 1, default: 10000 }
    }, { _id: false }),
    default: () => ({})
  }
}, { timestamps: true, strict: "throw" });

perfilSchema.index(
  { empresaId: 1, sedeId: 1, usuarioId: 1 },
  { unique: true }
);

/* ------------------------------- INGRESOS ------------------------------- */
const repartoSchema = new Schema({
  gananciaMinor: enteroSeguro,
  compensacionDuenoMinor: enteroSeguro,
  impuestosMinor: enteroSeguro,
  operacionMinor: enteroSeguro
}, { _id: false });

const vinculoContableSchema = new Schema({
  ventaId: {
    type: Schema.Types.ObjectId,
    required: true
  },
  movimientoId: {
    type: Schema.Types.ObjectId,
    required: true
  },
  version: {
    type: Number,
    enum: [1],
    required: true
  }
}, {
  _id: false,
  strict: "throw"
});

const ingresoSchema = new Schema({
  ...alcance,
  moneda,
  montoMinor: enteroPositivo,
  tipo: { type: String, enum: ["viaje", "propina", "otro"], default: "viaje" },
  descripcion: { type: String, trim: true, maxlength: 300, default: "" },
  fecha: { type: Date, default: Date.now },

  // Foto inmutable: si luego cambian los porcentajes, el pasado no se altera.
  porcentajes: {
    _id: false,
    type: new Schema({
      gananciaBps: Number,
      compensacionDuenoBps: Number,
      impuestosBps: Number,
      operacionBps: Number
    }, { _id: false }),
    required: true
  },
  distribucion: { type: repartoSchema, required: true },

  // GRUK V2000: vinculo contable verificable.
  vinculoContable: {
    type: vinculoContableSchema,
    default: undefined
  },

  operationKey: { type: String, match: /^[a-f0-9]{64}$/, default: undefined },
  payloadHash: { type: String, match: /^[a-f0-9]{64}$/, default: undefined }
}, { timestamps: true, strict: "throw" });

ingresoSchema.index({ empresaId: 1, sedeId: 1, usuarioId: 1, fecha: -1 });
ingresoSchema.index(
  { empresaId: 1, sedeId: 1, usuarioId: 1, operationKey: 1 },
  {
    unique: true,
    partialFilterExpression: { operationKey: { $type: "string" } }
  }
);

// Un cobro central no puede respaldar dos ingresos.
ingresoSchema.index(
  {
    empresaId: 1,
    sedeId: 1,
    "vinculoContable.ventaId": 1
  },
  {
    name: "uq_movilidad_ingreso_venta",
    unique: true,
    partialFilterExpression: {
      "vinculoContable.ventaId": {
        $type: "objectId"
      }
    }
  }
);

ingresoSchema.index(
  {
    empresaId: 1,
    sedeId: 1,
    "vinculoContable.movimientoId": 1
  },
  {
    name: "uq_movilidad_ingreso_movimiento",
    unique: true,
    partialFilterExpression: {
      "vinculoContable.movimientoId": {
        $type: "objectId"
      }
    }
  }
);

/* -------------------------------- GASTOS -------------------------------- */
const CATEGORIAS_GASTO = [
  "combustible", "mantenimiento", "repuestos", "llantas", "lavado",
  "parqueadero", "peajes", "seguro", "tecnomecanica", "multas", "otro"
];

const gastoSchema = new Schema({
  ...alcance,
  moneda,
  categoria: { type: String, enum: CATEGORIAS_GASTO, default: "otro" },
  valorMinor: enteroPositivo,
  descripcion: { type: String, trim: true, maxlength: 300, default: "" },
  fecha: { type: Date, default: Date.now },
  operationKey: { type: String, match: /^[a-f0-9]{64}$/, default: undefined },
  payloadHash: { type: String, match: /^[a-f0-9]{64}$/, default: undefined }
}, { timestamps: true, strict: "throw" });

gastoSchema.index({ empresaId: 1, sedeId: 1, usuarioId: 1, fecha: -1 });
gastoSchema.index(
  { empresaId: 1, sedeId: 1, usuarioId: 1, operationKey: 1 },
  {
    unique: true,
    partialFilterExpression: { operationKey: { $type: "string" } }
  }
);

const registrar = (nombre, schema, coleccion) =>
  mongoose.models[nombre] || mongoose.model(nombre, schema, coleccion);

module.exports = {
  CATEGORIAS_GASTO,
  MovilidadPerfil: registrar(
    "MovilidadPerfil", perfilSchema, "movilidad_perfiles_financieros"
  ),
  MovilidadIngreso: registrar(
    "MovilidadIngreso", ingresoSchema, "movilidad_ingresos"
  ),
  MovilidadGasto: registrar(
    "MovilidadGasto", gastoSchema, "movilidad_gastos"
  )
};
