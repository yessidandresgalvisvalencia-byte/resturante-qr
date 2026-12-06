"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {crearRotacionDestinatarios}=require("../../core/finanzas/auditoriaSocket.service");
const s=(id,empresaId,rol="ADMIN_SEDE",connected=true)=>({id,connected,auth:{empresaId,rol,identityType:"ADMIN"}});
test("tenant rotation interleaves connections and changes first tenant",()=>{const rotar=crearRotacionDestinatarios(),xs=[s("a1","a"),s("a2","a"),s("b1","b")];assert.deepEqual(rotar(xs).map(x=>x.id),["a1","b1","a2"]);assert.deepEqual(rotar(xs).map(x=>x.id),["b1","a2","a1"]);});
test("rotation excludes disconnected and unauthorized roles",()=>assert.deepEqual(crearRotacionDestinatarios()([s("a","a","EMPLEADO"),s("b","b","ADMIN_SEDE",false),s("c","c")]).map(x=>x.id),["c"]));
