"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),mongoose=require("mongoose");
const base="../../modules/finanzas-personales/",S=require(base+"services/flujoCajaPersonal.service"),{copiarSolicitudCaja:copiar}=require(base+"services/copiaSolicitudCajaPersonal.service"),T=require(base+"models/TransaccionPersonal"),C=require(base+"models/cuentaFinanciera.model"),O=require(base+"models/outboxPersonal.model"),Enc=require(base+"security/fieldEncryption.service");
const u="507f1f77bcf86cd799439011",fecha="2026-01-02T12:00:00.000Z";
const solicitud=()=>({tipo:"GASTO",montoMinor:100,externalId:"caja_solicitud_prueba",cuenta:"BANCO",medioPago:"TRANSFERENCIA",fecha:new Date(fecha),concepto:"Mercado",categoria:"Hogar"});
async function entorno(fn,{alIndice=()=>{},alSesion=()=>{},reintentar=false,falloLock=false,controlInicial=null}={}){
 const guardados=[],restaurar=(obj,k,v)=>{const previo=obj[k];guardados.push(()=>obj[k]=previo);obj[k]=v;};
 const vars=["PERSONAL_IDEMPOTENCY_SECRET","PERSONAL_DATA_KEY"],prev=vars.map(k=>process.env[k]);process.env.PERSONAL_IDEMPOTENCY_SECRET="solo-prueba-snapshot";process.env.PERSONAL_DATA_KEY=Buffer.alloc(32,3).toString("base64");
 let state={saldo:1000,tx:[],outbox:[]},sesiones=0,cierres=0,indices=0,control=controlInicial&&{...controlInicial},activa=false;const orden=[];
 const clon=x=>copiar(u,{x}).input.x;
 restaurar(mongoose,"startSession",async()=>{sesiones++;await alSesion();return{inTransaction:()=>activa,async withTransaction(cb){const antes=clon(state),controlAntes=control&&{...control};activa=true;try{if(reintentar){await cb();state=clon(antes);control=controlAntes&&{...controlAntes};}return await cb();}catch(e){state=antes;control=controlAntes;throw e;}finally{activa=false;}},async endSession(){cierres++;}};});
 restaurar(require(base+"models/CursorCompensacionPersonal"),"findOneAndUpdate",async(f,op,o)=>{orden.push("control");assert.equal(f._id,u);assert.equal(o.session.inTransaction(),true);assert.deepEqual(op.$inc,{revisionCompatibilidad:1});control=control||{_id:u,revisionCompatibilidad:0,secuencia:0,hashActual:"0".repeat(64)};control.revisionCompatibilidad++;return falloLock?null:{...control};});
 restaurar(T.collection,"indexes",async()=>{indices++;await alIndice();return[{key:{usuarioId:1,externalIdHash:1},unique:true,partialFilterExpression:{externalIdHash:{$type:"string"}}}];});
 const query=value=>({session(){return this;},select(){return this;},lean:async()=>value,then:(ok,no)=>Promise.resolve(value).then(ok,no)});
 restaurar(C,"findOne",f=>{orden.push("leerCuenta");assert.equal(String(f.usuarioId),u);assert.equal(f.nombre,"BANCO");return query({_id:new mongoose.Types.ObjectId(),saldoMinor:state.saldo});});
 restaurar(T,"create",async xs=>{orden.push("INSERT");if(xs.some(x=>x.externalIdHash&&state.tx.some(t=>t.externalIdHash===x.externalIdHash)))throw Object.assign(Error("duplicado"),{code:11000});const docs=xs.map(x=>new T(x).toObject({transform:false}));state.tx.push(...docs);return docs;});
 restaurar(O,"create",async xs=>{orden.push("outbox");const docs=xs.map(x=>({...x,_id:new mongoose.Types.ObjectId()}));state.outbox.push(...docs);return docs;});
 restaurar(C,"findOneAndUpdate",async(f,op)=>{assert.equal(String(f.usuarioId),u);if(state.saldo<f.saldoMinor.$gte||state.saldo>f.saldoMinor.$lte)return null;state.saldo+=op.$inc.saldoMinor;return{saldoMinor:state.saldo};});
 restaurar(O,"findOneAndUpdate",async()=>null);
 restaurar(T,"findOne",f=>{assert.equal(String(f.usuarioId),u);assert.equal(f.externalIdHash,crypto.createHmac("sha256",process.env.PERSONAL_IDEMPOTENCY_SECRET).update(u+":caja_solicitud_prueba").digest("hex"));const doc=state.tx.find(x=>x.externalIdHash===f.externalIdHash);return query(doc||null);});
 try{await fn({state:()=>state,cursor:()=>control&&{...control},orden,counts:()=>({sesiones,cierres,indices})});}finally{for(const f of guardados.reverse())f();vars.forEach((k,i)=>{if(prev[i]===undefined)delete process.env[k];else process.env[k]=prev[i];});}
}
test("copia conserva tipos, separa referencias y no contamina prototipos",()=>{
 const owner=new mongoose.Types.ObjectId(u),id=new mongoose.Types.ObjectId(),raw=solicitud();raw.meta={fecha:new Date(fecha),id,buffer:Buffer.from("abc"),lista:[true,null,undefined,1.5]};raw.meta.dato=JSON.parse('{"__proto__":{"seguro":true}}');
 const c=copiar(owner,raw,id);raw.fecha.setFullYear(2030);raw.meta.buffer.fill(0);owner.id=Buffer.alloc(12);id.id=Buffer.alloc(12);
 assert.equal(String(c.usuarioId),u);assert.equal(c.input.fecha.toISOString(),fecha);assert.equal(c.input.meta.buffer.toString(),"abc");assert.notEqual(String(c.idMovimiento),String(id));assert.equal(c.input.meta.dato.__proto__.seguro,true);assert.equal({}.seguro,undefined);assert.equal(c.input.meta.lista[3],1.5);
});
test("copia rechaza ciclos, accesores, tipos no soportados y fechas inválidas sin invocar código",()=>{
 let calls=0;const getter={get montoMinor(){calls++;return 100;}},ciclo={};ciclo.self=ciclo;
 for(const x of [getter,ciclo,{x:()=>{}},{x:1n},{x:Symbol("x")},{x:Infinity},{x:new Date(NaN)},{x:new Map()},{[Symbol("x")]:1}])assert.throws(()=>copiar(u,x),e=>e.statusCode===400&&!e.message.includes("secreto"));assert.equal(calls,0);
 const falso=Object.create(mongoose.Types.ObjectId.prototype);Object.defineProperty(falso,"i0",{get(){calls++;return 0;}});assert.throws(()=>copiar(falso,solicitud()),e=>e.statusCode===400);assert.equal(calls,0);
});
test("copia acota bytes UTF8, profundidad y cantidad antes de persistir",()=>{
 for(const x of [{x:"á".repeat(600000)},{x:Buffer.alloc(1048577)},{x:Array(10001).fill(1)},Array.from({length:22}).reduce(a=>({x:a}),{})])assert.throws(()=>copiar(u,x),e=>e.statusCode===400);
 assert.equal(copiar(u,{x:"a".repeat(100000)}).input.x.length,100000);
});
test("registro conserva monto, fecha, identidad, clave y metadatos ante mutación durante índices",async()=>{
 const raw=solicitud(),owner=new mongoose.Types.ObjectId(u);raw.metadatosSensibles={nota:"original",lista:[1,2]};
 await entorno(async f=>{const tx=await S.registrarTransaccion(owner,raw);assert.equal(tx.montoMinor,100);assert.equal(tx.tipo,"GASTO");assert.equal(String(tx.usuarioId),u);assert.equal(tx.fecha.toISOString(),fecha);assert.equal(tx.cuenta,"BANCO");assert.equal(f.state().saldo,900);assert.equal(tx.externalIdHash,crypto.createHmac("sha256",process.env.PERSONAL_IDEMPOTENCY_SECRET).update(u+":caja_solicitud_prueba").digest("hex"));assert.deepEqual(Enc.decryptObject({...tx.metadatosCifrados,keyVersion:tx.keyVersion},{aad:u}),{nota:"original",lista:[1,2]});assert.equal(f.state().outbox[0].payload.montoMinor,100);assert.deepEqual(f.counts(),{sesiones:1,cierres:1,indices:1});},{alIndice(){raw.montoMinor=-7;raw.tipo="INGRESO";raw.externalId="otra";raw.cuenta="OTRA";raw.fecha.setFullYear(2030);raw.metadatosSensibles.nota="alterada";raw.metadatosSensibles.lista.push(3);owner.id=Buffer.alloc(12);}});
});
test("ingreso y reintento transaccional conservan una sola aplicación",async()=>{
 const raw={...solicitud(),tipo:"INGRESO"};await entorno(async f=>{await S.registrarTransaccion(u,raw);assert.equal(f.state().saldo,1100);assert.equal(f.state().tx.length,1);assert.equal(f.state().outbox.length,1);},{reintentar:true,alIndice(){raw.montoMinor=999;}});
});
test("saldo insuficiente revierte fuente y outbox aunque el llamador reduzca monto después",async()=>{
 const raw={...solicitud(),montoMinor:1001};await entorno(async f=>{await assert.rejects(S.registrarTransaccion(u,raw),e=>e.statusCode===409);assert.deepEqual(f.state(),{saldo:1000,tx:[],outbox:[]});assert.equal(f.counts().cierres,1);},{alIndice(){raw.montoMinor=1;}});
});
test("importe inválido o copia fallida no consultan índices ni abren sesión",async()=>{
 await entorno(async f=>{for(const raw of [{...solicitud(),montoMinor:0},{...solicitud(),montoMinor:0.1},{...solicitud(),montoMinor:Number.MAX_SAFE_INTEGER+1},{...solicitud(),metadatosSensibles:{x:()=>{}}}])await assert.rejects(S.registrarTransaccion(u,raw),e=>e.statusCode===400);assert.deepEqual(f.counts(),{sesiones:0,cierres:0,indices:0});});
});
test("confirmación ausente consulta clave y dueño originales tras esperar sesión",async()=>{
 const raw=solicitud(),owner=new mongoose.Types.ObjectId(u);await entorno(async f=>{const r=await S.confirmarRegistroIntento(owner,raw);assert.equal(r.confirmado,false);assert.equal(f.state().tx.length,0);assert.equal(f.counts().cierres,1);},{alSesion(){owner.id=Buffer.alloc(12);raw.externalId="otra";raw.fecha.setFullYear(2030);}});
});

