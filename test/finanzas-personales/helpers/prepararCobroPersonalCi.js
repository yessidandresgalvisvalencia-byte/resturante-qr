"use strict";
const assert=require('node:assert/strict');
function validarDestino(uri,env=process.env){
 if(env.NODE_ENV!=='test'||env.GRUK_TEST_DB_CONFIRM!=='SOLO_PRUEBAS_LOCALES')throw Error('COBRO_CI_REQUIERE_CONFIRMACION_LOCAL');
 let u;try{u=new URL(uri);}catch{throw Error('COBRO_CI_DESTINO_NO_PERMITIDO');}
 if(u.protocol!=='mongodb:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||!['','27017'].includes(u.port)||u.username||u.password||!['/','/gruk_cobros_ci'].includes(u.pathname))throw Error('COBRO_CI_DESTINO_NO_PERMITIDO');
 return{dbName:'gruk_cobros_ci'};
}
async function preparar({modelos,db,provisionar}){
 assert.ok(Array.isArray(modelos)&&modelos.length&&modelos.every(m=>typeof m.init==='function'));
 assert.equal(typeof provisionar,'function');await Promise.all(modelos.map(m=>m.init()));
 const r=await provisionar(db,{modelos});return{modelos:modelos.length,...r};
}
module.exports={validarDestino,preparar};
