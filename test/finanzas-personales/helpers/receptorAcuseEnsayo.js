"use strict";
const {personalEventBus,PERSONAL_EVENTS}=require("../../../modules/finanzas-personales/events/eventBusPersonal");
// Receptor explícito para ensayos de Mongo/publicador; no acredita entrega a UI.
async function conReceptorAcuseEnsayo(fn){const recibir=async()=>{},nombres=Object.values(PERSONAL_EVENTS);for(const n of nombres)personalEventBus.on(n,recibir);try{return await fn();}finally{for(const n of nombres)personalEventBus.off(n,recibir);}}
module.exports={conReceptorAcuseEnsayo};
