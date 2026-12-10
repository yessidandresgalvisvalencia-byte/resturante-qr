"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {validarOrigen,probarRespaldoAisladoAutorizado}=require("./helpers/respaldoAisladoAutorizado");
const uri="mongodb://127.0.0.1:27018/gruk_v81_test_privilegios",base="gruk_v81_test_privilegios";
test("respaldo de CI solo admite origen efímero exacto sin URI alternativa",()=>{
 assert.doesNotThrow(()=>validarOrigen(uri,base,"test"));
 for(const u of [uri+"?authSource=admin",uri+"#otro",uri.replace("127.0.0.1","localhost"),uri.replace("27018","27017"),uri.replace(base,"produccion"),uri.replace("mongodb://","mongodb://u:p@"),uri.replace("mongodb:","mongodb+srv:")])assert.throws(()=>validarOrigen(u,base,"test"));
 assert.throws(()=>validarOrigen(uri,"produccion","test"));assert.throws(()=>validarOrigen(uri,base,"production"));
});
test("origen no permitido falla antes de consultar cliente, provisionar o desconectar",async()=>{
 let leido=0;const db={databaseName:"produccion",get client(){leido++;throw Error("NO_CONSULTAR");}};
 await assert.rejects(probarRespaldoAisladoAutorizado({db,uri,password:"fixture"}),/Origen de ensayo no permitido/);assert.equal(leido,0);
});
test("receptor explícito da acuse y se retira incluso si falla el ensayo",async()=>{
 const {personalEventBus:bus,PERSONAL_EVENTS}=require("../../modules/finanzas-personales/events/eventBusPersonal"),{conReceptorAcuseEnsayo}=require("./helpers/receptorAcuseEnsayo"),nombres=Object.values(PERSONAL_EVENTS),antes=nombres.map(n=>bus.listenerCount(n));
 const aviso={eventId:"ensayo-aislado",usuarioId:"a".repeat(24),payload:{sintetico:true}};
 await assert.rejects(conReceptorAcuseEnsayo(async()=>{const r=await bus.emitFinancialConAcuse("GASTO_REGISTRADO",aviso);assert.equal(r.eventId,aviso.eventId);assert.ok(r.consumidoresConfirmados>=1);throw Error("FALLO_ENSAYO");}),/FALLO_ENSAYO/);
 assert.deepEqual(nombres.map(n=>bus.listenerCount(n)),antes);
});
