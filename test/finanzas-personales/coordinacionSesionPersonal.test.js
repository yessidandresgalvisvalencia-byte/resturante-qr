"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{crearCoordinador}=require("../../modules/finanzas-personales/services/coordinacionSesionPersonal.service"),auth={userId:"a".repeat(24),verificado:true},id="cs_00000000-0000-4000-8000-000000000001";
function fixture(){const orden=[],s={inTransaction:()=>true},servicio={autorizar:async()=>{orden.push("autorizar");return{usuarioId:auth.userId,sesionId:id};},cerrar:async()=>{orden.push("cerrar");return{cerrada:true};}},deps={transaccion:async fn=>{orden.push("inicio");try{const r=await fn(s);orden.push("commit");return r;}catch(e){orden.push("rollback");throw e;}},bloquear:async(f,tx)=>{assert.deepEqual(f,{usuarioId:auth.userId,sesionId:id});assert.equal(tx,s);orden.push("guard");},sesiones:tx=>{assert.equal(tx,s);return servicio;}};return{orden,s,servicio,deps,c:crearCoordinador(deps)};}
test("uso bloquea y autoriza antes de acción, siempre en misma transacción",async()=>{const f=fixture(),r=await f.c.usar(auth,id,async x=>{assert.equal(x.sesionMongo,f.s);assert.equal(x.permiso.sesionId,id);f.orden.push("captura");return"recibo";});assert.equal(r,"recibo");assert.deepEqual(f.orden,["inicio","guard","autorizar","captura","commit"]);});
test("cierre usa mismo guard antes de evento",async()=>{const f=fixture();await f.c.cerrar(auth,id,"cierre_clave001",{confirmacion:"CERRAR_SESION"});assert.deepEqual(f.orden,["inicio","guard","cerrar","commit"]);});
for(const punto of ["guard","autorizar","accion"])test("fallo "+punto+" impide confirmar y propaga rollback",async()=>{const f=fixture();if(punto==="guard")f.deps.bloquear=async()=>{throw Error("fallo");};if(punto==="autorizar")f.servicio.autorizar=async()=>{throw Error("fallo");};const c=crearCoordinador(f.deps);await assert.rejects(c.usar(auth,id,async()=>{if(punto==="accion")throw Error("fallo");assert.fail("No debe capturar");}),/fallo/);assert.equal(f.orden.at(-1),"rollback");assert.ok(!f.orden.includes("commit"));});
test("sin dependencias, auth, formato o transacción activa no ejecuta acción",async()=>{assert.throws(()=>crearCoordinador(),{statusCode:503});const f=fixture();await assert.rejects(f.c.usar(null,id,()=>{}),{statusCode:401});await assert.rejects(f.c.usar(auth,{},()=>{}),{statusCode:400});assert.deepEqual(f.orden,[]);f.s.inTransaction=()=>false;await assert.rejects(f.c.usar(auth,id,()=>assert.fail()),{statusCode:503});assert.deepEqual(f.orden,["inicio","rollback"]);});
test("cierre observado rechaza uso posterior antes de captura",async()=>{const f=fixture();let cerrado=false;f.servicio.cerrar=async()=>{cerrado=true;return{cerrada:true};};f.servicio.autorizar=async()=>{if(cerrado)throw Object.assign(Error("cerrada"),{statusCode:409});};await f.c.cerrar(auth,id,"cierre_clave001",{});await assert.rejects(f.c.usar(auth,id,()=>assert.fail()),{statusCode:409});});

test("autorización de otro dueño o sesión no permite acción",async()=>{for(const permiso of [null,{usuarioId:"b".repeat(24),sesionId:id},{usuarioId:auth.userId,sesionId:"otra"}]){const f=fixture();f.servicio.autorizar=async()=>permiso;await assert.rejects(f.c.usar(auth,id,()=>assert.fail()),{statusCode:503});assert.equal(f.orden.at(-1),"rollback");}});

test("auth mutable no cambia propietario entre guard y autorización",async()=>{
 const f=fixture(),entrada={...auth},vistos=[];
 f.deps.bloquear=async guard=>{vistos.push(guard.usuarioId);entrada.userId="b".repeat(24);entrada.verificado=false;};
 f.servicio.autorizar=async a=>{assert.ok(Object.isFrozen(a));vistos.push(a.userId);assert.equal(a.verificado,true);return{usuarioId:a.userId,sesionId:id};};
 const c=crearCoordinador(f.deps);
 await c.usar(entrada,id,async({permiso})=>assert.equal(permiso.usuarioId,auth.userId));
 assert.deepEqual(vistos,[auth.userId,auth.userId]);
});
test("cierre conserva propietario y confirmación capturados antes del await",async()=>{
 const f=fixture(),entrada={...auth},opciones={confirmacion:"CERRAR_SESION"};
 f.deps.bloquear=async()=>{entrada.userId="b".repeat(24);opciones.confirmacion="OTRA";};
 f.servicio.cerrar=async(a,s,key,o)=>{assert.equal(a.userId,auth.userId);assert.equal(o.confirmacion,"CERRAR_SESION");assert.ok(Object.isFrozen(o));return{cerrada:true};};
 assert.deepEqual(await crearCoordinador(f.deps).cerrar(entrada,id,"cierre_clave001",opciones),{cerrada:true});
});
test("auth inválida inicial no se valida por modificación posterior",async()=>{
 const f=fixture(),entrada={userId:auth.userId,verificado:false};
 const promesa=f.c.usar(entrada,id,()=>assert.fail());entrada.verificado=true;
 await assert.rejects(promesa,{statusCode:401});assert.deepEqual(f.orden,[]);
});
