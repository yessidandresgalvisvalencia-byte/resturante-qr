"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),mongoose=require("mongoose");
const u="111111111111111111111111",id="222222222222222222222222",ahora=()=>new Date("2026-12-04T15:00:00-05:00"),error=e=>e.code==="RECORDATORIOS_NO_CONFIRMADOS"&&!/PRIVADO|mongodb/.test(e.message);
const copiar=v=>v instanceof Date?new Date(+v):v instanceof mongoose.Types.ObjectId?v:Array.isArray(v)?v.map(copiar):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,copiar(x)])):v;
const prestamo=()=>({_id:id,usuarioId:u,direccion:"POR_COBRAR",estado:"ACTIVO",saldoMinor:25000,contraparte:"Parcero",fechaVencimiento:new Date("2026-12-05T23:59:59.999-05:00")});
function cargar(op={}){
 const estado={n:[],o:[]},consultas=[],escrituras=[],sesiones=[];let borrador=null,veces=0,perder=!!op.perderCommit;
 const datos=()=>borrador||estado;
 const query=(nombre,f)=>{const q={nombre,f};consultas.push(q);const cadena={select(v){q.select=v;return this;},sort(v){q.sort=v;return this;},limit(v){q.limit=v;return this;},maxTimeMS(v){q.maxTimeMS=v;return this;},setOptions(v){q.options=v;return this;},session(v){q.session=v;return this;},async lean(){if(op.falloLectura)throw Error("mongodb://PRIVADO");if(nombre==="n")return copiar(datos().n.find(x=>String(x.usuarioId)===f.usuarioId&&x.clave===f.clave)||null);if(nombre==="o")return copiar(datos().o.find(x=>x.eventId===f.eventId&&String(x.usuarioId)===f.usuarioId)||null);if(nombre==="lista")return op.lista||[{_id:id,usuarioId:u}];return op.sinPrestamo||op.reintentar&&veces===2?null:copiar(op.p||prestamo());}};return cadena;};
 const modelo=nombre=>({collection:{async indexes(){if(op.indicesError)throw Error("INDICE_PRIVADO");return copiar(op[nombre+"Indices"]||[{unique:true,key:nombre==="n"?{usuarioId:1,clave:1}:{eventId:1}}]);}},findOne:f=>query(nombre,f),async create(rows,{session}){assert.ok(session.inTransaction());escrituras.push({nombre,session});if(op.falloInsert===nombre)throw Object.assign(Error("PRIVADO"),{code:11000});datos()[nombre].push(...copiar(rows));return rows;}});
 const N=modelo("n"),O=modelo("o"),P={find:f=>query("lista",f),findOne:f=>query("p",f)};
 const m={Types:mongoose.Types,connection:{readyState:op.desconectado?0:1},async startSession(){if(op.falloSesion)throw Error("PRIVADO");const s={activa:false,inTransaction(){return this.activa;},async withTransaction(fn,opts){assert.equal(opts.readConcern.level,"snapshot");assert.equal(opts.writeConcern.w,"majority");assert.equal(opts.readPreference,"primary");for(let i=0;i<(op.reintentar?2:1);i++){veces++;borrador=copiar(estado);s.activa=true;try{await fn();if(op.reintentar&&i===0)continue;estado.n=borrador.n;estado.o=borrador.o;if(perder){perder=false;throw Error("COMMIT_PRIVADO");}}finally{borrador=null;s.activa=false;}}},async endSession(){if(op.falloCierre)throw Error("CIERRE_PRIVADO");}};sesiones.push(s);return s;}};
 const modulo={exports:{}},req=n=>n==="mongoose"?m:n==="../models/prestamoPersonal.model"?P:n==="../models/notificacionPersonal.model"?N:n==="../models/outboxPersonal.model"?O:n==="../security/auditoriaIndicesMongoV81.service"?require("../../modules/finanzas-personales/security/auditoriaIndicesMongoV81.service"):require(n);
 vm.runInNewContext(fs.readFileSync(require.resolve("../../modules/finanzas-personales/services/recordatoriosCobro.service"),"utf8"),{module:modulo,require:req,Date,Intl,Number,Promise});return{S:modulo.exports,estado,consultas,escrituras,sesiones};
}
test("notificación y aviso se insertan en misma sesión; reintento conserva identidad y no duplica",async()=>{
 const f=cargar(),r=await f.S.registrarRecordatorio(u,id,ahora());assert.equal(r.estado,"ENCOLADO");assert.equal(f.estado.n.length,1);assert.equal(f.estado.o.length,1);assert.equal(f.escrituras[0].session,f.escrituras[1].session);const n=f.estado.n[0],o=f.estado.o[0];assert.equal(n.entregaEventId,o.eventId);assert.equal(o.eventId,r.eventId);assert.equal(o.eventName,"RECORDATORIO_COBRO");assert.equal(o.aggregateType,"NOTIFICACION_PERSONAL");assert.equal(String(o.aggregateId),String(n._id));assert.equal(o.payload.notificacionId,String(n._id));assert.equal(o.payload.saldoMinor,25000);assert.equal(n.clave,"COBRO:"+id+":2026-12-04");assert.equal(n.payload.estado,"POR_VENCER");assert.equal(o.payload.observadoEn,ahora().toISOString());
 assert.equal((await f.S.registrarRecordatorio(u,id,ahora())).estado,"YA_ENCOLADO");assert.equal(f.estado.n.length,1);assert.equal(f.estado.o.length,1);
 for(const q of f.consultas.filter(x=>x.nombre!=="lista")){assert.equal(q.f.usuarioId,u);assert.equal(q.maxTimeMS,5000);assert.ok(q.session);}
 assert.equal(f.consultas.find(x=>x.nombre==="p").options.promoteLongs,false);
});
test("fallo de INSERT revierte ambas fuentes; respuesta de commit perdida se resuelve con mismo evento",async()=>{
 for(const nombre of ["n","o"]){const f=cargar({falloInsert:nombre});await assert.rejects(f.S.registrarRecordatorio(u,id,ahora()),error);assert.equal(f.estado.n.length,0);assert.equal(f.estado.o.length,0);}
 const f=cargar({perderCommit:true});await assert.rejects(f.S.registrarRecordatorio(u,id,ahora()),error);assert.equal(f.estado.n.length,1);const e=f.estado.o[0].eventId;assert.equal((await f.S.registrarRecordatorio(u,id,ahora())).eventId,e);assert.equal(f.estado.n.length,1);assert.equal(f.estado.o.length,1);
});
test("legacy no se reinterpreta ni publica; vínculo inconsistente no se considera duplicado",async()=>{
 const f=cargar();await f.S.registrarRecordatorio(u,id,ahora());const original=copiar(f.estado);delete f.estado.n[0].entregaVersion;delete f.estado.n[0].entregaEventId;f.estado.o=[];
 assert.equal((await f.S.registrarRecordatorio(u,id,ahora())).estado,"LEGADO_REQUIERE_REVISION");assert.equal(f.estado.o.length,0);assert.equal(f.estado.n.length,1);
 for(const alterar of [x=>x.o=[],x=>x.o[0].payload.saldoMinor++,x=>x.o[0].aggregateId=id,x=>x.o[0].usuarioId=id,x=>x.n[0].entregaEventId="f".repeat(64),x=>delete x.n[0].entregaVersion]){f.estado.n=copiar(original.n);f.estado.o=copiar(original.o);alterar(f.estado);await assert.rejects(f.S.registrarRecordatorio(u,id,ahora()),error);}
});
test("índices ausentes/inseguros o sesión indisponible fallan antes de insertar",async()=>{
 for(const op of [{nIndices:[]},{oIndices:[]},{nIndices:[{unique:true,key:{usuarioId:1,clave:1},sparse:true}]},{oIndices:[{unique:true,key:{eventId:1},partialFilterExpression:{estado:"PENDIENTE"}}]},{oIndices:[{unique:true,key:{eventId:1},expireAfterSeconds:1}]},{oIndices:[{unique:true,key:{eventId:1},collation:{locale:"es"}}]},{indicesError:true},{desconectado:true},{falloSesion:true},{falloLectura:true}]){const f=cargar(op);await assert.rejects(f.S.registrarRecordatorio(u,id,ahora()),error);assert.equal(f.escrituras.length,0);}
 const f=cargar({falloCierre:true});await assert.rejects(f.S.registrarRecordatorio(u,id,ahora()),error);assert.equal(f.estado.n.length,1);
});
test("fecha capturada, medianoche Bogotá y fin de mes mantienen clave y corte civil",async()=>{
 const f=cargar({p:{...prestamo(),fechaVencimiento:new Date("2027-01-01T23:59:59.999-05:00")}}),corte=new Date("2027-01-01T04:59:59.999Z"),p=f.S.registrarRecordatorio(u,id,corte);corte.setFullYear(2040);await p;
 assert.equal(f.estado.n[0].clave,"COBRO:"+id+":2026-12-31");assert.equal(f.estado.n[0].payload.observadoEn,"2027-01-01T04:59:59.999Z");assert.equal(f.consultas.find(x=>x.nombre==="p").f.fechaVencimiento.$lte.toISOString(),"2027-01-02T04:59:59.999Z");
 const v=cargar({p:{...prestamo(),fechaVencimiento:new Date("2026-12-03T23:59:59.999-05:00")}});await v.S.registrarRecordatorio(u,id,ahora());assert.equal(v.estado.n[0].payload.estado,"VENCIDA");
});
test("documentos inválidos y entradas ambiguas no producen avisos financieros inventados",async()=>{
 for(const dato of [{saldoMinor:0},{saldoMinor:0.1},{saldoMinor:Number.MAX_SAFE_INTEGER+1},{contraparte:""},{fechaVencimiento:new Date(NaN)},{fechaVencimiento:new Date("2027-01-01")},{usuarioId:id}]){const f=cargar({p:{...prestamo(),...dato}});await assert.rejects(f.S.registrarRecordatorio(u,id,ahora()),error);assert.equal(f.escrituras.length,0);}
 for(const args of [["otro",id,ahora()],[u,"otro",ahora()],[u,id,null],[u,id,"2026-12-04"],[u,id,new Date(NaN)]]){const f=cargar();await assert.rejects(f.S.registrarRecordatorio(...args),error);assert.equal(f.consultas.length,0);}
 const f=cargar({sinPrestamo:true});assert.equal((await f.S.registrarRecordatorio(u,id,ahora())).estado,"NO_ELEGIBLE");assert.equal(f.escrituras.length,0);
});
test("reintento del callback transaccional no conserva resultado de intento abortado",async()=>{const f=cargar({reintentar:true});assert.equal((await f.S.registrarRecordatorio(u,id,ahora())).estado,"NO_ELEGIBLE");assert.equal(f.estado.n.length,0);assert.equal(f.estado.o.length,0);});
test("lote acotado rechaza fila5001 antes de escribir y reporta encolado sin afirmar emisión",async()=>{
 const grande=cargar({lista:Array(5001).fill({_id:id,usuarioId:u})});await assert.rejects(grande.S.ejecutar(ahora()),error);assert.equal(grande.escrituras.length,0);assert.equal(grande.consultas[0].limit,5001);assert.equal(grande.consultas[0].maxTimeMS,5000);
 const f=cargar();let r=await f.S.ejecutar(ahora());assert.equal(r.encolados,1);assert.equal(r.emitidos,undefined);r=await f.S.ejecutar(ahora());assert.equal(r.duplicados,1);assert.equal(r.encolados,0);
});
test("modelo Outbox acepta el nombre específico y notificación conserva metadatos opcionales",async()=>{const O=require("../../modules/finanzas-personales/models/outboxPersonal.model"),N=require("../../modules/finanzas-personales/models/notificacionPersonal.model");await new O({usuarioId:u,eventId:"a".repeat(64),eventName:"RECORDATORIO_COBRO",aggregateType:"NOTIFICACION_PERSONAL",aggregateId:id,payload:{notificacionId:id}}).validate();await new N({usuarioId:u,clave:"COBRO:ensayo",tipo:"RECORDATORIO_COBRO",titulo:"Prueba",mensaje:"Prueba"}).validate();});
