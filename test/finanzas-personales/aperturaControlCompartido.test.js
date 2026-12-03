"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose");
const root="../../modules/finanzas-personales/",S=require(root+"services/creacionCuentaRecuperablePersonal.service"),P=require(root+"services/patrimonioPersonal.service"),A=require(root+"security/contextoAuditoriaCuentaPersonal.service");
const C=require(root+"models/cuentaFinanciera.model"),R=require(root+"models/reciboCreacionCuentaPersonal.model"),O=require(root+"models/outboxPersonal.model"),T=require(root+"models/TransaccionPersonal"),Cursor=require(root+"models/CursorCompensacionPersonal");
const {copiarSolicitudCaja}=require(root+"services/copiaSolicitudCajaPersonal.service"),u="a".repeat(24),otro="b".repeat(24),key="cuenta_prueba_1234",GENESIS="0".repeat(64);
const copy=x=>copiarSolicitudCaja(null,{x}).input.x;
const solicitud=(v=true)=>({confirmacion:true,nombre:" Caja de ensayo ",tipo:"EFECTIVO",institucion:"",moneda:"COP",saldoMinor:1000,saldoVerificado:v,fechaSaldo:"2026-01-01T00:00:00.000Z"});
async function entorno(fn){
 const antes=[],poner=(obj,k,v)=>{antes.push([obj,k,obj[k]]);obj[k]=v;};let state={cuentas:[],recibos:[],outbox:[],control:null},activa=false,aperturas=0,cierres=0,intentos=0;const calls=[],flags={};
 const session={inTransaction:()=>activa,async withTransaction(cb,opts){assert.equal(opts.readConcern.level,"snapshot");assert.equal(opts.readPreference,"primary");if(opts.writeConcern)assert.equal(opts.writeConcern.w,"majority");const saved=copy(state);activa=true;try{intentos++;await cb();if(flags.retry){flags.retry=false;state=copy(saved);intentos++;await cb();}}catch(e){state=saved;throw e;}finally{activa=false;}},async endSession(){cierres++;}};
 const coincide=(row,f)=>Object.entries(f).every(([k,v])=>String(row[k])===String(v));
 const q=fn=>({session(s){assert.equal(s,session);return this;},select(){return this;},limit(){return this;},maxTimeMS(){return this;},lean:async()=>copy(fn())});
 poner(mongoose,"startSession",async()=>{aperturas++;await flags.alAbrir?.();return session;});
 poner(R.collection,"indexes",async()=>{await flags.alIndices?.();if(flags.indices)throw Error("INDICES");return[["usuarioId","solicitudId"],["usuarioId","cuentaId"],["usuarioId","nombreClave"]].map(keys=>({key:Object.fromEntries(keys.map(k=>[k,1])),unique:true}));});
 poner(R,"findOne",f=>q(()=>{calls.push("buscarRecibo");return state.recibos.find(r=>coincide(r,f))||null;}));
 poner(C,"find",f=>q(()=>state.cuentas.filter(c=>coincide(c,f))));
 poner(T.collection,"findOne",async(f,opts)=>{assert.equal(opts.session,session);assert.equal(String(f.usuarioId),u);return flags.huerfano?{_id:otro}:null;});
 poner(Cursor,"findOneAndUpdate",async(f,op,opts)=>{calls.push("control");assert.equal(f._id,u);assert.equal(opts.session,session);assert.equal(session.inTransaction(),true);if(flags.control)throw Error("CONTROL");state.control=state.control||{_id:u,revisionCompatibilidad:0,secuencia:0,hashActual:GENESIS};state.control.revisionCompatibilidad+=op.$inc.revisionCompatibilidad;return flags.controlInvalido?{...copy(state.control),hashActual:"invalido"}:copy(state.control);});
 for(const [model,key] of [[C,"cuentas"],[O,"outbox"],[R,"recibos"]])poner(model,"create",async(rows,opts)=>{assert.equal(opts.session,session);calls.push(key);if(flags[key])throw Error(key.toUpperCase());const docs=rows.map(r=>({_id:new mongoose.Types.ObjectId(),...copy(r)}));state[key].push(...docs);return copy(docs);});
 for(const [model,key] of [[C,"cuentas"],[O,"outbox"]])poner(model.collection,"findOne",async(f,opts)=>{assert.equal(opts.session,session);calls.push("raw_"+key);if(flags["ausente_"+key])return null;return copy(state[key].find(r=>coincide(r,f))||null);});
 const f={flags,calls,estado:()=>copy(state),cuenta:()=>state.cuentas[0],recibo:()=>state.recibos[0],outbox:()=>state.outbox[0],session,control:v=>{state.control=v;},agregarCuenta:v=>state.cuentas.push(v),aperturas:()=>aperturas,cierres:()=>cierres,intentos:()=>intentos};
 try{await fn(f);}finally{for(const [obj,k,v]of antes.reverse())obj[k]=v;}
}
test("apertura verificada toma control antes de cuenta/Outbox/recibo sin fabricar movimiento",async()=>entorno(async f=>{
 const r=await S.crear(u,key,solicitud());assert.equal(r.duplicado,false);assert.equal(r.cuenta.saldoMinor,1000);assert.equal(r.cuenta.saldoAnclaMinor,1000);assert.equal(f.estado().recibos.length,1);assert.equal(f.estado().outbox.length,1);assert.deepEqual(f.estado().control,{_id:u,revisionCompatibilidad:1,secuencia:0,hashActual:GENESIS});assert.ok(f.calls.indexOf("control")<f.calls.indexOf("cuentas"));assert.ok(f.calls.indexOf("cuentas")<f.calls.indexOf("outbox"));assert.ok(f.calls.indexOf("outbox")<f.calls.indexOf("recibos"));assert.equal(f.cierres(),1);S.verificar(f.recibo());
}));
test("cuenta sin verificar y apertura en cero también coordinan sin inventar ancla",async()=>{
 for(const v of [false,true])await entorno(async f=>{const r=await S.crear(u,key,{...solicitud(v),saldoMinor:0});assert.equal(r.cuenta.saldoMinor,0);assert.equal(r.cuenta.saldoAnclaMinor,v?0:null);assert.equal(r.cuenta.requiereReconciliacion,!v);assert.equal(f.estado().outbox.length,v?1:0);assert.equal(f.estado().control.revisionCompatibilidad,1);});
});
test("replay y GET mantienen control/caja posteriores y no recapturan auditoría",async()=>entorno(async f=>{
 let captures=0;const s=solicitud();await S.crear(u,key,s,{capturarContexto:()=>{captures++;return A.interno(u);}});f.cuenta().saldoMinor=1500;const before=f.estado();const r=await S.crear(u,key,s,{capturarContexto:()=>{throw Error("NO_RECAPTURAR");}});assert.equal(r.duplicado,true);assert.equal(r.cuenta.saldoMinor,1000);assert.equal((await S.consultar(u,key)).confirmado,true);assert.deepEqual(f.estado(),before);assert.equal(captures,1);assert.equal(f.calls.filter(x=>x==="control").length,1);
}));
test("control, encabezado inválido, INSERT o fuente ausente revierten toda apertura",async()=>{
 for(const flag of ["control","controlInvalido","cuentas","outbox","recibos","ausente_cuentas","ausente_outbox"])await entorno(async f=>{const before=f.estado();f.flags[flag]=true;await assert.rejects(S.crear(u,key,solicitud()));assert.deepEqual(f.estado(),before);assert.equal(f.cierres(),1);});
});
test("retry de apertura deja una cuenta/evento/recibo/revisión y una sola captura",async()=>entorno(async f=>{
 f.flags.retry=true;let captures=0;await S.crear(u,key,solicitud(),{capturarContexto:()=>{captures++;return A.interno(u);}});assert.equal(f.intentos(),2);assert.equal(captures,1);assert.equal(f.estado().cuentas.length,1);assert.equal(f.estado().outbox.length,1);assert.equal(f.estado().recibos.length,1);assert.equal(f.estado().control.revisionCompatibilidad,1);
}));
test("apertura captura dueño, clave y cuerpo antes de índices y sesión",async()=>{
 for(const pausa of ["alIndices","alAbrir"])await entorno(async f=>{const owner=new mongoose.Types.ObjectId(u),s=solicitud();let cambiado=false;f.flags[pausa]=()=>{if(cambiado)return;cambiado=true;owner.id.fill(0);s.saldoMinor=9999;s.saldoVerificado=false;s.nombre="OTRA";s.fechaSaldo="2099-01-01T00:00:00.000Z";};const r=await S.crear(owner,key,s);assert.equal(String(r.cuenta.usuarioId),u);assert.equal(r.cuenta.saldoMinor,1000);assert.equal(r.cuenta.nombre,"CAJA DE ENSAYO");assert.equal(r.cuenta.saldoAnclaEn,"2026-01-01T00:00:00.000Z");assert.equal(f.recibo().solicitud.saldoVerificado,true);assert.equal(f.recibo().solicitudId,key);});
});
test("GET captura dueño antes de índices sin convertir otra identidad en propietaria",async()=>entorno(async f=>{
 await S.crear(u,key,solicitud());const owner=new mongoose.Types.ObjectId(u),before=f.estado();f.flags.alIndices=()=>owner.id.fill(0);assert.equal((await S.consultar(owner,key)).confirmado,true);assert.deepEqual(f.estado(),before);await assert.rejects(S.consultar(otro,key),e=>e.statusCode===404);
}));
test("solicitud cambiada, nombre duplicado y movimiento huérfano no escriben control",async()=>entorno(async f=>{
 const s=solicitud();await S.crear(u,key,s);const before=f.estado();await assert.rejects(S.crear(u,key,{...s,saldoMinor:1001}),/otros datos/);await assert.rejects(S.crear(u,"cuenta_prueba_5678",s),/nombre/);f.flags.huerfano=true;await assert.rejects(S.crear(u,"cuenta_prueba_9999",{...s,nombre:"OTRA"}),/movimientos sin cuenta/);assert.deepEqual(f.estado(),before);assert.equal(f.calls.filter(x=>x==="control").length,1);
}));
test("índices ausentes y contexto fallido no dejan control ni fuentes",async()=>{
 for(const flag of ["indices","auditoria"])await entorno(async f=>{const before=f.estado();if(flag==="indices")f.flags.indices=true;await assert.rejects(S.crear(u,key,solicitud(),{capturarContexto:()=>{throw Error("AUDITORIA");}}));assert.deepEqual(f.estado(),before);assert.ok(!f.calls.includes("control"));});
});
test("encabezado financiero existente se conserva; solo avanza revisión mutable",async()=>entorno(async f=>{
 const control={_id:u,revisionCompatibilidad:8,secuencia:5,hashActual:"d".repeat(64)};f.control(control);await S.crear(u,key,solicitud());assert.deepEqual(f.estado().control,{...control,revisionCompatibilidad:9});
}));
test("recibo o fuente de apertura manipulados no confirman replay ni GET",async()=>{
 for(const tipo of ["recibo","evento","ausente_cuentas"])await entorno(async f=>{await S.crear(u,key,solicitud());if(tipo==="recibo")f.recibo().original.saldoMinor=123;else if(tipo==="evento")f.outbox().payload.saldoMinor=123;else f.flags.ausente_cuentas=true;const before=f.estado();await assert.rejects(S.crear(u,key,solicitud()));await assert.rejects(S.consultar(u,key));assert.deepEqual(f.estado(),before);assert.equal(f.calls.filter(x=>x==="control").length,1);});
});
test("apertura rechaza dueño del payload, importes inválidos y accesores antes de I/O",async()=>entorno(async f=>{
 for(const change of [{usuarioId:otro},{saldoMinor:-1},{saldoMinor:0.1},{saldoMinor:"1000"},{confirmacion:false}])await assert.rejects(S.crear(u,key,{...solicitud(),...change}));let leido=0;const s={};Object.defineProperty(s,"saldoMinor",{enumerable:true,get(){leido++;return 1000;}});await assert.rejects(S.crear(u,key,s));assert.equal(leido,0);assert.equal(f.aperturas(),0);assert.equal(f.calls.length,0);
}));
test("entrada heredada sin clave/confirmación falla sin leer payload ni escribir cuentas",async()=>entorno(async f=>{
 let leido=0;const s={};Object.defineProperty(s,"saldoMinor",{get(){leido++;return 1000;}});await assert.rejects(P.crearCuenta(u,s),e=>e.statusCode===409&&/recuperable/.test(e.message));assert.equal(leido,0);assert.equal(f.aperturas(),0);assert.equal(f.calls.length,0);assert.equal(f.estado().cuentas.length,0);
}));
test("quinientas cuentas bloquean la siguiente sin crear una cuenta fuera de capacidad",async()=>entorno(async f=>{
 for(let i=0;i<500;i++)f.agregarCuenta({_id:new mongoose.Types.ObjectId(),usuarioId:u,nombre:"CUENTA "+i,saldoMinor:0});const before=f.estado();await assert.rejects(S.crear(u,key,solicitud()),e=>e.statusCode===503);assert.deepEqual(f.estado(),before);assert.ok(!f.calls.includes("control"));
}));
