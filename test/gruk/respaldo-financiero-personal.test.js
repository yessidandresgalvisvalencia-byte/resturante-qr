"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const {BSON}=require("mongoose").mongo;
const {COLECCIONES,cifrar,descifrar,validarDestino,restaurarEnEnsayo}=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service");
function contenido(){
 const raw=BSON.serialize({_id:new BSON.ObjectId(),decimal:BSON.Decimal128.fromString("123.45"),entero:BSON.Long.fromString("9007199254740993"),fecha:new Date("2026-11-02T00:00:00Z")});
 return{version:37,inicio:"2026-11-02T00:00:00.000Z",fin:"2026-11-02T00:00:01.000Z",retenerHasta:"2026-12-02T00:00:00.000Z",
  colecciones:COLECCIONES.slice(0,67).map((nombre,i)=>({nombre,indices:[{name:"_id_",key:{_id:1}}],documentos:i===0?[raw.toString("base64")]:[],hash:crypto.createHash("sha256").update(i===0?raw:Buffer.alloc(0)).digest("hex")}))};
}
test("respaldo cifrado conserva BSON, fechas, decimales y enteros sin imprimir datos",()=>{
 const p=contenido(),clave=crypto.randomBytes(32),a=cifrar(p,clave),b=cifrar(p,clave);
 assert.deepEqual(descifrar(a,clave),p);assert.notDeepEqual(a,b);assert.equal(a.includes(Buffer.from(p.colecciones[0].documentos[0])),false);
 assert.equal(a.includes(Buffer.from(clave.toString("hex"))),false);
});
test("alteración, clave incorrecta o manifiesto incompleto se rechazan",()=>{
 const clave=crypto.randomBytes(32),p=contenido(),archivo=cifrar(p,clave),obj=JSON.parse(archivo);
 obj.etiqueta=crypto.randomBytes(16).toString("base64");
 assert.throws(()=>descifrar(Buffer.from(JSON.stringify(obj)),clave),/autenticar/);
 assert.throws(()=>descifrar(archivo,crypto.randomBytes(32)),/autenticar/);
 assert.throws(()=>cifrar({...p,colecciones:p.colecciones.slice(1)},clave),/Manifiesto/);
 assert.throws(()=>cifrar({...p,retenerHasta:p.fin},clave),/Manifiesto/);
 const alterado=contenido();alterado.colecciones[0].hash="f".repeat(64);assert.throws(()=>cifrar(alterado,clave),/Hash/);
 const ttl=contenido();ttl.colecciones[0].indices.push({name:"ttl",key:{fecha:1},expireAfterSeconds:1});assert.throws(()=>cifrar(ttl,clave),/TTL/);
 assert.throws(()=>cifrar(p,Buffer.alloc(16)),/32 bytes/);
});
test("restauración rechaza producción, otros hosts, credenciales en URI y bases no dedicadas antes de conectar",async()=>{
 const valido="mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef";
 assert.equal(validarDestino(valido,"test"),"gruk_v81_restore_test_0123456789abcdef");
 assert.throws(()=>validarDestino(valido,"production"));
 for(const uri of ["mongodb://externo:27018/gruk_v81_restore_test_0123456789abcdef", "mongodb://127.0.0.1:27018/produccion",
  valido+"?dbName=otra",valido+"#otra",valido.replace("127.0.0.1","u:p@127.0.0.1"),valido.replace("27018","27017")]){
  assert.throws(()=>validarDestino(uri,"test"));
  await assert.rejects(restaurarEnEnsayo({uri,archivo:Buffer.alloc(0),clave:Buffer.alloc(32)}),e=>e.code==="RESPALDO_PERSONAL_RECHAZADO");
 }
});

test("el formato nuevo conserva lectura de paquetes V1 de doce colecciones",()=>{
 const p=contenido();p.version=1;p.colecciones=p.colecciones.slice(0,12);
 const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,12);
});

test("payload V2 de trece colecciones sigue siendo recuperable",()=>{
 const p=contenido();p.version=2;p.colecciones=p.colecciones.slice(0,13);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,13);
});

test("backup V3 conserva lectura de sus quince colecciones",()=>{const p=contenido();p.version=3;p.colecciones=p.colecciones.slice(0,15);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,15);});

test("backup V4 conserva sus dieciséis colecciones",()=>{const p=contenido();p.version=4;p.colecciones=p.colecciones.slice(0,16);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,16);});

test("backup V5 conserva sus dieciocho colecciones",()=>{const p=contenido();p.version=5;p.colecciones=p.colecciones.slice(0,18);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,18);});

test("backup V6 conserva sus diecinueve colecciones",()=>{const p=contenido();p.version=6;p.colecciones=p.colecciones.slice(0,19);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,19);});

test("backup V7 conserva sus veinte colecciones",()=>{const p=contenido();p.version=7;p.colecciones=p.colecciones.slice(0,20);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,20);});

test("backup V8 conserva sus veintiuna colecciones",()=>{const p=contenido();p.version=8;p.colecciones=p.colecciones.slice(0,21);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,21);});

test("backup V9 conserva sus veintidós colecciones sin inventar inversiones ausentes",()=>{const p=contenido();p.version=9;p.colecciones=p.colecciones.slice(0,22);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,22);});

test("backup V10 conserva sus veinticuatro colecciones sin inventar activos ausentes",()=>{const p=contenido();p.version=10;p.colecciones=p.colecciones.slice(0,24);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,24);});

test("backup V11 conserva sus veintisiete colecciones sin inventar recibos de inversiones ausentes",()=>{const p=contenido();p.version=11;p.colecciones=p.colecciones.slice(0,27);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,27);});

test("backup V12 conserva su alcance de 28 colecciones",()=>{const p=contenido();p.version=12;p.colecciones=p.colecciones.slice(0,28);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,28);});

