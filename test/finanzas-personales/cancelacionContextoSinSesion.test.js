"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const V=require("../../modules/finanzas-personales/services/conversacionPersonal.service"),C=require("../../modules/finanzas-personales/models/contextoConversacionalPersonal.model"),T=require("../../modules/finanzas-personales/models/turnoConversacionalPersonal.model"),S=require("../../modules/finanzas-personales/services/simuladorCuotasMaster.service");
for(const texto of ["cancelar","olvida esa compra","ya no quiero comprarlos","no los voy a comprar"])test("cancelación sin referencia no borra contexto de otra sesión: "+texto,async()=>{
 const keys=[[C,"findOne"],[C,"updateOne"],[C,"findOneAndUpdate"],[T,"find"],[S,"responder"]],old=keys.map(([o,k])=>o[k]);
 try{for(const[o,k]of keys)o[k]=()=>assert.fail("No debe llamar "+k);
 for(const usuarioId of ["a".repeat(24),"b".repeat(24)])for(const canal of ["TEXTO","VOZ"]){const r=await V.procesar(usuarioId,{texto,canal},{session:{}});
 assert.equal(r.requiereAprobacion,false);assert.equal(r.analisis.requiereAclaracion,true);assert.equal(r.analisis.afectaCaja,false);assert.equal(Object.hasOwn(r,"borrador"),false);assert.match(r.mensaje,/referencia/);assert.ok(r.mensaje.split("\n").length<=6);}
 }finally{keys.forEach(([o,k],i)=>o[k]=old[i]);}
});
