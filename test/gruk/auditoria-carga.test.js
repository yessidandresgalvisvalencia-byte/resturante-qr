"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {performance}=require("node:perf_hooks");
const {entregarAlertasAuditoria}=require("../../core/finanzas/auditoriaSocket.service");
test("synthetic load: 10, 100 and 1000 tenants",{timeout:30000},async t=>{
 const anterior=process.env.JWT_SECRET;process.env.JWT_SECRET="test-only-audit-secret";
 try{
 for(const n of [10,100,1000]){
 const sockets=new Map(),claims=new Map(),alertas=[],emitidas=[],validaciones=new Map();
 for(let i=0;i<n;i++){
 const id="u"+i,empresaId="e"+i,sedeId="s"+i;
 const p={sub:id,empresaId,sedeId,rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:1};
 claims.set(id,p);
 for(let j=0;j<10;j++)alertas.push({clave:empresaId+":"+j,empresaId,sedeId,control:"AF-C003"});
 sockets.set(id,{auth:{usuarioId:id,...p},handshake:{auth:{token:id}},connected:true,timeout(){return {emit(event,a,cb){assert.ok(a.clave.startsWith(empresaId+":"));emitidas.push({empresaId,clave:a.clave});cb(null,{clave:a.clave,recibida:true});}};}});
 }
 const inicio=performance.now(),heap=process.memoryUsage().heapUsed;
 const r=await entregarAlertasAuditoria({of:()=>({sockets})},alertas,{verify:id=>claims.get(id),validate:async p=>{const k=(validaciones.get(p.sub)||0)+1;validaciones.set(p.sub,k);return p.sub!=="u0"||k===1;},maxIntentos:100});
 assert.equal(r.entregas,Math.min(100,(n-1)*10));
 assert.equal(r.clavesConfirmadas.length,r.entregas);
 assert.ok(emitidas.every(x=>x.empresaId!=="e0"));
 const primeraRonda=emitidas.slice(0,Math.min(n-1,100));
 assert.equal(new Set(primeraRonda.map(x=>x.empresaId)).size,primeraRonda.length);
 const duracionMs=performance.now()-inicio;
 const presupuestoMs={10:1000,100:2000,1000:5000}[n];
 assert.ok(duracionMs<=presupuestoMs,"Presupuesto de regresion sintetica excedido: "+n);
 t.diagnostic(JSON.stringify({empresas:n,alertas:alertas.length,emisiones:r.entregas,duracionMs:Math.round(duracionMs),presupuestoMs,variacionHeapBytes:process.memoryUsage().heapUsed-heap}));
 }
 }finally{if(anterior===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=anterior;}
});