test("identidad externa del movimiento se captura antes de índices con sesión activa",async()=>{
 const raw=solicitud(),id=new mongoose.Types.ObjectId(),esperado=String(id);await entorno(async f=>{const session={inTransaction:()=>true};const tx=await S.registrarTransaccion(u,raw,{session,idMovimiento:id});assert.equal(String(tx._id),esperado);assert.equal(f.state().saldo,900);assert.equal(f.counts().sesiones,0);},{alIndice(){id.id=Buffer.alloc(12);}});
});
test("crédito no evade rechazo cambiando medio mientras espera índice",async()=>{
 const raw={...solicitud(),medioPago:"CREDITO"};await entorno(async f=>{await assert.rejects(S.registrarTransaccion(u,raw),e=>e.statusCode===422);assert.equal(f.state().tx.length,0);assert.equal(f.counts().sesiones,0);},{alIndice(){raw.medioPago="TRANSFERENCIA";}});
});
test("confirmación contrasta todos los datos originales aunque se muten fecha y monto al abrir sesión",async()=>{
 const raw={...solicitud(),moneda:"COP",subcategoria:"",contraparte:"",descripcion:"",recurrente:false,frecuencia:"NINGUNA",origen:"MANUAL"};let mutar=false;
 await entorno(async f=>{await S.registrarTransaccion(u,raw);f.state().tx[0].estado="ANULADA";mutar=true;const r=await S.confirmarRegistroIntento(u,raw);assert.equal(r.estado,"ANULADA");assert.equal(r.existe,true);assert.equal(r.confirmado,false);assert.equal(f.state().tx.length,1);assert.equal(f.state().saldo,900);},{alSesion(){if(mutar){raw.montoMinor=1;raw.fecha.setFullYear(2030);raw.tipo="INGRESO";}}});
});
test("fallos de representación no filtran errores internos",()=>{
 assert.throws(()=>copiar(u,{x:Object.create(Date.prototype)}),e=>e.statusCode===400&&e.message==="Solicitud de caja inválida o fuera de capacidad");
});

