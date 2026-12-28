"use strict";
const permitidas=new Set("interés intereses cargo cargos total totales cuota cuotas en de y son peso pesos cop luca lucas mil k palo palos barra barras millón millones m mensual anual quincenal diario semanal".split(" "));
function esFragmentoCostos(texto){
 if(typeof texto!=="string"||texto.length>500)return false;
 const q=texto.normalize("NFC").trim().toLowerCase();
 if(!/^(?:inter[eé]s(?:es)?\b|cargos?\b|(?:en\s+)?\d)/u.test(q)||!/\d/.test(q)||/[^\p{L}\d\s$.,;:=()%+\-−*/¿?]/u.test(q))return false;
 const palabras=q.match(/[\p{L}]+/gu)||[];
 return palabras.some(x=>["interés","interes","intereses","cargo","cargos","cuota","cuotas"].includes(x))&&palabras.every(x=>permitidas.has(x)||x==="interes");
}
function aclarar(){return{tipo:"REFERENCIA_AMBIGUA",respuesta:"🟡 Esos datos no identifican por sí solos una decisión.\nNo puedo vincularlos a una compra o deuda sin una referencia explícita.\nAcción: envía la pregunta completa con el precio o la deuda concreta.",datos:{requiereAclaracion:true,soloLectura:true,afectaCaja:false}};}
module.exports={esFragmentoCostos,aclarar};
