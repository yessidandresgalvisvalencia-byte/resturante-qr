"use strict";
const { createHash } = require("node:crypto");
const Aud=require("../security/contextoAuditoriaRestitucionV81.service");
const CierreAud=require("../security/contextoAuditoriaCierreRestitucionV81.service");
const BaseAud=require("../security/contextoAuditoriaLedgerBaseV81.service");
const auditoria=e=>["INGRESO","GASTO","CORRECCION","ANULACION","CIERRE_BASE"].includes(e?.tipo)?BaseAud:e?.tipo==="CIERRE_RESTITUCION"?CierreAud:Aud;
const GENESIS = "0".repeat(64);
function textoEvento({ id, userId, tipo, montoCentavos, fechaContable, timestamp, corrigeId = null, motivo = null, tipoCorregido = null, version, anulacionHash, confirmacion, auditoriaContexto, auditoriaCompromiso, motivoCierre, solicitudBaseOriginal }) {
  if (typeof id !== "string" || !id || typeof userId !== "string" || !userId) throw new TypeError("Identidad del evento inválida");
  if (!["INGRESO", "GASTO", "CORRECCION", "ANULACION", "RESTAURACION", "CIERRE_RESTITUCION", "CIERRE_BASE"].includes(tipo)) throw new TypeError("Tipo inválido");
  if (typeof montoCentavos !== "bigint" || montoCentavos < 0n || (montoCentavos === 0n && !["CORRECCION", "ANULACION", "RESTAURACION", "CIERRE_RESTITUCION", "CIERRE_BASE"].includes(tipo))) throw new TypeError("Monto inválido");
  if (typeof fechaContable !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fechaContable) || new Date(fechaContable + "T00:00:00Z").toISOString().slice(0, 10) !== fechaContable) throw new TypeError("Fecha contable inválida");
  if (typeof timestamp !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(timestamp) || !Number.isFinite(Date.parse(timestamp))) throw new TypeError("Timestamp inválido");
  if (tipo === "CORRECCION" && !["INGRESO", "GASTO"].includes(tipoCorregido)) throw new TypeError("Tipo corregido inválido");
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("Versión inválida");
  if (["CORRECCION", "ANULACION", "RESTAURACION", "CIERRE_RESTITUCION"].includes(tipo) && (typeof corrigeId !== "string" || !corrigeId || typeof motivo !== "string" || !motivo.trim())) throw new TypeError("Corrección sin referencia o motivo");
  if(tipo!=="CIERRE_BASE"&&solicitudBaseOriginal!==undefined)throw new TypeError("Solicitud base fuera de su cierre");
  const contenido=[id,userId,tipo,montoCentavos.toString(),fechaContable,timestamp,corrigeId,motivo,tipoCorregido,version];
  if(tipo==="CIERRE_BASE"){
    require("./contratoCierreBaseV81.service").validarEvento({id,tipo,montoCentavos,fechaContable,timestamp,corrigeId,motivo,tipoCorregido,confirmacion,anulacionHash,motivoCierre,solicitudBaseOriginal});
    if(auditoriaContexto===undefined&&auditoriaCompromiso===undefined||auditoriaContexto!==undefined&&auditoriaCompromiso!==undefined)throw new TypeError("Cierre base exige evidencia contextual única");
    BaseAud.validar(auditoriaContexto,userId);const enlace=BaseAud.enlace({auditoriaContexto,auditoriaCompromiso});contenido.push(["FP_CIERRE_BASE_V81_V1",solicitudBaseOriginal,true,motivoCierre],["FP_LEDGER_BASE_V81_CTX_V1",enlace.auditoriaCompromiso]);
  }else if(["RESTAURACION","CIERRE_RESTITUCION"].includes(tipo)){
    if(montoCentavos!==0n||tipoCorregido!==null||confirmacion!==true||typeof anulacionHash!=="string"||!/^[a-f0-9]{64}$/.test(anulacionHash))throw new TypeError("Restauración/cierre requiere anulación exacta y confirmación");
    if(tipo==="CIERRE_RESTITUCION"){
      if(typeof motivoCierre!=="string"||motivoCierre!==motivoCierre.trim()||motivoCierre.length<8||motivoCierre.length>240||/[\x00-\x1f\x7f]/.test(motivoCierre)||auditoriaContexto===undefined&&auditoriaCompromiso===undefined)throw new TypeError("Cierre requiere motivo y evidencia contextual");
      contenido.push(["FP_CIERRE_RESTITUCION_V81_V1",anulacionHash,true,motivoCierre]);
    }else{
      if(motivoCierre!==undefined)throw new TypeError("Motivo de cierre fuera de su evento");
      contenido.push(["FP_RESTAURACION_V81_V1",anulacionHash,true]);
    }
    if(auditoriaContexto!==undefined&&auditoriaCompromiso!==undefined)throw new TypeError("No mezclar contexto y compromiso público");
    const A=auditoria({tipo});A.validar(auditoriaContexto,userId);const enlace=A.enlace({auditoriaContexto,auditoriaCompromiso});
    if(enlace.auditoriaCompromiso!==undefined)contenido.push([tipo==="CIERRE_RESTITUCION"?"FP_CIERRE_RESTITUCION_V81_CTX_V1":"FP_RESTAURACION_V81_CTX_V1",enlace.auditoriaCompromiso]);
  }else{
    if(anulacionHash!==undefined||confirmacion!==undefined||motivoCierre!==undefined)throw new TypeError("Datos de restauración fuera de su evento");
    if(auditoriaContexto!==undefined&&auditoriaCompromiso!==undefined)throw new TypeError("No mezclar contexto y compromiso público");
    BaseAud.validar(auditoriaContexto,userId);const enlace=BaseAud.enlace({auditoriaContexto,auditoriaCompromiso});
    if(enlace.auditoriaCompromiso!==undefined)contenido.push(["FP_LEDGER_BASE_V81_CTX_V1",enlace.auditoriaCompromiso]);
  }
  return JSON.stringify(contenido);
}
function calcularHash(hashAnterior, contenido) {
  if (typeof hashAnterior !== "string" || !/^[a-f0-9]{64}$/.test(hashAnterior)) throw new TypeError("Hash anterior inválido");
  return createHash("sha256").update(hashAnterior + ":" + contenido, "utf8").digest("hex");
}
function crearEvento(datos, hashAnterior = GENESIS) {
  const contenido = textoEvento(datos);
  return Object.freeze({ ...datos, hashAnterior, hashActual: calcularHash(hashAnterior, contenido) });
}
function verificarCadena(eventos, hashCabezaEsperado) {
  if (hashCabezaEsperado !== undefined && (typeof hashCabezaEsperado !== "string" || !/^[a-f0-9]{64}$/.test(hashCabezaEsperado))) throw new TypeError("Hash de referencia inválido");
  if (!Array.isArray(eventos)) throw new TypeError("La cadena debe ser una lista");
  // Sin eventos no hay evidencia de integridad: no dar un falso positivo.
  if (eventos.length === 0) return false;
  let anterior = GENESIS, version = 0, usuario = null;
  try {
    for (const e of eventos) {
      if (!e || (usuario !== null && e.userId !== usuario)) return false;
      usuario = e.userId;
      if (e.version !== ++version || e.hashAnterior !== anterior || e.hashActual !== calcularHash(anterior, textoEvento(e))) return false;
      anterior = e.hashActual;
    }
    return hashCabezaEsperado === undefined || anterior === hashCabezaEsperado;
  } catch (_) {
    return false;
  }
}
function eventoDesdeDocumentoV81(e){
  require("./formatoLedgerV81.service").exigirEvento(e);
  auditoria(e).validarDocumento(e,String(e?.usuarioId));
  if(typeof e?.montoCentavos!=="string"||!/^\d+$/.test(e.montoCentavos))throw new TypeError("Monto persistido V81 no verificable");
  return {id:e.eventId,userId:String(e.usuarioId),version:e.version,tipo:e.tipo,montoCentavos:BigInt(e.montoCentavos),fechaContable:e.fechaContable,timestamp:e.timestamp,corrigeId:e.corrigeId,motivo:e.motivo,tipoCorregido:e.tipoCorregido,hashAnterior:e.hashAnterior,hashActual:e.hashActual,...(e.anulacionHash===undefined?{}:{anulacionHash:e.anulacionHash}),...(e.confirmacion===undefined?{}:{confirmacion:e.confirmacion}),...(e.motivoCierre===undefined?{}:{motivoCierre:e.motivoCierre}),...(e.solicitudBaseOriginal===undefined?{}:{solicitudBaseOriginal:e.solicitudBaseOriginal}),...(e.auditoriaContexto===undefined?{}:{auditoriaContexto:e.auditoriaContexto})};
}
module.exports = { GENESIS, crearEvento, verificarCadena, eventoDesdeDocumentoV81 };
