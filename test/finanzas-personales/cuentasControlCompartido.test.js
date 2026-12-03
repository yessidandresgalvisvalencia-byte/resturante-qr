"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), mongoose = require("mongoose");
const base = "../../modules/finanzas-personales/";
const S = require(base + "services/conciliacionCuentaPersonal.service"), L = require(base + "services/cicloCuentaPersonal.service");
const C = require(base + "models/cuentaFinanciera.model"), E = require(base + "models/conciliacionCuentaPersonal.model"), CE = require(base + "models/cicloCuentaPersonal.model"), Cursor = require(base + "models/CursorCompensacionPersonal");
const G = require(base + "services/verificacionTraspasosCuentaPersonal.service"), Q = require(base + "services/consultaCompensadaPersonal.service");
const A = require(base + "security/contextoAuditoriaConciliacionPersonal.service"), AC = require(base + "security/contextoAuditoriaCuentaPersonal.service");
const {copiarSolicitudCaja} = require(base + "services/copiaSolicitudCajaPersonal.service");
const u = "a".repeat(24), id = "b".repeat(24), genesis = "0".repeat(64), fecha = new Date("2026-01-01T00:00:00.000Z");
const copy = v => copiarSolicitudCaja(null, {v}).input.v;
async function entorno(fn) {
 const anteriores = [], poner = (obj, key, value) => {anteriores.push([obj, key, obj[key]]);obj[key] = value;};
 let state = {cuenta:{_id:id,usuarioId:u,moneda:"COP",activa:true,saldoMinor:0,saldoAnclaMinor:0,saldoAnclaEn:fecha,saldoVerificadoEn:fecha,origenSaldo:"USUARIO",requiereReconciliacion:false},eventos:[],ciclos:[],control:null};
 const calls = [], flags = {};let aperturas = 0, cierres = 0, activa = false, intentos = 0;
 const session = {inTransaction:()=>activa,async withTransaction(cb, opts){assert.equal(opts.readConcern.level,"snapshot");assert.equal(opts.writeConcern.w,"majority");assert.equal(opts.readPreference,"primary");const before=copy(state);activa=true;try{intentos++;await cb();if(flags.retry){flags.retry=false;state=copy(before);intentos++;await cb();}}catch(e){state=before;throw e;}finally{activa=false;}},async endSession(){cierres++;}};
 const query = obtener => ({session(s){assert.equal(s,session);return this;},sort(){return this;},limit(){return this;},maxTimeMS(){return this;},async lean(){return copy(obtener());}});
 const coincide = (row, filtro) => Object.entries(filtro).every(([k,v])=>v&&typeof v==="object"&&!(v instanceof mongoose.Types.ObjectId)?Object.hasOwn(v,"$exists")?Object.hasOwn(row,k)===v.$exists:true:String(row[k])===String(v));
 poner(mongoose,"startSession",async()=>{aperturas++;await flags.alAbrir?.();return session;});
 poner(C,"findOne",f=>query(()=>{calls.push("leerCuenta");return coincide(state.cuenta,f)?state.cuenta:null;}));
 poner(C,"find",f=>query(()=>coincide(state.cuenta,f)?[state.cuenta]:[]));
 poner(C,"findOneAndUpdate",(f,op,opts)=>query(()=>{assert.equal(opts.session,session);calls.push("cuenta");if(!coincide(state.cuenta,f))return null;Object.assign(state.cuenta,copy(op.$set));return state.cuenta;}));
 poner(C,"updateOne",async(f,op,opts)=>{assert.equal(opts.session,session);calls.push("cursorCuenta");if(flags.cursorCuenta)throw Error("CURSOR_CUENTA");if(!coincide(state.cuenta,f))return{matchedCount:0};Object.assign(state.cuenta,copy(op.$set));return{matchedCount:1};});
 for(const [model,key] of [[E,"eventos"],[CE,"ciclos"]]){
  poner(model.collection,"indexes",async()=>{await flags.alIndices?.();return[{key:{usuarioId:1,cuentaId:1,secuencia:1},unique:true},{key:{usuarioId:1,solicitudId:1},unique:true}];});
  poner(model,"find",f=>query(()=>state[key].filter(e=>coincide(e,f))));
  poner(model,"findOne",f=>query(()=>state[key].find(e=>coincide(e,f))||null));
  poner(model,"create",async(rows,opts)=>{assert.equal(opts.session,session);calls.push(key);if(flags.evento)throw Error("EVENTO");state[key].push(...copy(rows));return rows;});
 }
 poner(Cursor,"findOneAndUpdate",async(f,op,opts)=>{assert.equal(opts.session,session);assert.equal(session.inTransaction(),true);assert.equal(f._id,u);calls.push("control");if(flags.control)throw Error("CONTROL");if(!state.control)state.control={_id:u,secuencia:0,hashActual:genesis,revisionCompatibilidad:0};state.control.revisionCompatibilidad+=op.$inc.revisionCompatibilidad;return copy(state.control);});
 poner(G,"verificarEnSesion",async()=>({ultimoPorCuenta:new Map()}));
 poner(Q,"consultarCaja",async()=>[]);
 const f={session,flags,calls,estado:()=>copy(state),cuenta:()=>state.cuenta,control:v=>{state.control=v;},aperturas:()=>aperturas,cierres:()=>cierres,intentos:()=>intentos,
  datos:(saldoMinor=100)=>({cuentaId:id,saldoMinor,fecha:new Date("2026-01-02T00:00:00.000Z")}),
  solicitud:(saldoMinor=100)=>({solicitudId:"conciliacion_prueba_1234",cuerpo:{confirmacion:true,versionCuenta:S.versionCuenta(state.cuenta),saldoMinor,fecha:"2026-01-02T00:00:00.000Z"}}),
  cuerpo:(tipo="RETIRO",retiroHash)=>({confirmacion:true,versionCuenta:L.versionCuenta(state.cuenta),...(tipo==="RETIRO"?{motivo:"No uso esta cuenta"}:{retiroHash})}),
  aplicar:async(_u,d,s)=>{assert.equal(String(_u),u);assert.equal(s,session);calls.push("aplicar");if(flags.aplicar)throw Error("APLICAR");Object.assign(state.cuenta,{saldoMinor:d.saldoMinor,saldoAnclaMinor:d.saldoMinor,saldoAnclaEn:d.fecha,saldoVerificadoEn:d.fecha,origenSaldo:d.origenSaldo,requiereReconciliacion:false});}};
 try{await fn(f);}finally{for(const [obj,key,v] of anteriores.reverse())obj[key]=v;}
}
const conciliar=(f,opts={})=>S.reconciliar(u,f.datos(),opts,f.aplicar);
test("conciliación toma control antes del aplicador y preserva encabezado financiero",async()=>entorno(async f=>{
 f.control({_id:u,revisionCompatibilidad:7,secuencia:5,hashActual:"d".repeat(64)});await conciliar(f);assert.equal(f.estado().cuenta.saldoMinor,100);assert.equal(f.estado().eventos.length,1);assert.deepEqual(f.estado().control,{_id:u,revisionCompatibilidad:8,secuencia:5,hashActual:"d".repeat(64)});assert.ok(f.calls.indexOf("control")<f.calls.indexOf("aplicar"));assert.ok(f.calls.indexOf("aplicar")<f.calls.indexOf("eventos"));assert.equal(f.cierres(),1);
}));
test("replay de conciliación conserva saldo posterior y control sin repetir auditoría",async()=>entorno(async f=>{
 const solicitud=f.solicitud();let captures=0;const opts={solicitud,capturarContexto:()=>{captures++;return A.interno(u);}};await conciliar(f,opts);f.cuenta().saldoMinor=150;const antes=f.estado();const r=await conciliar(f,opts);assert.equal(r.duplicado,true);assert.deepEqual(f.estado(),antes);assert.equal(captures,1);assert.equal(f.calls.filter(x=>x==="control").length,1);
}));
test("control, aplicador, evento o cursor fallidos revierten conciliación completa",async()=>{
 for(const flag of ["control","aplicar","evento","cursorCuenta"])await entorno(async f=>{const antes=f.estado();f.flags[flag]=true;await assert.rejects(conciliar(f));assert.deepEqual(f.estado(),antes);});
});
test("reintento de conciliación confirma un control/evento y memoiza auditoría",async()=>entorno(async f=>{
 let captures=0;f.flags.retry=true;await conciliar(f,{capturarContexto:()=>{captures++;return A.interno(u);}});assert.equal(f.intentos(),2);assert.equal(captures,1);assert.equal(f.estado().eventos.length,1);assert.equal(f.estado().control.revisionCompatibilidad,1);
}));
test("conciliación captura propietario, Date y solicitud antes de índices",async()=>entorno(async f=>{
 const dueno=new mongoose.Types.ObjectId(u),data=f.datos(),solicitud=f.solicitud();let cambiado=false;f.flags.alIndices=()=>{if(cambiado)return;cambiado=true;dueno.id.fill(0);data.fecha.setFullYear(2099);data.saldoMinor=900;data.cuentaId=u;solicitud.cuerpo.saldoMinor=900;solicitud.cuerpo.versionCuenta=genesis;};await S.reconciliar(dueno,data,{solicitud},f.aplicar);assert.equal(f.estado().cuenta.saldoMinor,100);assert.equal(f.estado().eventos[0].solicitud.saldoMinor,100);assert.equal(f.estado().eventos[0].datos.fecha,"2026-01-02T00:00:00.000Z");
}));
test("sesión externa falsa de conciliación falla antes de I/O",async()=>entorno(async f=>{
 for(const externa of [{},{inTransaction:()=>false},{inTransaction:()=>1},{inTransaction:true}])await assert.rejects(conciliar(f,{session:externa}),/activa/);assert.equal(f.aperturas(),0);assert.equal(f.calls.length,0);assert.equal(f.estado().control,null);
}));
test("conciliación en transacción externa no abre/cierra otra; fallo del padre revierte todo",async()=>entorno(async f=>{
 const antes=f.estado();await assert.rejects(f.session.withTransaction(async()=>{await conciliar(f,{session:f.session});throw Error("PADRE");},{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"}),/PADRE/);assert.deepEqual(f.estado(),antes);assert.equal(f.aperturas(),0);assert.equal(f.cierres(),0);
}));
test("auditoría fallida de conciliación precede al control y a los escritores",async()=>entorno(async f=>{
 const antes=f.estado();await assert.rejects(conciliar(f,{capturarContexto:()=>{throw Error("AUDITORIA");}}),/AUDITORIA/);assert.deepEqual(f.estado(),antes);assert.ok(!f.calls.includes("control"));
}));
test("retiro y restauración comparten control; replay no duplica ni fabrica caja",async()=>entorno(async f=>{
 const cuerpo=f.cuerpo(),k="ciclo_cuenta_prueba_1234";const retiro=await L.aplicar(u,id,"RETIRO",k,cuerpo);assert.equal(f.estado().cuenta.activa,false);assert.ok(f.calls.indexOf("control")<f.calls.indexOf("cuenta"));const antes=f.estado();assert.equal((await L.aplicar(u,id,"RETIRO",k,cuerpo)).duplicado,true);assert.deepEqual(f.estado(),antes);await L.aplicar(u,id,"RESTAURACION","ciclo_cuenta_prueba_5678",f.cuerpo("RESTAURACION",retiro.recibo.hash));assert.equal(f.estado().cuenta.activa,true);assert.equal(f.estado().cuenta.requiereReconciliacion,true);assert.equal(f.estado().cuenta.saldoMinor,0);assert.equal(f.estado().ciclos.length,2);assert.equal(f.estado().control.revisionCompatibilidad,2);assert.equal(f.estado().control.secuencia,0);
}));
test("fallos de control, evento o cursor revierten retiro y su revisión mutable",async()=>{
 for(const flag of ["control","evento","cursorCuenta"])await entorno(async f=>{const antes=f.estado();f.flags[flag]=true;await assert.rejects(L.aplicar(u,id,"RETIRO","ciclo_cuenta_prueba_1234",f.cuerpo()));assert.deepEqual(f.estado(),antes);});
});
test("reintento de retiro preserva una captura, un evento y una revisión",async()=>entorno(async f=>{
 let captures=0;f.flags.retry=true;await L.aplicar(u,id,"RETIRO","ciclo_cuenta_prueba_1234",f.cuerpo(),{capturarContexto:()=>{captures++;return AC.interno(u);}});assert.equal(f.intentos(),2);assert.equal(captures,1);assert.equal(f.estado().ciclos.length,1);assert.equal(f.estado().control.revisionCompatibilidad,1);
}));
test("ciclo captura dueño/cuenta/cuerpo antes de índices y no guarda cambios del llamador",async()=>entorno(async f=>{
 const dueno=new mongoose.Types.ObjectId(u),cuenta=new mongoose.Types.ObjectId(id),body=f.cuerpo();let cambiado=false;f.flags.alIndices=()=>{if(cambiado)return;cambiado=true;dueno.id.fill(0);cuenta.id.fill(0);body.motivo="CAMBIADO";body.confirmacion=false;body.versionCuenta=genesis;};await L.aplicar(dueno,cuenta,"RETIRO","ciclo_cuenta_prueba_1234",body);assert.equal(f.estado().ciclos[0].solicitud.motivo,"No uso esta cuenta");assert.equal(String(f.estado().ciclos[0].cuentaId),id);
}));
test("ciclo rechaza contexto inválido, cuenta ajena, versión vieja y saldo no cero antes del control",async()=>{
 for(const caso of ["auditoria","ajena","version","saldo"])await entorno(async f=>{const body=f.cuerpo();if(caso==="saldo")f.cuenta().saldoMinor=10;if(caso==="version")body.versionCuenta=genesis;const antes=f.estado();await assert.rejects(L.aplicar(caso==="ajena"?"c".repeat(24):u,id,"RETIRO","ciclo_cuenta_prueba_1234",body,caso==="auditoria"?{capturarContexto:()=>{throw Error("AUDITORIA");}}:{}));assert.deepEqual(f.estado(),antes);assert.ok(!f.calls.includes("control"));});
});
test("conciliación y ciclo de la misma cuenta incrementan el mismo control sin cambiar dinero al retirar",async()=>entorno(async f=>{
 await S.reconciliar(u,f.datos(0),{},f.aplicar);await L.aplicar(u,id,"RETIRO","ciclo_cuenta_prueba_1234",f.cuerpo());assert.equal(f.estado().control.revisionCompatibilidad,2);assert.equal(f.estado().eventos.length,1);assert.equal(f.estado().ciclos.length,1);assert.equal(f.estado().cuenta.saldoMinor,0);
}));
test("restauración fallida conserva retiro y replay confirmado no repite su control",async()=>entorno(async f=>{
 const r=await L.aplicar(u,id,"RETIRO","ciclo_cuenta_prueba_1234",f.cuerpo()),body=f.cuerpo("RESTAURACION",r.recibo.hash),antes=f.estado();f.flags.evento=true;await assert.rejects(L.aplicar(u,id,"RESTAURACION","ciclo_cuenta_prueba_5678",body),/EVENTO/);assert.deepEqual(f.estado(),antes);f.flags.evento=false;await L.aplicar(u,id,"RESTAURACION","ciclo_cuenta_prueba_5678",body);const confirmado=f.estado();assert.equal((await L.aplicar(u,id,"RESTAURACION","ciclo_cuenta_prueba_5678",body)).duplicado,true);assert.deepEqual(f.estado(),confirmado);
}));
test("clave de conciliación reutilizada con otro importe no escribe otro control",async()=>entorno(async f=>{
 const solicitud=f.solicitud();await conciliar(f,{solicitud});const antes=f.estado();await assert.rejects(S.reconciliar(u,f.datos(200),{solicitud:{...solicitud,cuerpo:{...solicitud.cuerpo,saldoMinor:200}}},f.aplicar),/otros datos/);assert.deepEqual(f.estado(),antes);
}));
test("ambas admisiones rechazan accesores sin invocarlos ni abrir sesión",async()=>entorno(async f=>{
 let lecturas=0;const s={};Object.defineProperty(s,"confirmacion",{enumerable:true,get(){lecturas++;return true;}});await assert.rejects(L.aplicar(u,id,"RETIRO","ciclo_cuenta_prueba_1234",s));await assert.rejects(S.reconciliar(u,s,{},f.aplicar));assert.equal(lecturas,0);assert.equal(f.aperturas(),0);assert.equal(f.calls.length,0);
}));
