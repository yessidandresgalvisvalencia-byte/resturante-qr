"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {crearCoordinacionAuditoria}=require("../../core/finanzas/auditoriaCoordinacion.service");
const empresaId="a".repeat(24);
// In-memory contract double only; not proof of distributed atomicity.
function proveedorSimulado(){
 let actual=null,seq=0,ahora=0;
 return {avanzar(ms){ahora+=ms;},async adquirir(s){if(actual&&actual.hasta>ahora)return null;actual={...s,token:"t"+(++seq),fence:String(seq),hasta:ahora+100};return {...actual};},async ejecutarProtegido(s,l,efecto){if(!actual||actual.token!==l.token||actual.fence!==l.fence||actual.hasta<=ahora||s.empresaId!==actual.empresaId)throw Error("FENCE_OBSOLETO");return efecto();},async liberar(s,l){if(actual?.token===l.token)actual=null;}};
}
test("missing provider fails closed",async()=>{const c=crearCoordinacionAuditoria();assert.deepEqual(await c({empresaId,ejecutar:()=>assert.fail("unexpected execution")}),{estado:"COORDINACION_NO_DISPONIBLE"});});
test("two workers contend and stale worker cannot write or release successor",async()=>{
 const p=proveedorSimulado(),a=crearCoordinacionAuditoria({proveedor:p}),b=crearCoordinacionAuditoria({proveedor:p});
 let efectos=0;
 const r=await a({empresaId,ejecutar:async({protegido})=>{
 assert.deepEqual(await b({empresaId,ejecutar:()=>assert.fail()}),{estado:"OCUPADO"});
 p.avanzar(101);
 await b({empresaId,ejecutar:async({protegido:segundo})=>{await assert.rejects(protegido(()=>efectos++),/FENCE_OBSOLETO/);await segundo(()=>efectos++);}});
 await assert.rejects(protegido(()=>efectos++),/FENCE_OBSOLETO/);
 }});
 assert.equal(r.estado,"COMPLETADO");assert.equal(efectos,1);
});
test("failure releases lease for next worker",async()=>{const p=proveedorSimulado(),c=crearCoordinacionAuditoria({proveedor:p});await assert.rejects(c({empresaId,ejecutar:async()=>{throw Error("interrupcion");}}),/interrupcion/);assert.equal((await c({empresaId,ejecutar:async()=>42})).resultado,42);});
test("invalid scope never reaches provider",async()=>{await assert.rejects(crearCoordinacionAuditoria({proveedor:proveedorSimulado()})({empresaId:"invalid",ejecutar:()=>{}}),/COORDINACION_ENTRADA_INVALIDA/);});
test("malformed lease never executes effects",async()=>{let liberado=false;const p={adquirir:async()=>({empresaId,token:"t",fence:"0",recurso:"AUDITORIA_FINANCIERA"}),ejecutarProtegido:()=>assert.fail(),liberar:async()=>{liberado=true;}};await assert.rejects(crearCoordinacionAuditoria({proveedor:p})({empresaId,ejecutar:()=>assert.fail()}),/COORDINACION_LEASE_INVALIDO/);assert.equal(liberado,true);});
