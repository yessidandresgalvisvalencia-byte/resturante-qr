const mongoose = require("mongoose");

const empresaSchema = new mongoose.Schema(
  {
    empresaId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    nombre: {
      type: String,
      required: true,
      trim: true
    },

    tipoNegocio: {
      type: String,
      required: true,
      enum: [
        "restaurante",
        "retail",
        "servicios",
        "otro"
      ],
      default: "restaurante"
    },

    actividadEconomica: {
      type: String,
      enum: ["mensajeria_movilidad", null],
      default: null,
      validate: {
        validator: function (value) {
          return value == null ||
            this.tipoNegocio === "servicios";
        },
        message: "Actividad incompatible con el sector"
      }
    },

    correo: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },

    estado: {
      type: String,
      enum: [
        "activa",
        "inactiva",
        "suspendida"
      ],
      default: "activa"
    },

    configuracion: {
      moneda: {
        type: String,
        default: "COP"
      },

      pais: {
        type: String,
        default: "CO"
      },

      zonaHoraria: {
        type: String,
        default: "America/Bogota"
      },

            idioma: {
        type: String,
        default: "es"
      },

      // Objetivos empresariales para las neuronas GRUK.
      // Sin metas ficticias para empresas existentes.
      margen_objetivo: {
        type: Number,
        min: 0,
        max: 100,
        default: null
      },

      punto_equilibrio: {
        type: Number,
        min: 0,
        default: null
      },

      ticket_objetivo: {
        type: Number,
        min: 0,
        default: null
      },

      cac_maximo: {
        type: Number,
        min: 0,
        default: null
      },

      empleados_actuales: {
        type: Number,
        min: 0,
        default: null
      },

      inteligencia_base_actualizadaAt: {
        type: Date,
        default: null
      },

      inteligencia_base_actualizadaBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Usuario",
        default: null
      },

      politica_financiera: {
        distribucion_dueno: {
          habilitada: {
            type: Boolean,
            default: false
          },
          porcentaje_utilidad: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
          },
          reserva_minima_caja: {
            type: Number,
            min: 0,
            default: 0
          },
          updatedAt: {
            type: Date,
            default: null
          },
          updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Usuario",
            default: null
          }
        },

        priorizacion_pagos: {
          usar_precedencia_categoria: {
            type: Boolean,
            default: false
          },
          precedencia_categorias: {
            type: [{
              type: String,
              enum: [
                "NOMINA",
                "IMPUESTOS",
                "DEUDA",
                "ARRIENDO",
                "SERVICIOS",
                "SEGUROS",
                "LICENCIAS",
                "PROVEEDORES",
                "OTRO"
              ]
            }],
            default: []
          },
          updatedAt: {
            type: Date,
            default: null
          },
          updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Usuario",
            default: null
          }
        }
      }
    },

    fiscal: {
      nit: { type: String, trim: true, default: null },
      dv: { type: String, trim: true, default: null },
      razonSocial: { type: String, trim: true, default: null },
      nombreComercial: { type: String, trim: true, default: null },
      tipoDocumento: { type: String, enum: ["NIT"], default: "NIT" },
      responsabilidadFiscal: { type: String, trim: true, default: null },
      tributo: { type: String, trim: true, default: "01" },
      direccion: { type: String, trim: true, default: null },
      municipioCodigo: { type: String, trim: true, default: null },
      telefono: { type: String, trim: true, default: null },
      facturacionElectronica: {
        habilitada: { type: Boolean, default: false },
        proveedor: { type: String, enum: ["FACTUS"], default: "FACTUS" },
        numberingRangeId: { type: String, trim: true, default: null },
        actualizadoAt: { type: Date, default: null },
        actualizadoBy: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", default: null }
      }
    },

    modulos: {
      restaurante: {
        type: Boolean,
        default: false
      },

      inventario: {
        type: Boolean,
        default: true
      },

      finanzas: {
        type: Boolean,
        default: true
      },

      facturacion: {
        type: Boolean,
        default: false
      },

      laboral: {
        type: Boolean,
        default: false
      },

      inteligencia: {
        type: Boolean,
        default: true
      },

      gente: {
        type: Boolean,
        default: false
      },

      servicio_cliente: {
        type: Boolean,
        default: false
      }
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Empresa", empresaSchema);