"use strict";
const G=require("./gastoInteligentePersonal.service"),{importeExacto}=require("./cuentaPorCobrarInterpretada.service");
function esConsultaCompra(t){return typeof t==="string"&&/\b(?:puedo comprar|me conviene comprar|vale la pena comprar)\b/i.test(t);}
function interpretar(texto){
 if(typeof texto!=="string"||!texto.trim()||texto.length>5000)throw Object.assign(new Error("Consulta de compra inválida"),{statusCode:400});
 const t=texto.normalize("NFC").replace(/\s+/g," ").trim(),q=t.toLowerCase(),faltantes=[];
 const agregar=k=>{if(!faltantes.includes(k))faltantes.push(k);};
 const importes=[...t.matchAll(/(?:\$\s*)?(?:\d+(?:[.,]\d+)*|un|una)\s*(?:pesos?|COP|lucas?|mil|k|palos?|barras?|mill[oó]n|millones|m)\b|\$\s*\d+(?:[.,]\d+)*/giu)];
 const grupos={precio:[],intereses:[],cargos:[]};
 for(const m of importes){
  const antes=t.slice(0,m.index),etiqueta=/(inter[eé]s(?:es)?|cargos?)(?:\s+totales?)?\s*(?:(?:de|por|son)\s*)?[:=]?\s*$/i.exec(antes),tipo=etiqueta?/^cargo/i.test(etiqueta[1])?"cargos":"intereses":"precio";
  let valor=null;
  if(!/[-+−]\s*$/.test(antes)&&!/[\p{L}\p{N}_.,]$/u.test(antes))try{valor=tipo!=="precio"&&/^(?:\$\s*0(?:\s*(?:pesos?|COP))?|0\s*(?:pesos?|COP|lucas?|mil|k|palos?|barras?|mill[oó]n|millones|m))$/i.test(m[0].trim())?0:importeExacto(m[0]);}catch{}
  grupos[tipo].push(valor);
 }
 const aproximado=/(?:^|[^\p{L}\p{N}_])(?:m[aá]s o menos|aprox(?:imadamente)?|aproximad[oa]s?|por ah[ií]|unos|unas|casi|alrededor de|cerca de)(?=$|[^\p{L}\p{N}_])/iu.test(q);
 if(aproximado||grupos.precio.length!==1||!Number.isSafeInteger(grupos.precio[0])||grupos.precio[0]<=0)agregar("PRECIO_UNICO_EXACTO");
 const mencionaCredito=/\b(?:cr[eé]dito|cuotas?|financiar|financiad[oa]|inter[eé]s(?:es)?|cargos?)\b|\btarjeta(?!\s+(?:de\s+)?d[eé]bito\b)/i.test(q.replace(/\bsin\s+cr[eé]dito\b/g,""));
 let credito;
 if(mencionaCredito){
  for(const [k,codigo]of [["intereses","INTERESES_TOTALES_EXACTOS"],["cargos","CARGOS_TOTALES_EXACTOS"]])if(aproximado||grupos[k].length!==1||!Number.isSafeInteger(grupos[k][0])||grupos[k][0]<0)agregar(codigo);
  const cuotas=[...q.matchAll(/(?:^|[\s,;:(])([1-9]\d{0,2})\s*cuotas?\b/g)];
  if(cuotas.length!==1||Number(cuotas[0][1])>600)agregar("NUMERO_CUOTAS_EXACTO");
  if(!faltantes.length)credito={interesesMinor:grupos.intereses[0],cargosMinor:grupos.cargos[0],cuotas:Number(cuotas[0][1])};
 }
 if(faltantes.length)return{completo:false,faltantes};
 const obligacion=q.replace(/\b(?:no(?:\s+es)?|sin)\s+(?:una\s+)?(?:obligatori[oa]|obligaci[oó]n)\b/g,"");
 return{completo:true,entrada:{montoMinor:grupos.precio[0],obligatorio:/\b(?:obligatori[oa]|obligaci[oó]n)\b/i.test(obligacion),...(credito?{credito}:{})}};
}
async function consultar(usuarioId,texto){
 const p=interpretar(texto);
 if(!p.completo){const nombres={PRECIO_UNICO_EXACTO:"un precio COP único y exacto",INTERESES_TOTALES_EXACTOS:"intereses totales exactos",CARGOS_TOTALES_EXACTOS:"cargos totales exactos",NUMERO_CUOTAS_EXACTO:"un número de cuotas exacto entre 1 y 600"};return{tipo:"GASTO_INTELIGENTE",respuesta:"🟡 Falta confirmar: "+p.faltantes.map(k=>nombres[k]).join(", ")+".\nIndica 0 pesos si un costo es cero; una tasa no equivale a un costo total.\nAcción: confirma esos datos antes de evaluar la compra.",datos:{estado:"FALTAN_DATOS_COMPRA",faltantes:p.faltantes,soloLectura:true,afectaCaja:false}};}
 const e=await G.evaluar(usuarioId,p.entrada);
 return{tipo:"GASTO_INTELIGENTE",respuesta:e.mensaje,datos:{...e,soloLectura:true,afectaCaja:false}};
}
module.exports={esConsultaCompra,interpretar,consultar};
