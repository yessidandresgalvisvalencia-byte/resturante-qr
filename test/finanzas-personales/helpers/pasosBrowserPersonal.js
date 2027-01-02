"use strict";
// Sólo etiquetas constantes; nunca inspeccionar argumentos, retornos o errores.
function observarPasos(context,actual){
 if(!actual()?.iniciar)return context;
 const envolver=(obj,k,etiqueta)=>{if(typeof obj[k]!=="function")return;const original=obj[k];obj[k]=async function(...args){const s=actual(),n=s?.iniciar?.(etiqueta);try{const valor=await Reflect.apply(original,this,args);if(n!=null)s.paso(etiqueta,"FIN",n);return valor;}catch(error){if(n!=null)s.paso(etiqueta,"ERROR",n);throw error;}};};
 envolver(context,"close","CONTEXTO_CERRAR");
 const abrir=context.newPage;
 if(typeof abrir==="function")context.newPage=async function(...args){const page=await Reflect.apply(abrir,this,args);for(const [k,e]of [["evaluate","EVALUAR"],["waitForFunction","ESPERAR_FUNCION"],["reload","RECARGAR"]])envolver(page,k,e);return page;};
 return context;
}
module.exports={observarPasos};
