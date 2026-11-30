"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {filtroTenant}=require("../../intelligence/brain/cerebro.service");
const {ROLES_GRUK}=require("../../core/auth/roleCheck.middleware");
const empresaId="507f1f77bcf86cd799439011",sedeId="507f1f77bcf86cd799439012",foreign="507f1f77bcf86cd799439013";
test("owner without restaurant uses authenticated company",()=>{
 assert.deepEqual(filtroTenant({empresaId,rol:ROLES_GRUK.DUENO},{empresaId:foreign,deletedAt:new Date()}),{empresaId,deletedAt:null});
});
test("site administrator without restaurant cannot override scope",()=>{
 assert.deepEqual(filtroTenant({empresaId,sedeId,rol:ROLES_GRUK.ADMIN_SEDE},{empresaId:foreign,sedeId:foreign}),{empresaId,sedeId,deletedAt:null});
});
test("brain denies missing company, role or site",()=>{
 assert.throws(()=>filtroTenant({rol:ROLES_GRUK.DUENO}),{statusCode:401});
 assert.throws(()=>filtroTenant({empresaId,rol:"UNKNOWN"}),{statusCode:403});
 assert.throws(()=>filtroTenant({empresaId,rol:ROLES_GRUK.ADMIN_SEDE}),{statusCode:403});
});
