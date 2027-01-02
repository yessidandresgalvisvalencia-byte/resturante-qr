"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),V=require("../../modules/finanzas-personales/services/conversacionPersonal.service"),G=require("../../modules/finanzas-personales/services/gastoInteligentePersonal.service"),M=require("../../modules/finanzas-personales/services/masterAsesorPersonal.service"),C=require("../../modules/finanzas-personales/models/contextoConversacionalPersonal.model"),T=require("../../modules/finanzas-personales/models/turnoConversacionalPersonal.model");
for(const texto of ["quiero comprar zapatos por 100 mil","quiero comprar tenis"])test("calzado explícito conserva contrato compra sin memoria: "+texto,async()=>{
 const keys=[[G,"evaluar"],[M,"orientar"],[C,"findOneAndUpdate"],[C,"findOne"],[T,"find"]],old=keys.map(([o,k])=>o[k]);try{
 for(const[o,k]of keys)o[k]=()=>assert.fail("No debe llamar "+k);
 let llamadas=0;G.evaluar=async(u,entrada)=>{llamadas++;assert.deepEqual(entrada,{montoMinor:100000,obligatorio:false});return{mensaje:"Evaluación verificada",estado:"CABE"};};
 for(const usuarioId of ["a".repeat(24),"b".repeat(24)]){const r=await V.procesar(usuarioId,{texto});assert.equal(r.requiereAprobacion,false);assert.equal(r.analisis.afectaCaja,false);assert.equal(r.analisis.estado,texto.includes("100 mil")?"CABE":"FALTAN_DATOS_COMPRA");}
 assert.equal(llamadas,texto.includes("100 mil")?2:0);
 if(llamadas){G.evaluar=async()=>{throw Error("FUENTE_NO_DISPONIBLE");};await assert.rejects(V.procesar("a".repeat(24),{texto}),/FUENTE_NO_DISPONIBLE/);}
 }finally{keys.forEach(([o,k],i)=>o[k]=old[i]);}
});
