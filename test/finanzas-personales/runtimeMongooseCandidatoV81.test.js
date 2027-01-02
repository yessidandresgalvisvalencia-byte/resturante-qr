"use strict";
const baseWs=b=>require("../../modules/finanzas-personales/compatibilidad/wsParcheSelectivoV81.cjs").normalizar(b)?.bytes||b;
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const D="../../modules/finanzas-personales/compatibilidad/",M=require(D+"mongooseParcheSelectivoV81.cjs"),V=require(D+"runtimeMongooseCandidatoV81.cjs"),P=require(D+"perfilMongoose9135V81.json");
const manifest=fs.readFileSync(path.resolve(__dirname,"../../package.json")),actual=baseWs(fs.readFileSync(path.resolve(__dirname,"../../package-lock.json")));
const source=require("node:crypto").createHash("sha256").update(actual).digest("hex")===P.candidatoSHA256?M.reconstruir(actual,manifest):actual;
const lock=M.preparar(source,manifest);
function entrada(){return{lock:Buffer.from(lock),manifest:Buffer.from(manifest),versionInstalada:"9.13.5",mongoose:{version:"9.13.5",connections:[{readyState:0}]},entorno:{NODE_ENV:"test",FP_MONGOOSE_CANDIDATO_PRUEBA:"SOLO_COPIA_PERSONAL"}};}
test("perfil explícito conserva fuentes y no certifica binario ni producción",()=>{const e=entrada(),antes=Buffer.from(e.lock),r=V.verificar(e);assert.equal(r.versionInstalada,"9.13.5");assert.equal(r.manifestVerificado,true);for(const k of ["certificaBinario","certificaServidorCompleto","autorizaProduccion"])assert.equal(r[k],false);assert.ok(Object.isFrozen(r));assert.deepEqual(e.lock,antes);});
for(const [id,mutar]of Object.entries({
 entorno:e=>e.entorno.NODE_ENV="production",consentimiento:e=>delete e.entorno.FP_MONGOOSE_CANDIDATO_PRUEBA,
 manifest:e=>e.manifest=Buffer.concat([e.manifest,Buffer.from(" ")]),lock:e=>e.lock=Buffer.concat([e.lock,Buffer.from(" ")]),
 paquete:e=>e.versionInstalada="9.13.4",modulo:e=>e.mongoose.version="9.13.4",
 conexion:e=>e.mongoose.connections[0].readyState=1,conectando:e=>e.mongoose.connections.push({readyState:2}),
 sinConexiones:e=>e.mongoose.connections=[],estadoAusente:e=>e.mongoose.connections=[{}]
}))test("rechaza "+id,()=>{const e=entrada();mutar(e);assert.throws(()=>V.verificar(e));});
test("matriz por defecto no admite lock candidato",()=>{const B=require(D+"matrizBackendV81.cjs"),read=fs.readFileSync;fs.readFileSync=function(p,...a){if(path.resolve(String(p))===path.resolve(__dirname,"../../package-lock.json"))return lock;return read.call(this,p,...a);};try{assert.throws(()=>B.matriz(),/Lock no verificado/);}finally{fs.readFileSync=read;}});
