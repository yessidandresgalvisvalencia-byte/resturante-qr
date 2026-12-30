"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),A=require("../../scripts/gruk-personal-ledger-mutability-audit.js"),{PROTEGIDOS:P}=require("../../modules/finanzas-personales/security/catalogoModelosProtegidosPersonal.cjs");
test("catálogo único revisado mantiene31 pares únicos e inmutables",()=>{assert.equal(P.length,31);assert.equal(new Set(P.map(x=>x.modelo)).size,31);assert.equal(new Set(P.map(x=>x.coleccion)).size,31);assert.ok(Object.isFrozen(P)&&P.every(Object.isFrozen));assert.throws(()=>{P[0].coleccion="otra";});});
test("catálogo coincide con colecciones Mongoose sin conectar MongoDB",()=>{const m=require("mongoose");assert.ok(m.connections.every(c=>c.readyState===0));for(const p of P){const modelo=require("../../modules/finanzas-personales/models/"+p.modelo+".js");assert.equal(modelo.collection.name,p.coleccion,p.modelo);}assert.ok(m.connections.every(c=>c.readyState===0));});
test("31 colecciones detectan11 métodos nativos revisados",()=>{for(const p of P)for(const metodo of ["updateOne","updateMany","findOneAndUpdate","findByIdAndUpdate","replaceOne","findOneAndReplace","deleteOne","deleteMany","findOneAndDelete","findByIdAndDelete","bulkWrite"]){const r=A.analizarAccesosModelos('db.collection("'+p.coleccion+'").'+metodo+'({},{})');assert.equal(r.length,1,p.coleccion+"."+metodo);assert.equal(r[0].id,"MUTACION_MODELO_PROTEGIDO");}});
test("auditor cubre exactamente la política de privilegios y el respaldo la contiene",()=>{
 const {COLECCIONES:politica}=require("../../modules/finanzas-personales/security/ledgerPersonalDbPrivileges.service");
 const {COLECCIONES:respaldo}=require("../../modules/finanzas-personales/services/respaldoFinancieroPersonal.service");
 assert.equal(new Set(politica).size,politica.length);
 assert.deepEqual(P.map(x=>x.coleccion).sort(),[...politica].sort());
 for(const c of politica)assert.ok(respaldo.includes(c),c);
});
test("cinco modelos antes omitidos detectan alias CommonJS y ESM sin confundir lecturas",()=>{
 const nuevos=["reciboRevisionTrabajoPersonal.model","resolucionRetiroDeudaPersonal.model","transferenciaDirectaPersonal.model","reciboCierreTransferenciaPersonal.model","cierreCicloTarjetaPersonal.model"];
 for(const nombre of nuevos){
  for(const importar of ['const Registro=require("../models/'+nombre+'");','import Registro from "../models/'+nombre+'.js";','import {default as Registro} from "../models/'+nombre+'.js";']){
   assert.equal(A.analizarAccesosModelos(importar+'\nRegistro.deleteMany({});').length,1,nombre);
   assert.equal(A.analizarAccesosModelos(importar+'\nRegistro.collection.updateOne({},{});').length,1,nombre);
   assert.deepEqual(A.analizarAccesosModelos(importar+'\nRegistro.find({});'),[]);
  }
 }
});
test("imputaciones nativas antes omitidas se detectan con línea",()=>{const r=A.analizarAccesosModelos('\n db.collection("fin_imputaciones_pagos_personales_v1").deleteMany({})');assert.equal(r.length,1);assert.equal(r[0].linea,2);});
test("lecturas, nombres ajenos y prefijos no se confunden",()=>{for(const p of P){assert.deepEqual(A.analizarAccesosModelos('db.collection("'+p.coleccion+'").find({})'),[]);assert.deepEqual(A.analizarAccesosModelos('db.collection("'+p.coleccion+'_otra").deleteMany({})'),[]);}});
test("recorrido real de archivoCJS detecta acceso nativo sin ejecutarlo",t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),"fp-native-audit-"));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const dir=path.join(root,"modules/finanzas-personales/services");fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"nativo.cjs"),'db.collection("fin_imputaciones_pagos_personales_v1").updateOne({},{});throw Error("NO_EJECUTAR")');const r=A.auditarProyecto(root);assert.equal(r.length,1);assert.equal(r[0].archivo,"services/nativo.cjs");});
