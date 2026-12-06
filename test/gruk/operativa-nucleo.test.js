"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {CATALOG,evaluarOperaciones}=require("../../core/operaciones/auditoriaOperativa.service");
const scope={empresaId:"a".repeat(24),sedeId:"b".repeat(24),desde:"2026-11-01T00:00:00Z",hasta:"2026-12-01T00:00:00Z",corte:"2026-12-01T00:00:00Z"};
const row=(n,v)=>({empresaId:scope.empresaId,sedeId:scope.sedeId,id:n.toString(16).padStart(24,"0"),fecha:"2026-11-15T00:00:00Z",...v});
const snapshot=registros=>({...scope,completo:true,registros});
const fixture=()=>({scope,snapshots:{
 Inventario:snapshot([row(1,{anulado:false,cantidad:0,estado:"agotado"}),row(2,{anulado:false,cantidad:3,estado:"agotado",fechaVencimiento:"2026-11-20T00:00:00Z"}),row(3,{anulado:false,cantidad:5,estado:"vigente"})]),
 MovimientoInventario:snapshot([row(4,{tipo:"salida",motivo:"desperdicio",cantidad:2,stockAnterior:10,stockNuevo:8}),row(5,{tipo:"entrada",motivo:"compra",cantidad:3,stockAnterior:10,stockNuevo:12})]),
 Venta:snapshot([row(6,{estado:"anulada"}),row(7,{estado:"pagada"})]),
 Compra:snapshot([row(8,{estado:"registrada",proveedor:"",numeroDocumento:""}),row(9,{estado:"registrada",proveedor:"Proveedor",numeroDocumento:"A-1"}),row(10,{estado:"anulada"})])
}});
const get=(f,id)=>evaluarOperaciones(f).find(x=>x.control===id);
test("operational catalog has twelve immutable unique controls",()=>{assert.equal(CATALOG.length,12);assert.equal(new Set(CATALOG.map(c=>c.id)).size,12);assert.ok(Object.isFrozen(CATALOG));assert.ok(CATALOG.every(Object.isFrozen));});
test("all eight controls detect registered observations with exact counts",()=>{const r=evaluarOperaciones(fixture());assert.equal(r.length,12);for(const c of r.slice(0,8)){assert.equal(c.estado,"OBSERVACION");assert.equal(c.evidencia.observados,1);}assert.equal(r[6].evidencia.registros,2);});
test("missing and empty evidence never certifies efficiency",()=>{const f=fixture();delete f.snapshots.Venta;f.snapshots.Compra.registros=[];assert.equal(get(f,"AO-C006").estado,"NO_EVALUABLE");assert.equal(get(f,"AO-C007").estado,"NO_EVALUABLE");});
test("foreign company blocks affected controls without leaking identifiers",()=>{const f=fixture();f.snapshots.Inventario.registros[0].empresaId="c".repeat(24);const r=get(f,"AO-C001");assert.equal(r.estado,"ERROR");assert.deepEqual(r.evidencia,{});assert.equal(get(f,"AO-C006").estado,"OBSERVACION");});
test("foreign branch and duplicate rows fail closed",()=>{const f=fixture();f.snapshots.Venta.registros[0].sedeId="c".repeat(24);assert.equal(get(f,"AO-C006").estado,"ERROR");const g=fixture();g.snapshots.Venta.registros.push(g.snapshots.Venta.registros[0]);assert.equal(get(g,"AO-C006").estado,"ERROR");});
test("period is half-open and inventory cut cannot precede period",()=>{const f=fixture();f.snapshots.Venta.registros[0].fecha=scope.hasta;assert.equal(get(f,"AO-C006").codigo,"FECHA_FUERA_ALCANCE");const g=fixture();g.scope={...scope,corte:scope.desde};assert.ok(evaluarOperaciones(g).every(x=>x.estado==="ERROR"));});
test("no stockout observation does not certify physical stock",()=>{const f=fixture();f.snapshots.Inventario.registros=[row(1,{anulado:false,cantidad:1,estado:"vigente"})];const r=get(f,"AO-C001");assert.equal(r.estado,"MEDIDO");assert.equal(r.evidencia.observados,0);assert.match(r.evidencia.alcance,/NO_CONTEO_FISICO/);});
test("fractional movement quantities tolerate floating point noise",()=>{const f=fixture();f.snapshots.MovimientoInventario.registros=[row(1,{tipo:"entrada",motivo:"compra",cantidad:0.2,stockAnterior:0.1,stockNuevo:0.3})];assert.equal(get(f,"AO-C005").estado,"MEDIDO");});
test("invalid numeric values and unknown states are rejected",()=>{const f=fixture();f.snapshots.Inventario.registros[0].cantidad=Infinity;assert.equal(get(f,"AO-C001").estado,"ERROR");f.snapshots.Venta.registros[0].estado="desconocido";assert.equal(get(f,"AO-C006").estado,"ERROR");});
test("large evidence rejected and references bounded",()=>{const f=fixture();f.snapshots.Venta.registros=Array.from({length:51},(_,i)=>row(i,{estado:"anulada"}));const r=get(f,"AO-C006");assert.equal(r.evidencia.observados,51);assert.equal(r.evidencia.ids.length,50);assert.equal(r.evidencia.referenciasTruncadas,true);f.snapshots.Venta.registros=Array.from({length:5001},(_,i)=>row(i,{estado:"anulada"}));assert.equal(get(f,"AO-C006").estado,"ERROR");});

test("exact operational costs and canceled amounts never use floating point sums",()=>{
 const f=fixture();f.snapshots.MovimientoInventario.registros[0].costoUnitario=12.35;f.snapshots.Venta.registros[0].total=10.01;
 assert.equal(get(f,"AO-C009").evidencia.costoParcialCentavos,"2470");assert.equal(get(f,"AO-C011").evidencia.importeAnuladoCentavos,"1001");
 f.snapshots.MovimientoInventario.registros[0].costoUnitario=0.001;assert.equal(get(f,"AO-C009").estado,"NO_EVALUABLE");
});
test("supplier concentration merges declared normalized names without asserting identity",()=>{
 const f=fixture();f.snapshots.Compra.registros=[row(1,{estado:"registrada",proveedor:" A ",total:10}),row(2,{estado:"registrada",proveedor:"a",total:20}),row(3,{estado:"registrada",proveedor:"B",total:10})];
 const r=get(f,"AO-C010");assert.equal(r.estado,"MEDIDO");assert.equal(r.evidencia.proveedoresDeclarados,2);assert.equal(r.evidencia.participacionMayorPuntosBase,7500);
 f.snapshots.Compra.registros[0].proveedor="";assert.equal(get(f,"AO-C010").estado,"NO_EVALUABLE");
});
test("purchase arithmetic detects exact one cent discrepancy and rejects unknown amount",()=>{
 const f=fixture();f.snapshots.Compra.registros=[row(1,{estado:"registrada",subtotal:10.01,impuestos:1.90,total:11.90})];
 assert.equal(get(f,"AO-C012").estado,"OBSERVACION");assert.equal(get(f,"AO-C012").evidencia.tasaPuntosBase,10000);
 f.snapshots.Compra.registros[0].total=11.91;assert.equal(get(f,"AO-C012").estado,"MEDIDO");
 delete f.snapshots.Compra.registros[0].total;assert.equal(get(f,"AO-C012").estado,"NO_EVALUABLE");
});
