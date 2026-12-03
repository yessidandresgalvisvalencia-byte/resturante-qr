"use strict";
const mongoose=require("mongoose"),ciclo=require("./cicloMetaPersonal.service"),home=require("./homePersonal.service"),disponible=require("./disponibleConversacionalPersonal.service");
const interno=Symbol("simulacionAporteMeta"),falla=(m,c=503)=>Object.assign(Error(m),{statusCode:c,[interno]:true}),money=n=>new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(n);
const limites={soloLectura:true,simulacion:true,afectaCaja:false,autorizaGasto:false,autorizaAporte:false,creaReserva:false,cuentaVinculada:false};
async function consultar(usuarioId,metaId,input,{ahora=new Date()}={}){
 if(!mongoose.isObjectIdOrHexString(usuarioId)||!mongoose.isObjectIdOrHexString(metaId)||!input||Object.getPrototypeOf(input)!==Object.prototype||Object.keys(input).sort().join(",")!=="montoMinor,versionMeta"||!Number.isSafeInteger(input.montoMinor)||input.montoMinor<1||typeof input.versionMeta!=="string"||!/^[a-f0-9]{64}$/.test(input.versionMeta)||!(ahora instanceof Date)||!Number.isFinite(+ahora))throw falla("Consulta meta, importe positivo en pesos enteros y versión vigentes",400);
 const u=String(usuarioId).toLowerCase(),id=String(metaId).toLowerCase(),montoMinor=input.montoMinor,versionMeta=input.versionMeta,corte=new Date(+ahora);
 if(mongoose.connection.readyState!==1)throw falla("Simulación no disponible; no se separó dinero");
 let session,resultado,error=null;
 try{
  session=await mongoose.startSession();await session.withTransaction(async()=>{
   const c=await ciclo.contexto(u,session),m=c.metas.find(x=>String(x._id)===id);
   if(!m||String(m.userId)!==u)throw falla("Meta no encontrada para tu usuario",404);
   if(m.editable!==true||m.retirada!==false||m.estado!=="ACTIVA")throw falla("Revisa, adopta o restaura la meta antes de simular un aporte",409);
   if(ciclo.versionMeta(m)!==versionMeta)throw falla("La meta cambió; actualiza su versión antes de simular",409);
   if(!Number.isSafeInteger(m.objetivo)||m.objetivo<1||!Number.isSafeInteger(m.acumulado)||m.acumulado<0||m.acumulado>m.objetivo)throw falla("Declaración de meta no verificable",409);
   const pendienteDeclaradoMinor=Number(BigInt(m.objetivo)-BigInt(m.acumulado)),base={...limites,usuarioId:u,metaId:id,versionMeta,montoPropuestoMinor:montoMinor,moneda:"COP",unidad:"PESOS_ENTEROS",corte:corte.toISOString(),acumuladoEsDeclarado:true,pendienteDeclaradoMinor,superaPendienteDeclarado:montoMinor>pendienteDeclaradoMinor};
   const h=await home.obtenerEnSesion(u,new Date(+corte),session),v=disponible.validar(h,corte);
   if(!v.autorizado){resultado={...base,estado:"FALTAN_DATOS",motivo:v.codigo,disponibleActualMinor:null,disponibleSimuladoMinor:null,faltanteMinor:null,mensaje:"🟡 No puedo calcular este aporte sin evidencia financiera suficiente.\nEl acumulado declarado no prueba que haya dinero separado.\nEsta consulta no reserva dinero ni confirma una transferencia.\nAcción: "+v.accion};return;}
   const actual=v.datos.disponibleHoyMinor,diferencia=BigInt(actual)-BigInt(montoMinor),cabe=diferencia>=0n;
   resultado={...base,estado:cabe?"DENTRO_DISPONIBLE_SIMULADO":"SUPERA_DISPONIBLE",disponibleActualMinor:actual,disponibleSimuladoMinor:cabe?Number(diferencia):null,faltanteMinor:cabe?0:Number(-diferencia),ingresoPrevistoGarantizado:false,mensaje:[(cabe?"🟡":"🔴")+" Simular separar "+money(montoMinor)+": "+(cabe?"quedarían "+money(Number(diferencia))+" del disponible registrado.":"supera el disponible registrado por "+money(Number(-diferencia))+"."),"El acumulado es una declaración; no se usa como dinero disponible.","No reserva dinero, vincula cuenta ni confirma transferencia o costos bancarios.",base.superaPendienteDeclarado?"El importe también supera el pendiente declarado de la meta.":"El próximo ingreso previsto no se cuenta como dinero recibido ni se garantiza.","Es una lectura al corte; nuevos movimientos cambian el resultado.","Acción: "+(cabe?"revisa la simulación antes de definir un aporte real.":"reduce el importe propuesto y protege compromisos y colchón.")].join("\n")};
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
 }catch(e){error=e?.[interno]?e:falla("No se pudo verificar la simulación; no se separó dinero");}
 finally{if(session)try{await session.endSession();}catch{error=falla("No se pudo cerrar la verificación; no se confirma la simulación");}}
 if(error)throw error;return resultado;
}
module.exports={consultar};
