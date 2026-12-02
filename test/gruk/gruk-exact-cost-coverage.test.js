const test = require("node:test");
const assert = require("node:assert/strict");
const {exactCostCoverage} = require("../../core/finance/enterpriseFinancialSummary");
test("unknown historical cost does not become zero profit",()=>{
 const r=exactCostCoverage([{total:100,costoTotal:0},{total:50,costoTotal:20,metadata:{costoCongelado:true}}]);
 assert.equal(r.ventasConCosto,1);
 assert.equal(r.costosConfiables,"20.00");
 assert.equal(r.utilidadBrutaConfiable,null);
});
test("complete coverage preserves cents and negative gross profit",()=>{
 const r=exactCostCoverage([{total:0.1,costoTotal:0.3,metadata:{costoCongelado:true}}]);
 assert.equal(r.utilidadBrutaConfiable,"-0.20");
 assert.equal(r.nominaConciliada,false);
});
test("empty or invalid costs cannot imply verified profit",()=>{
 assert.equal(exactCostCoverage([]).utilidadBrutaConfiable,null);
 assert.throws(()=>exactCostCoverage([{total:10,costoTotal:0.001,metadata:{costoCongelado:true}}]));
});
