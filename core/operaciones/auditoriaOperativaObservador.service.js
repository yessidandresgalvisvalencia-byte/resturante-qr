"use strict";
// MongoDB change streams observe committed writes, including writes outside HTTP routes.
// A stream interruption is not evidence that no changes happened.
const FUENTES=Object.freeze(["Inventario","MovimientoInventario","Venta","Compra","AsistenciaLaboral","Pedido"]);
const oid=v=>/^[a-f0-9]{24}$/.test(String(v??""));
function crearObservadorOperativo({modelos,avisar,onError=()=>{}}={}){
 if(!modelos||typeof avisar!=="function")throw Error("CONFIGURACION_INVALIDA");
 const streams=new Map();
 let cerrado=false;
 function iniciar(){
  if(cerrado)return;
  for(const nombre of FUENTES){
   if(streams.has(nombre)||!modelos[nombre])continue;
   let stream;
   try{
    stream=modelos[nombre].watch([{$match:{operationType:{$in:["insert","update","replace"]}}}],{fullDocument:"updateLookup",maxAwaitTimeMS:1000});
    streams.set(nombre,stream);
    stream.on("change",c=>{
     try{
      const d=c?.fullDocument;
      if(!d||!oid(d.empresaId)||!oid(d.sedeId))return;
      avisar({eventName:"OPERATIVA_PEDIDO_CONFIRMADO",payload:{empresaId:String(d.empresaId),sedeId:String(d.sedeId)}});
     }catch{onError(nombre);}
    });
    const fallar=()=>{if(streams.get(nombre)!==stream)return;streams.delete(nombre);void Promise.resolve(stream.close()).catch(()=>{});onError(nombre);};
    stream.on("error",fallar);stream.on("close",fallar);stream.on("end",fallar);
   }catch{streams.delete(nombre);onError(nombre);}
  }
 }
 async function cerrar(){cerrado=true;const xs=[...streams.values()];streams.clear();await Promise.allSettled(xs.map(s=>s.close()));}
 return {iniciar,cerrar,activas:()=>streams.size};
}
module.exports={FUENTES,crearObservadorOperativo};
