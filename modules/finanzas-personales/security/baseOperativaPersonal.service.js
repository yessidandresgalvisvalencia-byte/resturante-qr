"use strict";
const {CUARENTENA_ACTUAL,nombreDestino}=require("../services/politicaRecuperacionPersonal.service");
const RESERVADAS=Object.freeze(["__gruk_restore_guard",...CUARENTENA_ACTUAL.map(n=>nombreDestino(39,n))]);
const error=codigo=>Object.assign(new Error(codigo),{code:codigo});
// Solo catálogo: no lee credenciales ni altera el destino. Cualquier marca bloquea,
// incluso vacía o con estado VERIFICADO heredado; no existe aprobación por variable.
async function exigirBaseOperativa(db){
 let rows;
 try{
  if(!db||typeof db.listCollections!=="function")throw Error();
  rows=await db.listCollections({name:{$in:RESERVADAS}},{nameOnly:true,authorizedCollections:false,maxTimeMS:5000}).toArray();
  if(!Array.isArray(rows)||rows.some(r=>!r||!RESERVADAS.includes(r.name)))throw Error();
 }catch{throw error("ESTADO_RECUPERACION_NO_VERIFICABLE");}
 if(rows.length)throw error("BASE_RESTAURADA_EN_CUARENTENA");
 return{version:1,estado:"SIN_MARCAS_DE_RESTAURACION",certificaRecuperacion:false};
}
module.exports={RESERVADAS,exigirBaseOperativa};
