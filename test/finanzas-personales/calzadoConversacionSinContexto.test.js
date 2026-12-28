"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),V=require("../../modules/finanzas-personales/services/conversacionPersonal.service"),M=require("../../modules/finanzas-personales/services/masterAsesorPersonal.service"),C=require("../../modules/finanzas-personales/models/contextoConversacionalPersonal.model"),T=require("../../modules/finanzas-personales/models/turnoConversacionalPersonal.model");
for(const texto of ["quiero comprar zapatos por 100 mil","quiero comprar tenis"])test("calzado explícito no usa memoria global: "+texto,async()=>{
 const keys=[[M,"orientar"],[C,"findOneAndUpdate"],[C,"findOne"],[T,"find"]],old=keys.map(([o,k])=>o[k]);try{
 for(const[o,k]of keys)o[k]=()=>assert.fail("No debe llamar "+k);
 M.orientar=async(u,t,opts)=>{assert.equal(t,texto);assert.deepEqual(opts,{turnos:[],guardarContexto:false});return{respuesta:"Respuesta validada",datos:{afectaCaja:false}};};
 for(const usuarioId of ["a".repeat(24),"b".repeat(24)]){const r=await V.procesar(usuarioId,{texto});assert.equal(r.mensaje,"Respuesta validada");assert.equal(r.requiereAprobacion,false);}
 M.orientar=async()=>{throw Error("FUENTE_NO_DISPONIBLE");};await assert.rejects(V.procesar("a".repeat(24),{texto}),/FUENTE_NO_DISPONIBLE/);
 }finally{keys.forEach(([o,k],i)=>o[k]=old[i]);}
});
