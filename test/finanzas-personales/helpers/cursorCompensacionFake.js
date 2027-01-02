"use strict";
// Adaptador explícito de fixtures: el código productivo sigue usando solo driver raw.
const assert=require("node:assert/strict"),mongoose=require("mongoose");
function desdeModelo(modelo,{alCerrar}={}){return(filtro,opciones)=>{
 assert.equal(opciones.raw,true);assert.equal(opciones.session.inTransaction(),true);
 let orden,limite,plazo;
 return{sort(v){orden=v;return this;},hint(v){assert.deepEqual(v,{usuarioId:1,secuencia:1});return this;},limit(v){limite=v;return this;},batchSize(v){assert.equal(v,1);return this;},maxTimeMS(v){plazo=v;return this;},async *[Symbol.asyncIterator](){
  const rows=await modelo.find(filtro).sort(orden).limit(limite).maxTimeMS(plazo).session(opciones.session).lean();
  for(const r of rows)yield mongoose.mongo.BSON.serialize({...r,_id:Object.hasOwn(r,"_id")?r._id:new mongoose.Types.ObjectId()});
 },async close(){if(alCerrar)await alCerrar();}};
};}
module.exports={desdeModelo};
