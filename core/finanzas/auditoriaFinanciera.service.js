"use strict";
const { verifyLedgerChain } = require("../ledger/verifyLedger.service");
const { cents } = require("../finanzas/dineroExacto");
const VERSION = "1.0.0";
const integrityErrors = new Set(["LEDGER_SEQUENCE_BROKEN","LEDGER_CHAIN_BROKEN","LEDGER_BALANCE_BROKEN","LEDGER_HASH_BROKEN","LEDGER_HEAD_MISMATCH"]);
function result(control, estado, codigo, evidencia = {}) {
  return { control, version: VERSION, estado, codigo, evidencia };
}
// Internal pure controls only. Callers must obtain authorized, consistent snapshots.
function auditarLedger({ scope, snapshot } = {}) {
  const control = "AF-C001";
  if (!scope || !["empresaId","sedeId","cuentaId"].every(k => typeof scope[k] === "string" && scope[k])) return result(control,"ERROR","SCOPE_INVALIDO");
  if (!snapshot || snapshot.completo !== true || !snapshot.head || !Array.isArray(snapshot.movements)) return result(control,"NO_EVALUABLE","EVIDENCIA_INSUFICIENTE");
  const keys = ["empresaId","sedeId","cuentaId"];
  if (keys.some(k => snapshot.head[k] !== scope[k]) || snapshot.movements.some(row => !row || keys.some(k => row[k] !== scope[k]))) return result(control,"ERROR","SCOPE_INCONSISTENTE");
  try {
    const verified = verifyLedgerChain(snapshot);
    return result(control,"SATISFACTORIO","CADENA_VERIFICADA",{ ...scope, movimientos: verified.movimientos, saldoCentavos: verified.balanceCentavos, hashFinal: verified.lastHash });
  } catch (error) {
    return integrityErrors.has(error.message) ? result(control,"HALLAZGO",error.message,{...scope}) : result(control,"ERROR","VERIFICACION_FALLIDA");
  }
}
function auditarEcuacionContable({ activos, pasivos, patrimonio } = {}) {
  const control = "AF-C005";
  if ([activos,pasivos,patrimonio].some(v => v === undefined || v === null)) return result(control,"NO_EVALUABLE","EVIDENCIA_INSUFICIENTE");
  try {
    const a = cents(activos), p = cents(pasivos), e = cents(patrimonio);
    const diferencia = a-p-e;
    return result(control,diferencia === 0n ? "SATISFACTORIO" : "HALLAZGO",diferencia === 0n ? "ECUACION_CUADRA" : "ECUACION_DESCUADRADA",{activosCentavos:String(a),pasivosCentavos:String(p),patrimonioCentavos:String(e),diferenciaCentavos:String(diferencia),alcance:"SOLO_CONSISTENCIA_ARITMETICA"});
  } catch {
    return result(control,"ERROR","IMPORTE_INVALIDO");
  }
}
module.exports = { auditarLedger, auditarEcuacionContable };
