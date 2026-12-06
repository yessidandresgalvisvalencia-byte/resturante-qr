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

function validarLote(scope, snapshot) {
  const keys=["empresaId","sedeId","periodo","moneda"];
  if (!scope || !keys.every(k=>typeof scope[k]==="string" && scope[k])) return "SCOPE_INVALIDO";
  if (!snapshot || snapshot.completo!==true || !Array.isArray(snapshot.registros)) return "EVIDENCIA_INSUFICIENTE";
  if (!keys.every(k=>snapshot[k]===scope[k]) || snapshot.registros.some(r=>!r || !keys.every(k=>r[k]===scope[k]) || typeof r.id!=="string" || !r.id)) return "SCOPE_INCONSISTENTE";
  return null;
}
function auditarDuplicados({scope,snapshot}={}) {
  const control="AF-C003", error=validarLote(scope,snapshot);
  if(error) return result(control,error==="EVIDENCIA_INSUFICIENTE"?"NO_EVALUABLE":"ERROR",error);
  const seen=new Map(), hallazgos=[];
  for(const r of snapshot.registros) {
    if(typeof r.origen!=="string" || !r.origen || typeof r.referencia!=="string" || !r.referencia) return result(control,"NO_EVALUABLE","REFERENCIA_INSUFICIENTE");
    const key=JSON.stringify([r.origen,r.referencia]);
    if(seen.has(key)) hallazgos.push({origen:r.origen,referencia:r.referencia,ids:[seen.get(key),r.id]});
    else seen.set(key,r.id);
  }
  return result(control,hallazgos.length?"HALLAZGO":"SATISFACTORIO",hallazgos.length?"REFERENCIA_REPETIDA":"SIN_REFERENCIAS_REPETIDAS",{scope,registros:snapshot.registros.length,hallazgos});
}
// Compare only settled cash receipts with their cash postings, not accrued sales.
function auditarConciliacionCaja({scope,cobros,caja}={}) {
  const control="AF-C002";
  for(const s of [cobros,caja]) {
    const error=validarLote(scope,s);
    if(error) return result(control,error==="EVIDENCIA_INSUFICIENTE"?"NO_EVALUABLE":"ERROR",error);
  }
  const maps=[new Map(),new Map()];
  try {
    for(const [i,s] of [cobros,caja].entries()) for(const r of s.registros) {
      if(r.tipo!=="COBRO_EFECTIVO_LIQUIDADO" || typeof r.referencia!=="string" || !r.referencia) return result(control,"NO_EVALUABLE","CLASIFICACION_INSUFICIENTE");
      if(maps[i].has(r.referencia)) return result(control,"NO_EVALUABLE","REFERENCIA_AMBIGUA");
      const monto=cents(r.monto);
      if(monto<0n) return result(control,"ERROR","IMPORTE_INVALIDO");
      maps[i].set(r.referencia,{id:r.id,monto});
    }
  } catch { return result(control,"ERROR","IMPORTE_INVALIDO"); }
  const hallazgos=[];
  for(const referencia of new Set([...maps[0].keys(),...maps[1].keys()])) {
    const a=maps[0].get(referencia),b=maps[1].get(referencia);
    if(!a || !b || a.monto!==b.monto) hallazgos.push({referencia,cobroId:a?.id??null,cajaId:b?.id??null,diferenciaCentavos:String((a?.monto??0n)-(b?.monto??0n))});
  }
  return result(control,hallazgos.length?"HALLAZGO":"SATISFACTORIO",hallazgos.length?"DIFERENCIA_CAJA":"COBROS_CONCILIADOS",{scope,cobros:cobros.registros.length,caja:caja.registros.length,hallazgos});
}

function auditarSaldo({scope,snapshot}={}) {
  const control="AF-C004",error=validarLote(scope,snapshot);
  if(error) return result(control,error==="EVIDENCIA_INSUFICIENTE"?"NO_EVALUABLE":"ERROR",error);
  if(!scope.cuentaId || snapshot.cuentaId!==scope.cuentaId || snapshot.registros.some(r=>r.cuentaId!==scope.cuentaId)) return result(control,"ERROR","CUENTA_INCONSISTENTE");
  if(snapshot.saldoInicial==null || snapshot.saldoFinal==null) return result(control,"NO_EVALUABLE","SALDOS_INSUFICIENTES");
  try {
    const inicial=cents(snapshot.saldoInicial), declarado=cents(snapshot.saldoFinal);
    let calculado=inicial;
    const ids=new Set();
    for(const r of snapshot.registros) {
      if(ids.has(r.id)) return result(control,"NO_EVALUABLE","MOVIMIENTO_AMBIGUO");
      ids.add(r.id);
      if(!["ENTRADA","SALIDA"].includes(r.tipo)) return result(control,"NO_EVALUABLE","CLASIFICACION_INSUFICIENTE");
      const monto=cents(r.monto);
      if(monto<0n) return result(control,"ERROR","IMPORTE_INVALIDO");
      calculado+=r.tipo==="ENTRADA"?monto:-monto;
    }
    const diferencia=calculado-declarado;
    return result(control,diferencia===0n?"SATISFACTORIO":"HALLAZGO",diferencia===0n?"SALDO_CUADRA":"SALDO_DESCUADRADO",{scope,saldoInicialCentavos:String(inicial),saldoCalculadoCentavos:String(calculado),saldoDeclaradoCentavos:String(declarado),diferenciaCentavos:String(diferencia),movimientos:ids.size,alcance:"CONSISTENCIA_ARITMETICA"});
  } catch {return result(control,"ERROR","IMPORTE_INVALIDO");}
}
module.exports = { auditarLedger, auditarEcuacionContable, auditarDuplicados, auditarConciliacionCaja, auditarSaldo };
