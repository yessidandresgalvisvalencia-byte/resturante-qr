const mongoose = require("mongoose");

const gastoSchema = new mongoose.Schema(
  {
    empresaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Empresa",
      required: true,
      index: true
    },

    sedeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sede",
      default: null,
      index: true
    },

    concepto: {
      type: String,
      required: true,
      trim: true
    },

    categoria: {
      type: String,
      required: true,
      trim: true
    },

    monto: {
      type: Number,
      required: true,
      min: 0
    },

    metodoPago: {
      type: String,
      default: "",
      trim: true
    },

    estadoPago: {
      type: String,
      enum: [
        "desconocido",
        "pendiente",
        "pagado"
      ],
      default: "desconocido",
      index: true
    },

    fechaVencimientoPago: {
      type: Date,
      default: null,
      index: true
    },

    proveedor: {
      type: String,
      default: "",
      trim: true
    },

    estado: {
      type: String,
      enum: ["registrado", "anulado"],
      default: "registrado"
    },

    fecha: {
      type: Date,
      default: Date.now,
      index: true
    },

    origen: {
      type: String,
      default: "manual"
    },

    _grukCostosVersionPago: {
      type: new mongoose.Schema({
        origenAt: {
          type: Date,
          required: true
        },
        pagoAt: {
          type: Date,
          required: true
        }
      }, {
        _id: false,
        strict: "throw"
      }),
      select: false
    },

    _grukCostosFence: {
      type: Number,
      select: false,
      validate: function (value) {
        return Number.isSafeInteger(value) &&
          value >= 0;
      }
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

gastoSchema.set("toJSON", {
  transform: function (doc, ret) {
    delete ret._grukCostosFence;
    delete ret._grukCostosVersionPago;
    return ret;
  }
});

gastoSchema.index({ empresaId: 1, fecha: -1 });
gastoSchema.index({ empresaId: 1, sedeId: 1, fecha: -1 });

module.exports =
  mongoose.models.Gasto ||
  mongoose.model("Gasto", gastoSchema);