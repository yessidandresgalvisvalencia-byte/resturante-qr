"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{cuotaEsperadaResumenMes:E}=require("./helpers/imputacionPagoAutorizada"),H=require("../../modules/finanzas-personales/services/homePersonal.service"),P=require("../../modules/finanzas-personales/services/proyeccionMaster90d.service");
for(const [fecha,esperado]of [["2026-12-28T12:00:00Z",100],["2026-12-29T12:00:00Z",100],["2026-12-30T12:00:00Z",0],["2027-01-01T12:00:00Z",100],["2027-02-27T12:00:00Z",0],["2028-02-27T12:00:00Z",100],["2028-02-28T12:00:00Z",0],["2026-12-30T04:59:59Z",100],["2026-12-30T05:00:00Z",0]]){
 test("mes colombiano y horizonte30d distintos: "+fecha,()=>{const corte=new Date(fecha),venc=new Date(+corte+2*86400000),d={direccion:"POR_PAGAR",estado:"ACTIVO",saldoMinor:900,cuotaMinor:200,fechaVencimiento:venc},antes=structuredClone(d);
 assert.equal(E(corte,venc,100),esperado);
 const cuota=H.cuotaDelPeriodo(d,H._fechas.monthStart(corte),H._fechas.nextMonth(corte));assert.equal(cuota?H.saldoCuotaPendienteMinor(d,100):0,esperado);
 const r=P.proyectarVentanas({corte,obligaciones:[{id:"cuota",fecha:venc,montoMinor:100}]});assert.deepEqual(r.map(x=>x.obligacionesConFechaMinor),[100,100,100]);assert.equal(r[0].autorizaGasto,false);assert.deepEqual(d,antes);
 });
}
test("fixture rechaza fechas o montos no verificables",()=>{for(const args of [[new Date("bad"),new Date(),100],[new Date(),null,100],[new Date(),new Date(),0.1],[new Date(),new Date(),-1]])assert.throws(()=>E(...args));});
