"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),V=require("../../modules/finanzas-personales/services/conversacionPersonal.service"),C=require("../../modules/finanzas-personales/models/contextoConversacionalPersonal.model"),T=require("../../modules/finanzas-personales/models/turnoConversacionalPersonal.model"),S=require("../../modules/finanzas-personales/services/simuladorCuotasMaster.service"),I=require("../../modules/finanzas-personales/services/interpreteFinanciero.service"),M=require("../../modules/finanzas-personales/services/masterAsesorPersonal.service");
const now=Date.parse("2026-12-28T10:00:00Z"),week=7*86400000;
for(const [nombre,creadoEn,vigente]of [["ahora",new Date(now),true],["dentro",new Date(now-week+1),true],["limite",new Date(now-week),false],["vencida",new Date(now-week-1),false],["futura",new Date(now+1),false],["invalida","sin fecha",false],["ausente",undefined,false],["numero",now,false]])test("vigencia de contexto compra: "+nombre,async()=>{
 const keys=[[C,"findOne"],[T,"find"],[S,"responder"],[I,"interpretarSegmento"],[M,"orientar"],[Date,"now"]],old=keys.map(([o,k])=>o[k]);try{
 Date.now=()=>now;const query=v=>({sort(){return this;},limit(){return this;},select(){return this;},lean:async()=>v});
 C.findOne=()=>query({ultimaCompraPlanificada:{creadoEn,descripcion:"Compra histórica"}});T.find=()=>query([]);S.responder=()=>null;I.interpretarSegmento=()=>null;let llamadas=0;M.orientar=async()=>{llamadas++;return{respuesta:"Consulta actual",datos:{soloLectura:true}};};
 const r=await V.procesar("a".repeat(24),{texto:"mis obligaciones"});assert.equal(llamadas,vigente?0:1);assert.equal(r.requiereAprobacion,false);if(!vigente)assert.equal(r.mensaje,"Consulta actual");
 }finally{keys.forEach(([o,k],i)=>o[k]=old[i]);}
});
