"use strict";
const assert=require("node:assert/strict"),M=require("./mongooseParcheSelectivoV81.cjs");
function verificar({lock,manifest,versionInstalada,mongoose,entorno}){
 assert.equal(entorno.NODE_ENV,"test","Ensayo sólo en test");
 assert.equal(entorno.FP_MONGOOSE_CANDIDATO_PRUEBA,"SOLO_COPIA_PERSONAL","Copia personal explícita requerida");
 M.reconstruir(lock,manifest);
 assert.equal(versionInstalada,"9.13.5","Paquete instalado fuera de perfil");
 assert.equal(mongoose.version,versionInstalada,"Módulo cargado distinto del paquete");
 assert.ok(Array.isArray(mongoose.connections)&&mongoose.connections.length>0,"Conexiones no verificables");
 assert.ok(mongoose.connections.every(c=>c&&c.readyState===0),"Conexión previa no permitida");
 return Object.freeze({perfil:"ENSAYO_MONGOOSE_9135_V1",versionInstalada,manifestVerificado:true,certificaBinario:false,certificaServidorCompleto:false,autorizaProduccion:false});
}
module.exports={verificar};