test("backup V13 conserva su alcance de 29 colecciones",()=>{const p=contenido();p.version=13;p.colecciones=p.colecciones.slice(0,29);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,29);});

test("backup V14 conserva su alcance de 30 colecciones",()=>{const p=contenido();p.version=14;p.colecciones=p.colecciones.slice(0,30);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,30);});

test("backup V15 conserva su alcance de 33 colecciones",()=>{const p=contenido();p.version=15;p.colecciones=p.colecciones.slice(0,33);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,33);});

test("backup V16 conserva 34 colecciones y V17 incorpora captura, turno y contexto",()=>{const p=contenido();p.version=16;p.colecciones=p.colecciones.slice(0,34);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,34);assert.equal(COLECCIONES.length,68);for(const n of ["fin_capturas_copilot_personales_v1","fin_turnos_conversacionales_personales","fin_contexto_conversacional_personal"])assert.ok(COLECCIONES.includes(n));});

test("backup V17 conserva 37 colecciones y V18 incorpora el calendario por eventos",()=>{const p=contenido();p.version=17;p.colecciones=p.colecciones.slice(0,37);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,37);assert.ok(COLECCIONES.includes("fin_eventos_calendario_ingreso_personales_v1"));});

test("backup V18 conserva 38 colecciones y V19 incorpora imputaciones",()=>{const p=contenido();p.version=18;p.colecciones=p.colecciones.slice(0,38);const clave=crypto.randomBytes(32);assert.equal(descifrar(cifrar(p,clave),clave).colecciones.length,38);assert.ok(COLECCIONES.includes("fin_imputaciones_pagos_personales_v1"));});

test("V19 mantiene39 colecciones y V20 incluye ciclo recuperable de borradores",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=20;p.colecciones=p.colecciones.slice(0,40);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,40);p.version=19;p.colecciones=p.colecciones.slice(0,39);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,39);assert.equal(COLECCIONES[39],"fin_ciclo_borradores_personales_v1");});

test("V20 conserva40 colecciones y V21 agrega metas originales y sus recibos",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=21;p.colecciones=p.colecciones.slice(0,42);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,42);assert.ok(COLECCIONES.includes("fin_metas"));assert.ok(COLECCIONES.includes("fin_recibos_creacion_metas_personales_v1"));p.version=20;p.colecciones=p.colecciones.slice(0,40);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,40);});

test("V22 incluye ciclo y cursor de metas y V21 conserva42",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);assert.ok(COLECCIONES.includes("fin_ciclo_metas_personales_v1"));assert.ok(COLECCIONES.includes("fin_cursor_metas_personales_v1"));p.version=21;p.colecciones=p.colecciones.slice(0,42);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,42);});

test("V23 conserva44 colecciones y reconoce respaldo V22 previo a adopciones",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=22;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V24 mantiene44 colecciones y V23 previo al contexto sigue legible",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=23;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V25 mantiene44 colecciones y lee V24 anterior al contexto de cuentas",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=24;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V26 mantiene44 colecciones y lee V25 anterior al contexto de conciliación",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=25;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V27 conserva44 colecciones y lee V26 anterior al contexto de compensaciones",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=26;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V28 conserva44 colecciones y lee V27 anterior al contexto del registro HTTP",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=27;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V29 conserva44 colecciones y admite V28 anterior al contexto de calendario",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=28;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V30 conserva44 colecciones y admite V29 anterior al contexto de captura",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=29;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V31 conserva44 colecciones y admite V30 anterior al contexto de aprobación",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=31;p.colecciones=p.colecciones.slice(0,44);assert.equal(p.version,31);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);p.version=30;assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});

test("V32 agrega recibos de revisión protegidos y conserva V31 de44 sin inventarlos",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=32;p.colecciones=p.colecciones.slice(0,45);assert.equal(p.version,32);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,45);assert.equal(COLECCIONES[44],"fin_recibos_revision_trabajo_personales_v1");p.version=31;assert.throws(()=>cifrar(p,k),/Manifiesto/);p.colecciones=p.colecciones.slice(0,44);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,44);});
test("V33 respalda resoluciones de retiro y conserva V32 sin inventar la colección",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=33;p.colecciones=p.colecciones.slice(0,46);assert.equal(p.version,33);assert.equal(COLECCIONES[45],"fin_resoluciones_retiros_deudas_personales_v1");assert.equal(descifrar(cifrar(p,k),k).colecciones.length,46);p.version=32;assert.throws(()=>cifrar(p,k),/Manifiesto/);p.colecciones=p.colecciones.slice(0,45);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,45);});

test("V34 incorpora transferencia directa y conserva V33 de46 sin inventar originales",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=34;p.colecciones=p.colecciones.slice(0,47);assert.equal(p.version,34);assert.equal(COLECCIONES[46],"fin_transferencias_directas_personales_v1");assert.equal(descifrar(cifrar(p,k),k).colecciones.length,47);p.version=33;assert.throws(()=>cifrar(p,k),/Manifiesto/);p.colecciones=p.colecciones.slice(0,46);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,46);});

test("V35 conserva cierres sin efecto financiero y lee V34 de47 sin inventarlos",()=>{const p=contenido(),k=crypto.randomBytes(32);p.version=35;p.colecciones=p.colecciones.slice(0,48);assert.equal(p.version,35);assert.equal(COLECCIONES[47],"fin_cierres_transferencias_personales_v1");assert.equal(descifrar(cifrar(p,k),k).colecciones.length,48);p.version=34;assert.throws(()=>cifrar(p,k),/Manifiesto/);p.colecciones=p.colecciones.slice(0,47);assert.equal(descifrar(cifrar(p,k),k).colecciones.length,47);});
