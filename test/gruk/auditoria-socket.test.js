"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {entregarAlertasAuditoria}=require("../../core/finanzas/auditoriaSocket.service");
test("entrega financiera restringida a destinatarios autenticados y vigentes",async()=>{
 const anterior=process.env.JWT_SECRET;process.env.JWT_SECRET="test-only-audit-secret";
 try{
 const sockets=[],tokens=new Map();
 function crear(id,overrides={},valido=true){
  const p={sub:id,empresaId:"e1",sedeId:"s1",rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:1,...overrides};
  tokens.set(id,p);
  const eventos=[];
  const s={auth:{usuarioId:id,...p},handshake:{auth:{token:id}},connected:true,emit:(...args)=>eventos.push(args),eventos,valido};
  sockets.push(s);return s;
 }
 const admin=crear("admin"),dueno=crear("dueno",{rol:"DUEÑO"});
 const excluidos=[crear("otraEmpresa",{empresaId:"e2"}),crear("otraSede",{sedeId:"s2"}),crear("empleado",{rol:"EMPLEADO"}),crear("revocado",{},false),crear("sinIdentidad",{identityType:null}),crear("sinSede",{sedeId:null}),crear("vencido"),crear("alterado"),crear("desconectado")];
 excluidos[7].auth.empresaId="e2";excluidos[8].connected=false;
 const io={of:()=>({sockets:new Map(sockets.map(s=>[s.auth.usuarioId,s]))})};
 const alerta={empresaId:"e1",sedeId:"s1",cuentaId:"c1",clave:"k",control:"AF-C003",tipo:"HALLAZGO_FINANCIERO",prioridad:"ALTA",codigo:"DUPLICADO",evidencia:{monto:123}};
 const resultado=await entregarAlertasAuditoria(io,[alerta],{verify:token=>{if(token==="vencido")throw Error("expired");return tokens.get(token);},validate:async p=>sockets.find(s=>s.auth.usuarioId===p.sub).valido});
 assert.equal(resultado.entregas,2);
 for(const s of excluidos)assert.equal(s.eventos.length,0,s.auth.usuarioId);
 for(const s of [admin,dueno])assert.deepEqual(s.eventos,[["gruk:auditoria:alerta",{clave:"k",control:"AF-C003",tipo:"HALLAZGO_FINANCIERO",prioridad:"ALTA",codigo:"DUPLICADO"}]]);
 }finally{if(anterior===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=anterior;}
});
