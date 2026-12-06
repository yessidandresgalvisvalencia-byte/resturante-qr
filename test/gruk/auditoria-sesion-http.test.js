"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const express=require("express"),jwt=require("jsonwebtoken");
const Admin=require("../../models/admin");
test("financial audit HTTP route rejects revoked, expired, legacy and unauthorized sessions",async()=>{
 const previo=process.env.JWT_SECRET;
 const secret="test-only-audit-session-secret-not-for-production";
 process.env.JWT_SECRET=secret;
 const original=Admin.findById;
 Admin.findById=()=>({select:()=>({lean:async()=>({tokenVersion:2})})});
 const app=express();app.use("/api/cerebro",require("../../routes/cerebro"));
 const server=app.listen(0,"127.0.0.1");
 try{
 await new Promise((resolve,reject)=>{server.once("listening",resolve);server.once("error",reject);});
 const url="http://127.0.0.1:"+server.address().port+"/api/cerebro/auditoria/financiera";
 const base={sub:"a".repeat(24),empresaId:"b".repeat(24),sedeId:"c".repeat(24),rol:"ADMIN_SEDE",identityType:"ADMIN",tokenVersion:2};
 const firmar=(p,clave=secret)=>jwt.sign(p,clave,{algorithm:"HS256"});
 const legacy={...base};delete legacy.identityType;
 const casos=[[null,401],[firmar({...base,tokenVersion:1}),401],[firmar({...base,exp:1}),401],[firmar(base,"wrong-test-secret"),401],[firmar(legacy),401],[firmar({...base,rol:"EMPLEADO"}),403],[firmar(base),400]];
 for(const [token,status] of casos){
 const r=await fetch(url,{headers:token?{Authorization:"Bearer "+token}:{}});
 assert.equal(r.status,status);const body=await r.json();assert.equal(body.ok,false);assert.equal(body.informe,undefined);
 }
 }finally{Admin.findById=original;if(previo===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previo;await new Promise(resolve=>server.close(resolve));}
});
