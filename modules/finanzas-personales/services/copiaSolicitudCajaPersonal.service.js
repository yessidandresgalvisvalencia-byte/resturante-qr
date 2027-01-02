"use strict";
const {Types}=require("mongoose");
// Una admisión usa el mismo valor durante índices, reintentos y commit.
// No invocar getters/toJSON ni conservar Date/ObjectId/Buffer del llamador.
function copiarSolicitudCaja(usuarioId,input,idMovimiento=null){
 const fallo=()=>Object.assign(new Error("Solicitud de caja inválida o fuera de capacidad"),{statusCode:400});
 let nodos=0,bytes=0;const ruta=new Set();
 function cargar(n){bytes+=n;if(bytes>1024*1024)throw fallo();}
 function copiar(v,prof=0){
  if(++nodos>10000||prof>20)throw fallo();
  if(v===null||v===undefined||typeof v==="boolean")return v;
  if(typeof v==="string"){cargar(Buffer.byteLength(v,"utf8"));return v;}
  if(typeof v==="number"){if(!Number.isFinite(v))throw fallo();return v;}
  if(typeof v!=="object"||ruta.has(v))throw fallo();
  const proto=Object.getPrototypeOf(v);
  if(proto===Date.prototype){const tiempo=Date.prototype.getTime.call(v);if(!Number.isFinite(tiempo))throw fallo();return new Date(tiempo);}
  if(proto===Types.ObjectId.prototype){
   const limpio=Object.create(proto);ruta.add(v);
   try{for(const k of Reflect.ownKeys(v)){
    const d=Object.getOwnPropertyDescriptor(v,k);
    if(typeof k!=="string"||!d||!Object.hasOwn(d,"value"))throw fallo();
    Object.defineProperty(limpio,k,{value:copiar(d.value,prof+1)});
   }
   cargar(12);return new Types.ObjectId(Types.ObjectId.prototype.toHexString.call(limpio));
   }finally{ruta.delete(v);}
  }
  if(Buffer.isBuffer(v)){cargar(v.length);return Buffer.from(v);}
  const array=Array.isArray(v);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw fallo();
  if(array&&v.length>10000)throw fallo();
  const salida=array?[]:Object.create(proto);ruta.add(v);
  try{for(const clave of Reflect.ownKeys(v)){
   if(array&&clave==="length")continue;
   if(typeof clave!=="string")throw fallo();
   const d=Object.getOwnPropertyDescriptor(v,clave);
   if(!d||!Object.hasOwn(d,"value")||!d.enumerable)throw fallo();
   cargar(Buffer.byteLength(clave,"utf8"));
   Object.defineProperty(salida,clave,{value:copiar(d.value,prof+1),enumerable:true,writable:true,configurable:true});
  }}finally{ruta.delete(v);}
  if(array)salida.length=v.length;
  return salida;
 }
 if(!input||typeof input!=="object"||Array.isArray(input))throw fallo();
 try{return {usuarioId:copiar(usuarioId),input:copiar(input),idMovimiento:copiar(idMovimiento)};}
 catch(_){throw fallo();}
}
module.exports={copiarSolicitudCaja};
