"use strict";
const fallo=()=>Object.assign(new Error("Especificación de índice no admitida; conservar fuentes y respaldo sin normalizar ni reparar"),{code:"RESPALDO_PERSONAL_RECHAZADO"});
const objeto=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&Reflect.ownKeys(x).every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return typeof k==="string"&&d.enumerable&&Object.hasOwn(d,"value");});
// El manifiesto cifra JSON para metadatos; no convertir Date/Regex/BSON/undefined
// a otra semántica de filtro. Los documentos financieros conservan su BSON aparte.
function jsonSinConversion(v,estado={n:0},profundidad=0){
 if(++estado.n>4096||profundidad>32)throw fallo();
 if(v===null||typeof v==="string"||typeof v==="boolean")return;
 if(typeof v==="number"&&Number.isFinite(v)&&!Object.is(v,-0))return;
 if(Array.isArray(v)){if(Reflect.ownKeys(v).some(k=>k!=="length"&&(typeof k!=="string"||!/^\d+$/.test(k)||String(Number(k))!==k||Number(k)>=v.length||!Object.getOwnPropertyDescriptor(v,k).enumerable||!Object.hasOwn(Object.getOwnPropertyDescriptor(v,k),"value"))))throw fallo();for(let i=0;i<v.length;i++){if(!Object.hasOwn(v,i))throw fallo();jsonSinConversion(v[i],estado,profundidad+1);}return;}
 if(!objeto(v))throw fallo();
 for(const k of Object.keys(v))jsonSinConversion(v[k],estado,profundidad+1);
}
function validarIndice(i,{servidor=false}={}){
 if(objeto(i)&&Object.hasOwn(i,"expireAfterSeconds"))throw Object.assign(new Error("TTL prohibido en este alcance; conservar fuentes y respaldo"),{code:"RESPALDO_PERSONAL_RECHAZADO"});
 const admitidas=["key","name","unique","sparse","partialFilterExpression","collation","hidden",...(servidor?["v"]:[])];
 if(!objeto(i)||Object.keys(i).some(k=>!admitidas.includes(k))||typeof i.name!=="string"||!i.name||!objeto(i.key)||!Object.keys(i.key).length||Object.keys(i.key).some(k=>!k||k.includes("\0"))||Object.values(i.key).some(v=>![1,-1,"hashed"].includes(v)))throw fallo();
 if(Object.hasOwn(i,"v")&&i.v!==2)throw fallo();
 for(const k of ["unique","sparse","hidden"])if(Object.hasOwn(i,k)&&typeof i[k]!=="boolean")throw fallo();
 for(const k of ["partialFilterExpression","collation"])if(Object.hasOwn(i,k)){
  if(!objeto(i[k])||!Object.keys(i[k]).length)throw fallo();
  jsonSinConversion(i[k]);
 }
 return true;
}
module.exports={validarIndice};
