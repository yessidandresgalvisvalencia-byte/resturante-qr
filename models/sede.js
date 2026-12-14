const mongoose = require("mongoose");


// GRUK Movilidad P0-02A.
// Unidad productiva vinculada a una sede empresarial.

const kilometrajeValido = value =>
  Number.isSafeInteger(value) && value >= 0;

const dineroValido = value =>
  value === null ||
  (Number.isSafeInteger(value) && value >= 0);

const vehiculoMovilidadSchema = new mongoose.Schema({
  operationKey: {
    type: String,
    match: /^[a-f0-9]{64}$/,
    immutable: true,
    default: undefined
  },
  payloadHash: {
    type: String,
    match: /^[a-f0-9]{64}$/,
    immutable: true,
    default: undefined
  },
  tipo: {
    type: String,
    enum: ["motocicleta", "automovil"],
    required: true
  },

  marca: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },

  modelo: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  placa: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    match: /^[A-Z0-9]{5,8}$/
  },

  anio: {
    type: Number,
    required: true,
    min: 1900,
    validate: {
      validator: value =>
        Number.isInteger(value) &&
        value <= new Date().getUTCFullYear() + 1,
      message: "Año del vehículo inválido"
    }
  },

  combustible: {
    type: String,
    enum: [
      "gasolina",
      "diesel",
      "electrico",
      "hibrido",
      "gas",
      "otro"
    ],
    required: true
  },

  cilindrajeCC: {
    type: Number,
    default: null,
    min: 1,
    max: 20000,
    validate: {
      validator: value =>
        value === null || Number.isInteger(value),
      message: "Cilindraje inválido"
    }
  },

  propiedad: {
    type: String,
    enum: [
      "propio",
      "financiado",
      "arrendado",
      "tercero"
    ],
    required: true
  },

  kilometrajeInicial: {
    type: Number,
    required: true,
    validate: kilometrajeValido
  },

  kilometrajeActual: {
    type: Number,
    required: true,
    validate: {
      validator: function (value) {
        return kilometrajeValido(value) &&
          value >= this.kilometrajeInicial;
      },
      message: "Kilometraje actual inválido"
    }
  },

  // Importes expresados en unidades monetarias menores.
  // COP: 100 unidades menores equivalen a un peso.

  valorComercialMinor: {
    type: Number,
    default: null,
    validate: dineroValido
  },

  valorAdquisicionMinor: {
    type: Number,
    default: null,
    validate: dineroValido
  },

  moneda: {
    type: String,
    required: true,
    match: /^[A-Z]{3}$/
  },

  fechaAdquisicion: {
    type: Date,
    default: null,
    validate: {
      validator: value =>
        value === null ||
        value.getTime() <= Date.now(),
      message: "Fecha de adquisición futura"
    }
  },

  estado: {
    type: String,
    enum: ["activo", "inactivo"],
    default: "activo"
  },

  creadoPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Usuario",
    required: true,
    immutable: true
  }

}, {
  timestamps: true,
  strict: "throw"
});

const sedeSchema = new mongoose.Schema({
  empresaId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Empresa",
  default: null,
  index: true
},
  restauranteId: {
    type: String,
    default: null,
    index: true
  },

  movilidad: {
    type: new mongoose.Schema({
      vehiculos: {
        type: [vehiculoMovilidadSchema],
        default: [],
        validate: {
          validator: function (vehiculos) {
            const placas = vehiculos.map(
              vehiculo => vehiculo.placa
            );

            return new Set(placas).size === placas.length;
          },
          message: "Placa duplicada en la sede"
        }
      }
    }, {
      _id: false,
      strict: "throw"
    }),
    default: undefined
  },

  nombreSede: {
    type: String,
    required: true
  },
  codigoSede: {
    type: String,
    required: true,
    unique: true
  },
  direccion: {
    type: String,
    default: ""
  }
}, { timestamps: true });

module.exports = mongoose.model("Sede", sedeSchema);