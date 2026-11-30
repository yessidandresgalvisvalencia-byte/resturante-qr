"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const Sede=require("../../models/sede");
const {resolverSedeLaboral}=require("../../core/laboral/tenantLaboral.service");
test("laboral multisector: scope is derived exclusively from authorized site",async t=>{
 const empresaId="507f1f77bcf86cd799439011",sedeId="507f1f77bcf86cd799439012";
 const mock=t.mock.method(Sede,"findOne",query=>({select:()=>({lean:async()=>query.empresaId===empresaId&&query._id===sedeId&&query.restauranteId===null?{_id:sedeId}:null})}));
 await assert.rejects(resolverSedeLaboral({empresaId}),{statusCode:403});
 assert.equal(mock.mock.callCount(),0);
 await assert.rejects(resolverSedeLaboral({empresaId:"507f1f77bcf86cd799439013",sedeId}),{statusCode:403});
 await assert.rejects(resolverSedeLaboral({empresaId,sedeId:"507f1f77bcf86cd799439014"}),{statusCode:403});
 assert.deepEqual(await resolverSedeLaboral({empresaId,sedeId}),{empresaId,sedeId,restaurantId:null});
 assert.deepEqual(mock.mock.calls.at(-1).arguments[0],{_id:sedeId,empresaId,restauranteId:null});
});
