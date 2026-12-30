"use strict";
// Inventario revisado para auditoría estática; no acredita permisos ni todas las escrituras.
const PROTEGIDOS=Object.freeze([
  {
    "modelo": "reciboRevisionTrabajoPersonal.model",
    "coleccion": "fin_recibos_revision_trabajo_personales_v1"
  },
  {
    "modelo": "resolucionRetiroDeudaPersonal.model",
    "coleccion": "fin_resoluciones_retiros_deudas_personales_v1"
  },
  {
    "modelo": "transferenciaDirectaPersonal.model",
    "coleccion": "fin_transferencias_directas_personales_v1"
  },
  {
    "modelo": "reciboCierreTransferenciaPersonal.model",
    "coleccion": "fin_cierres_transferencias_personales_v1"
  },
  {
    "modelo": "cierreCicloTarjetaPersonal.model",
    "coleccion": "fin_cierres_ciclos_tarjetas_personales_v1"
  },
  {
    "modelo": "reciboOperacionTarjetaPersonal.model",
    "coleccion": "fin_recibos_tarjetas_personales_v1"
  },
  {
    "modelo": "cicloMetaPersonal.model",
    "coleccion": "fin_ciclo_metas_personales_v1"
  },
  {
    "modelo": "meta.model",
    "coleccion": "fin_metas"
  },
  {
    "modelo": "reciboCreacionMetaPersonal.model",
    "coleccion": "fin_recibos_creacion_metas_personales_v1"
  },
  {
    "modelo": "cicloBorradorPersonal.model",
    "coleccion": "fin_ciclo_borradores_personales_v1"
  },
  {
    "modelo": "imputacionPagoPersonal.model",
    "coleccion": "fin_imputaciones_pagos_personales_v1"
  },
  {
    "modelo": "TransaccionPersonal",
    "coleccion": "fin_transacciones_personales"
  },
  {
    "modelo": "EventoCompensatorioPersonal",
    "coleccion": "fin_eventos_compensatorios_personales_v1"
  },
  {
    "modelo": "decisionProofPersonal.model",
    "coleccion": "decisionproofpersonals"
  },
  {
    "modelo": "eventoV81.model",
    "coleccion": "fin_eventos_v81"
  },
  {
    "modelo": "vinculoHistoricoV81.model",
    "coleccion": "fin_vinculos_historicos_v81"
  },
  {
    "modelo": "retiroDeudaPersonal.model",
    "coleccion": "fin_retiros_deudas_personales_v1"
  },
  {
    "modelo": "retiroCreditoLegacyPersonal.model",
    "coleccion": "fin_ciclo_creditos_legacy_personales_v1"
  },
  {
    "modelo": "correccionPrestamoPersonal.model",
    "coleccion": "fin_correcciones_prestamos_personales_v1"
  },
  {
    "modelo": "reciboAprobacionPersonal.model",
    "coleccion": "fin_recibos_aprobacion_personales_v1"
  },
  {
    "modelo": "reciboCreacionPrestamoPersonal.model",
    "coleccion": "fin_recibos_creacion_prestamos_personales_v1"
  },
  {
    "modelo": "reciboCreacionCuentaPersonal.model",
    "coleccion": "fin_recibos_creacion_cuentas_personales_v1"
  },
  {
    "modelo": "conciliacionCuentaPersonal.model",
    "coleccion": "fin_conciliaciones_cuentas_personales_v1"
  },
  {
    "modelo": "cicloInversionPersonal.model",
    "coleccion": "fin_ciclo_inversiones_personales_v1"
  },
  {
    "modelo": "cicloActivoPersonal.model",
    "coleccion": "fin_ciclo_activos_personales_v1"
  },
  {
    "modelo": "cicloCuentaPersonal.model",
    "coleccion": "fin_ciclo_cuentas_personales_v1"
  },
  {
    "modelo": "reciboCreacionActivoPersonal.model",
    "coleccion": "fin_recibos_creacion_activos_personales_v1"
  },
  {
    "modelo": "reciboCreacionInversionPersonal.model",
    "coleccion": "fin_recibos_creacion_inversiones_personales_v1"
  },
  {
    "modelo": "capturaCopilotPersonal.model",
    "coleccion": "fin_capturas_copilot_personales_v1"
  },
  {
    "modelo": "eventoCalendarioIngresoPersonal.model",
    "coleccion": "fin_eventos_calendario_ingreso_personales_v1"
  },
  {
    "modelo": "calendarioFinanciero.model",
    "coleccion": "fin_calendario_financiero"
  }
].map(x=>Object.freeze(x)));
module.exports={PROTEGIDOS};