test("registro ordinario serializa antes de leer cuenta/INSERT/outbox y no avanza hash financiero",async()=>{await entorno(async f=>{await S.registrarTransaccion(u,solicitud());assert.deepEqual(f.orden.slice(0,4),["control","leerCuenta","INSERT","outbox"]);assert.deepEqual(f.cursor(),{_id:u,revisionCompatibilidad:1,secuencia:0,hashActual:"0".repeat(64)});assert.equal(f.state().saldo,900);});});
test("control rechazado revierte revisión y no alcanza fuente/cuenta/outbox",async()=>{await entorno(async f=>{await assert.rejects(S.registrarTransaccion(u,solicitud()),e=>e.statusCode===409);assert.deepEqual(f.orden,["control"]);assert.equal(f.cursor(),null);assert.deepEqual(f.state(),{saldo:1000,tx:[],outbox:[]});},{falloLock:true});});
test("duplicado y saldo insuficiente no dejan revisión extra ni efectos duplicados",async()=>{await entorno(async f=>{await S.registrarTransaccion(u,solicitud());const control=f.cursor(),antes=copiar(u,{x:f.state()}).input.x;await assert.rejects(S.registrarTransaccion(u,solicitud()),e=>e.code===11000);assert.deepEqual(f.state(),antes);assert.deepEqual(f.cursor(),control);await assert.rejects(S.registrarTransaccion(u,{...solicitud(),externalId:"otro",montoMinor:1001}),e=>e.statusCode===409);assert.deepEqual(f.state(),antes);assert.deepEqual(f.cursor(),control);});});
test("retry rehace control en la misma transacción y solo confirma una revisión/INSERT/débito",async()=>{await entorno(async f=>{await S.registrarTransaccion(u,solicitud());assert.equal(f.orden.filter(x=>x==="control").length,2);assert.equal(f.cursor().revisionCompatibilidad,1);assert.equal(f.state().tx.length,1);assert.equal(f.state().outbox.length,1);assert.equal(f.state().saldo,900);},{reintentar:true});});
test("registro preserva secuencia/hash anteriores y solo avanza revisión mutable",async()=>{const c={_id:u,revisionCompatibilidad:11,secuencia:3,hashActual:"a".repeat(64)};await entorno(async f=>{await S.registrarTransaccion(u,solicitud());assert.deepEqual(f.cursor(),{...c,revisionCompatibilidad:12});},{controlInicial:c});});
