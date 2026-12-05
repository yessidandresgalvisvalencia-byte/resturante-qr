"use strict";

const mongoose = require("mongoose");

const schema = new mongoose.Schema({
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
  tipoRegistro: {
    type: String,
    enum: ["DECISION_CEREBRO", "AUDITORIA_FINANCIERA"],
    default: "DECISION_CEREBRO",
    immutable: true
  },
  decisionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "CerebroDecision",
    required: function () { return this.tipoRegistro !== "AUDITORIA_FINANCIERA"; },
    index: true
  },
  ordenId: {
    type: mongoose.Schema.Types.ObjectId,
    required: function () { return this.tipoRegistro !== "AUDITORIA_FINANCIERA"; }
  },
  accion: {
    type: String,
    required: true,
    enum: ["APROBAR", "RECHAZAR", "SUPERAR", "HALLAZGO_DETECTADO", "ALERTA_CONFIRMADA"],
    validate: function (v) { return this.tipoRegistro === "AUDITORIA_FINANCIERA" ? ["HALLAZGO_DETECTADO","ALERTA_CONFIRMADA"].includes(v) : ["APROBAR","RECHAZAR","SUPERAR"].includes(v); }
  },
  usuarioId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Usuario",
    default: null,
    required: function requiredUsuario() {
      return this.tipoRegistro !== "AUDITORIA_FINANCIERA" && this.accion !== "SUPERAR";
    }
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  deletedAt: {
    type: Date,
    default: null,
    index: true
  }
}, {
  timestamps: true,
  collection: "cerebro_auditoria"
});

schema.index({ empresaId: 1, createdAt: -1 });

module.exports =
  mongoose.models.CerebroAuditoria ||
  mongoose.model("CerebroAuditoria", schema);
