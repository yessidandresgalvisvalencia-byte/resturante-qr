"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),Aud=require("../../modules/finanzas-personales/security/contextoAuditoriaMetaPersonal.service");
const {A,S,u,key,cicloKey,sol,body,entorno,creada,cop}=require("./helpers/metasPersistidasFake");
const G="0".repeat(64),foto=f=>({metas:cop(f.state()),controles:f.controles()});
test("creación adquiere control global antes de cursor de metas/recibo/original y no autoriza gasto",async()=>entorno(async f=>{
 const r=await A.crear(u,key(),sol());assert.equal(r.recibo.afectaCaja,false);assert.equal(r.recibo.autorizaGasto,false);assert.deepEqual(f.controles()[u],{_id:u,revisionCompatibilidad:1,secuencia:0,hashActual:G});assert.ok(f.log.indexOf("actualizar:GLOBAL")<f.log.indexOf("insertar:C"));assert.ok(f.log.indexOf("insertar:C")<f.log.indexOf("insertar:R"));assert.equal(f.state().M.length,1);
}));
test("corregir/retirar/restaurar comparten orden global/meta y replay es solo lectura",async()=>entorno(async f=>{
 const x=await creada(f),originales=cop(f.state().M),recibos=cop(f.state().R);let rev=1;
 for(const tipo of ["CORRECCION","RETIRO","RESTAURACION"]){const m=(await A.listar(u)).metas[0],b=body(m,tipo),k=cicloKey(),l=f.log.length;await S.aplicar(u,x.id,tipo,k,b);const log=f.log.slice(l);assert.ok(log.indexOf("actualizar:GLOBAL")<log.indexOf("actualizar:C"));assert.ok(log.indexOf("actualizar:C")<log.indexOf("insertar:E"));assert.equal(f.controles()[u].revisionCompatibilidad,++rev);const before=foto(f),inicio=f.log.length;assert.equal((await S.aplicar(u,x.id,tipo,k,b)).duplicado,true);await S.consultar(u,k);await S.historial(u,x.id);assert.deepEqual(foto(f),before);assert.ok(f.log.slice(inicio).every(x=>x.startsWith("leer:")));}
 assert.deepEqual(f.state().M,originales);assert.deepEqual(f.state().R,recibos);assert.equal((await A.listar(u)).metas[0].retirada,false);
}));
test("adopción conserva original y usa encabezado financiero existente sin avanzar cadena",async()=>entorno(async f=>{
 const id=new mongoose.Types.ObjectId();f.state().M.push({_id:id,userId:new mongoose.Types.ObjectId(u),nombre:"META LEGADA",objetivo:100000,acumulado:2000,fechaObjetivo:null,estado:"PAUSADA"});const control={_id:u,revisionCompatibilidad:7,secuencia:4,hashActual:"d".repeat(64)};f.control(u,control);const original=cop(f.state().M),m=(await A.listar(u)).metas[0],b={confirmacion:true,confirmacionLegado:true,versionMeta:m.versionMeta,motivo:"Revisión explícita de mi declaración",datos:{nombre:m.nombre,objetivo:100000,acumulado:2000,fechaObjetivo:null,estado:"PAUSADA"}};await S.aplicar(u,String(id),"ADOPCION",cicloKey(),b);assert.deepEqual(f.controles()[u],{...control,revisionCompatibilidad:8});assert.deepEqual(f.state().M,original);assert.equal(f.state().R.length,0);assert.equal((await A.listar(u)).metas[0].legadoAdoptado,true);
}));
test("control global fallido o incoherente no deja cursor/fuentes de meta",async()=>{
 for(const corrupto of [false,true])await entorno(async f=>{const before=foto(f);f.hook((etapa,_s,global)=>{if(etapa!=="actualizar:GLOBAL")return;if(corrupto)global[u].hashActual="invalido";else throw Error("CONTROL_GLOBAL");});await assert.rejects(A.crear(u,key(),sol()));assert.deepEqual(foto(f),before);assert.ok(!f.log.includes("insertar:C"));});
});
test("fallo de control al corregir conserva declaración/eventos y ambos cursores",async()=>entorno(async f=>{
 const x=await creada(f),before=foto(f);f.hook(etapa=>{if(etapa==="actualizar:GLOBAL")throw Error("CONTROL_GLOBAL");});await assert.rejects(S.aplicar(u,x.id,"CORRECCION",cicloKey(),body(x.meta,"CORRECCION")),/CONTROL_GLOBAL/);assert.deepEqual(foto(f),before);
}));
test("fallos de recibo/original/cursor de metas revierten también el control global",async()=>{
 for(const punto of ["insertar:C","insertar:R","insertar:M","actualizar:C"])await entorno(async f=>{const before=foto(f);f.hook(etapa=>{if(etapa===punto)throw Error("PERSISTENCIA");});await assert.rejects(A.crear(u,key(),sol()),/PERSISTENCIA/);assert.deepEqual(foto(f),before);});
});
test("fallo al restaurar conserva retiro y control; confirmar/replay restaura una vez",async()=>entorno(async f=>{
 const x=await creada(f);await S.aplicar(u,x.id,"RETIRO",cicloKey(),body(x.meta,"RETIRO"));const m=(await A.listar(u)).metas[0],b=body(m,"RESTAURACION"),k=cicloKey(),before=foto(f);f.hook(etapa=>{if(etapa==="insertar:E")throw Error("EVENTO");});await assert.rejects(S.aplicar(u,x.id,"RESTAURACION",k,b),/EVENTO/);assert.deepEqual(foto(f),before);f.hook(null);await S.aplicar(u,x.id,"RESTAURACION",k,b);assert.equal(f.controles()[u].revisionCompatibilidad,before.controles[u].revisionCompatibilidad+1);const confirmado=foto(f);await S.aplicar(u,x.id,"RESTAURACION",k,b);assert.deepEqual(foto(f),confirmado);
}));
test("contexto fallido de creación/ciclo precede a todos los escritores",async()=>entorno(async f=>{
 const capturarContexto=()=>{throw Error("AUDITORIA");};let inicio=f.log.length,before=foto(f);await assert.rejects(A.crear(u,key(),sol(),{capturarContexto}),/AUDITORIA/);assert.deepEqual(foto(f),before);assert.ok(!f.log.slice(inicio).some(x=>x.startsWith("insertar:")||x.startsWith("actualizar:")));const x=await creada(f);inicio=f.log.length;before=foto(f);await assert.rejects(S.aplicar(u,x.id,"RETIRO",cicloKey(),body(x.meta,"RETIRO"),{capturarContexto}),/AUDITORIA/);assert.deepEqual(foto(f),before);assert.ok(!f.log.slice(inicio).some(x=>x.startsWith("insertar:")||x.startsWith("actualizar:")));
}));
test("reintento de creación/ciclo confirma una revisión global y una captura por operación",async()=>entorno(async f=>{
 let capturas=0;const opciones={capturarContexto:()=>{capturas++;return Aud.interno(u);}};f.reintentar();await A.crear(u,key(),sol(),opciones);assert.equal(capturas,1);assert.equal(f.controles()[u].revisionCompatibilidad,1);assert.equal(f.state().C[0].revision,1);assert.equal(f.state().M.length,1);const m=(await A.listar(u)).metas[0];f.reintentar();await S.aplicar(u,m.id,"RETIRO",cicloKey(),body(m,"RETIRO"),opciones);assert.equal(capturas,2);assert.equal(f.controles()[u].revisionCompatibilidad,2);assert.equal(f.state().C[0].revision,2);assert.equal(f.state().E.length,1);
}));
test("creación copia ObjectId/cuerpo antes de índices sin ejecutar toJSON",async()=>entorno(async f=>{
 const owner=new mongoose.Types.ObjectId(u),b=sol(),inicial=cop(b);let cambio=false;f.hook(etapa=>{if(etapa!=="indices:R"||cambio)return;cambio=true;owner.id.fill(0);b.nombre="CAMBIADO";b.objetivo=999;});await A.crear(owner,key(),b);assert.deepEqual(f.state().R[0].solicitud,inicial);assert.equal(String(f.state().M[0].userId),u);assert.equal(f.controles()[u].revisionCompatibilidad,1);
}));
test("ciclo captura dueño/ID/datos anidados antes de índices y conserva versión revisada",async()=>entorno(async f=>{
 const x=await creada(f),owner=new mongoose.Types.ObjectId(u),id=new mongoose.Types.ObjectId(x.id),b=body(x.meta,"CORRECCION"),inicial=cop(b);let cambio=false;f.hook(etapa=>{if(etapa!=="indices:E"||cambio)return;cambio=true;owner.id.fill(0);id.id.fill(0);b.datos.nombre="CAMBIADO";b.datos.objetivo=999999;b.versionMeta=G;});await S.aplicar(owner,id,"CORRECCION",cicloKey(),b);assert.deepEqual(f.state().E[0].solicitud,inicial);assert.equal(f.controles()[u].revisionCompatibilidad,2);assert.equal((await A.listar(u)).metas[0].objetivo,150000);
}));
test("accesores y toJSON ejecutables no llegan a validación/índices/escritores",async()=>entorno(async f=>{
 let lecturas=0;const b={};Object.defineProperty(b,"confirmacion",{enumerable:true,get(){lecturas++;return true;}});await assert.rejects(A.crear(u,key(),b));await assert.rejects(S.aplicar(u,"b".repeat(24),"RETIRO",cicloKey(),b));await assert.rejects(A.crear(u,key(),{...sol(),toJSON(){lecturas++;return sol();}}));assert.equal(lecturas,0);assert.equal(f.log.length,0);assert.deepEqual(f.controles(),{});
}));
test("dueño ajeno/versión vieja/nombre repetido/clave cambiada abortan ambos controles",async()=>entorno(async f=>{
 const x=await creada(f),before=foto(f);await assert.rejects(S.aplicar("b".repeat(24),x.id,"RETIRO",cicloKey(),body(x.meta,"RETIRO")),e=>e.statusCode===404);await assert.rejects(S.aplicar(u,x.id,"RETIRO",cicloKey(),{...body(x.meta,"RETIRO"),versionMeta:G}),e=>e.statusCode===409);await assert.rejects(A.crear(u,key(),sol()),e=>e.statusCode===409);const r=f.state().R[0];await assert.rejects(A.crear(u,r.solicitudId,{...sol(),acumulado:0}),e=>e.statusCode===409);assert.deepEqual(foto(f),before);
}));
test("bloquear exige sesión real antes de cursor de metas y captura identidad antes de índices",async()=>entorno(async f=>{
 const owner=new mongoose.Types.ObjectId(u);let cambiado=false;f.hook(etapa=>{if(etapa==="indices:E"&&!cambiado){cambiado=true;owner.id.fill(0);}});const s=await mongoose.startSession();try{await s.withTransaction(async()=>S.bloquear(owner,s));}finally{await s.endSession();}assert.equal(f.controles()[u].revisionCompatibilidad,1);const before=foto(f);for(const session of [{},{inTransaction:()=>false},{inTransaction:()=>1}])await assert.rejects(S.bloquear(u,session));assert.deepEqual(foto(f),before);
}));
