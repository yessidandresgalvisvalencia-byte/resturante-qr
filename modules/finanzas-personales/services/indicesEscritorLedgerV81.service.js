"use strict";
const Evento=require("../models/eventoV81.model"),Cabeza=require("../models/cabezaV81.model");
const falla=()=>Object.assign(Error("Índices del escritor V81 no verificados; conserva la misma referencia"),{statusCode:503,codigo:"INDICES_LEDGER_V81_NO_VERIFICADOS"});
function indice(x,campos,parcial){
 if(!x||typeof x!=="object"||Array.isArray(x)||x.unique!==true||![undefined,false].includes(x.sparse)||x.collation!==undefined||x.expireAfterSeconds!==undefined||!x.key||Array.isArray(x.key)||Object.keys(x.key).join(",")!==campos||Object.values(x.key).some(v=>v!==1))return false;
 if(parcial===undefined)return x.partialFilterExpression===undefined;
 const p=x.partialFilterExpression;return p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).join(",")==="tipo"&&p.tipo===parcial;
}
function validar(eventos,cabezas,tipo){
 if(!Array.isArray(eventos)||!Array.isArray(cabezas)||!eventos.some(x=>indice(x,"usuarioId,eventId"))||!eventos.some(x=>indice(x,"usuarioId,version"))||!cabezas.some(x=>indice(x,"usuarioId"))||tipo==="ANULACION"&&!eventos.some(x=>indice(x,"usuarioId,corrigeId,tipo","ANULACION")))throw falla();
 return true;
}
// listIndexes no está permitido dentro de la transacción. No cachear esta fotografía.
// La aplicación solo inspecciona: nunca crea, reemplaza ni elimina índices.
async function exigir(tipo){let eventos,cabezas;try{[eventos,cabezas]=await Promise.all([Evento.collection.indexes(),Cabeza.collection.indexes()]);}catch{throw falla();}validar(eventos,cabezas,tipo);}
module.exports={exigir,validar};
