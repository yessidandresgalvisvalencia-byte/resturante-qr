"use strict";
const fs=require("node:fs"),path=require("node:path"),Module=require("node:module");
if(process.env.NODE_ENV!=="test"||process.env.FP_MONGOOSE_CANDIDATO_PRUEBA!=="SOLO_COPIA_PERSONAL")throw Error("Sólo ensayo explícito");
const destino=process.env.FP_MONGOOSE_CANDIDATO_MODULO;
if(!destino||!path.isAbsolute(destino))throw Error("Módulo aislado absoluto requerido");
const C=path.resolve(__dirname,"../../../modules/finanzas-personales/compatibilidad"),root=path.resolve(__dirname,"../../.."),M=require(C+"/mongooseParcheSelectivoV81.cjs"),P=require(C+"/perfilMongoose9135V81.json"),crypto=require("node:crypto");
const manifest=fs.readFileSync(root+"/package.json"),original=fs.readFileSync(root+"/package-lock.json"),h=b=>crypto.createHash("sha256").update(b).digest("hex"),source=h(original)===P.candidatoSHA256?M.reconstruir(original,manifest):original,lock=M.preparar(source,manifest);
const leer=fs.readFileSync,resolver=Module._resolveFilename;
let informe;
try{
 Module._resolveFilename=function(r,...args){if(r==="mongoose")return resolver.call(this,destino,...args);if(r==="mongoose/package.json")return resolver.call(this,path.join(destino,"package.json"),...args);return resolver.call(this,r,...args);};
 fs.readFileSync=function(p,...a){if(path.resolve(String(p))===root+"/package-lock.json")return Buffer.from(lock);return leer.call(this,p,...a);};
 informe=require(C+"/matrizBackendV81.cjs").matrizCandidatoMongoose();
}finally{fs.readFileSync=leer;Module._resolveFilename=resolver;}
if(h(fs.readFileSync(root+"/package-lock.json"))!==h(original))throw Error("Fuente modificada");
process.stdout.write(JSON.stringify({metodo:"Módulo externo real; lock candidato en memoria; sin npm ci de aplicación",...informe},null,2)+"\n");
