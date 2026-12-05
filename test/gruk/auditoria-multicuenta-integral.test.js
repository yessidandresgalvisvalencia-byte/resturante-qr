"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),cuentaId:"c".repeat(24),periodo:"p",moneda:"COP"};
const a=scope.cuentaId,b="d".repeat(24);
const fuentes={...scope,completo:true,registros:[{...scope,id:"v",origen:"Venta",montoCentavos:"200000",estadoPago:"PAGADO_DECLARADO",referenciaOrigen:{tipo:"restaurante",id:"p1"}}]};
const snap=(cuentaId,id,monto)=>({...scope,cuentaId,completo:true,registros:[{...scope,cuentaId,id,monto,tipo:"ENTRADA",origenTipo:"VENTA",origenId:"v",movimientoOriginalId:null}]});
async function run(snapshots){const r=await ejecutarAuditoriaFinanciera({incluirMulticuenta:true},async()=>({scope,completo:true,fuentes,movimientos:snapshots[0],multicuenta:{cuentas:[a,b],snapshots}}));return r.controles.find(c=>c.control==="AF-C008");}
test("integrated multi-account receipts reconcile without certifying external settlement",async()=>{const r=await run([snap(a,"1",500),snap(b,"2",1500)]);assert.equal(r.estado,"NO_EVALUABLE");assert.deepEqual(r.evidencia.diferencias,[]);assert.equal(r.evidencia.cuentas,2);});
test("integrated multi-account discrepancy preserves one cent",async()=>{const r=await run([snap(a,"1",500),snap(b,"2",1499.99)]);assert.equal(r.evidencia.diferencias[0].diferenciaCentavos,"-1");});
test("integrated multi-account duplicate movement rejected",async()=>{assert.equal((await run([snap(a,"1",500),snap(b,"1",1500)])).codigo,"MOVIMIENTO_INCONSISTENTE");});
test("integrated multi-account missing account rejected",async()=>{assert.equal((await run([snap(a,"1",500)])).codigo,"CUENTAS_INCONSISTENTES");});
