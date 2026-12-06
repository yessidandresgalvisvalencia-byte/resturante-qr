"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {politicaOperativa,permiteOperativa,iniciarAutoOperativa}=require("../../core/operaciones/auditoriaOperativaActivacion.service");
const a="a".repeat(24),b="b".repeat(24),c="c".repeat(24);
const env={NODE_ENV:"production",GRUK_OPERATIVA_RELEASE:"true",GRUK_OPERATIVA_EMPRESAS:a+","+b,GRUK_AUDITORIA_OPERATIVA_API:"true",GRUK_OPERATIVE_EVENTS_ENABLED:"true",GRUK_AUDITORIA_OPERATIVA_AUTO:"true"};
test("operational production denies activation by default and requires explicit release and scope",()=>{
 for(const nivel of ["API","AUTO","EVENTOS"]){
  assert.equal(permiteOperativa(nivel,a,{NODE_ENV:"production"}),false);
  assert.equal(permiteOperativa(nivel,a,{...env,GRUK_OPERATIVA_RELEASE:"false"}),false);
  assert.equal(permiteOperativa(nivel,c,env),false);
  assert.equal(permiteOperativa(nivel,a,env),true);
  assert.equal(permiteOperativa(nivel,b,env),true);
  for(const invalid of ["","*",a+","+a,a+",",a+", "+b,a.toUpperCase(),Array.from({length:101},(_,i)=>i.toString(16).padStart(24,"0")).join(",")])assert.equal(permiteOperativa(nivel,a,{...env,GRUK_OPERATIVA_EMPRESAS:invalid}),false);
 }
 assert.equal(iniciarAutoOperativa({NODE_ENV:"production"}),false);
 assert.equal(iniciarAutoOperativa(env),true);
 assert.equal(permiteOperativa("constructor",a,env),false);
 assert.equal(permiteOperativa(["API"],a,env),false);
 assert.equal(permiteOperativa("API",null,env),false);
});
test("operational activation isolates levels and emergency denies everything",()=>{
 for(const nivel of ["API","AUTO","EVENTOS"])assert.equal(permiteOperativa(nivel,a,{...env,GRUK_OPERATIVA_EMERGENCIA:"true"}),false);
 assert.equal(iniciarAutoOperativa({...env,GRUK_OPERATIVA_EMERGENCIA:"true"}),false);
 const lectura={...env,GRUK_AUDITORIA_OPERATIVA_AUTO:"false",GRUK_OPERATIVE_EVENTS_ENABLED:"false"};
 assert.equal(permiteOperativa("API",a,lectura),true);
 assert.equal(permiteOperativa("AUTO",a,lectura),false);
 assert.equal(permiteOperativa("EVENTOS",a,lectura),false);
 const sinApi={...env,GRUK_AUDITORIA_OPERATIVA_API:"false"};
 assert.equal(iniciarAutoOperativa(sinApi),false);
 assert.equal(permiteOperativa("AUTO",a,sinApi),false);
 assert.equal(permiteOperativa("EVENTOS",a,sinApi),true);
 assert.ok(Object.isFrozen(politicaOperativa(env).empresas));
});
test("operational staging preserves explicit opt in and emergency override",()=>{
 const staging={...env,NODE_ENV:"test",GRUK_OPERATIVA_RELEASE:"false",GRUK_OPERATIVA_EMPRESAS:""};
 assert.equal(permiteOperativa("AUTO",c,staging),true);
 assert.equal(iniciarAutoOperativa(staging),true);
 assert.equal(iniciarAutoOperativa({...staging,GRUK_OPERATIVA_EMERGENCIA:"true"}),false);
 assert.equal(permiteOperativa("API",a,{NODE_ENV:"test"}),false);
});

test("enterprise rollout requires explicit mode, release and valid tenant scope; emergency wins",()=>{
 const global={...env,GRUK_OPERATIVA_EMPRESAS:"",GRUK_OPERATIVA_ALCANCE:"EMPRESARIAL"};
 assert.equal(iniciarAutoOperativa(global),true);
 for(const nivel of ["API","AUTO","EVENTOS"]){
  assert.equal(permiteOperativa(nivel,c,global),true);
  assert.equal(permiteOperativa(nivel,"*",global),false);
  assert.equal(permiteOperativa(nivel,c,{...global,GRUK_OPERATIVA_RELEASE:"false"}),false);
  assert.equal(permiteOperativa(nivel,c,{...global,GRUK_OPERATIVA_EMERGENCIA:"true"}),false);
  assert.equal(permiteOperativa(nivel,c,{...global,GRUK_OPERATIVA_EMPRESAS:"*"}),false);
  assert.equal(permiteOperativa(nivel,c,{...global,GRUK_OPERATIVA_EMPRESAS:a}),false);
 }
});
