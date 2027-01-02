"use strict";
// Ejecutar únicamente dentro de una copia con npm ci del candidato exacto.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const ROOT=path.resolve(__dirname,"../../.."),C=path.join(ROOT,"modules/finanzas-personales/compatibilidad");
if(process.env.NODE_ENV!=="test"||process.env.FP_MONGOOSE_CANDIDATO_PRUEBA!=="SOLO_COPIA_PERSONAL")throw Error("Ensayo explícito requerido");
if(process.versions.node.split(".")[0]!=="20")throw Error("Node20 requerido");
const raw=fs.readFileSync(path.join(ROOT,"package-lock.json")),manifest=fs.readFileSync(path.join(ROOT,"package.json")),sha=b=>crypto.createHash("sha256").update(b).digest("hex");
require(C+"/mongooseParcheSelectivoV81.cjs").reconstruir(raw,manifest);
const informe=require(C+"/matrizBackendV81.cjs").matrizCandidatoMongoose();
if(sha(fs.readFileSync(path.join(ROOT,"package-lock.json")))!==sha(raw)||sha(fs.readFileSync(path.join(ROOT,"package.json")))!==sha(manifest))throw Error("Fuentes modificadas");
process.stdout.write(JSON.stringify({metodo:"Resolución nativa de módulos; lock candidato real; sin sustitución de fs ni Module",lockSHA256:sha(raw),manifestSHA256:sha(manifest),...informe},null,2)+"\n");
