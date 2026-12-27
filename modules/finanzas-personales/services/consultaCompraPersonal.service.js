"use strict";
const G=require("./gastoInteligentePersonal.service"),{importeExacto}=require("./cuentaPorCobrarInterpretada.service");
let monedas=null;try{const xs=Intl.supportedValuesOf("currency");if(Array.isArray(xs)&&xs.includes("COP")&&xs.every(x=>typeof x==="string"&&/^[A-Z]{3}$/.test(x)))monedas=new Set(xs);}catch{}
function esConsultaCompra(t){return typeof t==="string"&&/\b(?:puedo comprar|me conviene comprar|vale la pena comprar)\b/i.test(t);}
function cantidadCuotasExacta(q){
 const menciones=[...q.matchAll(/(?<![\p{L}\p{N}_])cuotas?(?![\p{L}\p{N}_])/gu)];
 const candidatos=[...q.matchAll(/(?<![\p{L}\p{N}_.,])([1-9]\d{0,2})\s*cuotas?(?![\p{L}\p{N}_])/gu)];
 if(menciones.length!==1||candidatos.length!==1)return null;
 const m=candidatos[0],antes=q.slice(0,m.index),despues=q.slice(m.index+m[0].length);
 // No recuperar el último número de un signo, operación, intervalo o cantidad parcial.
 if(/[-+−*/=×÷^]\s*$|\d[.,e]\s*$|\d\s+$/.test(antes)||/\d\s*(?:o|u|y|a|hasta|al|[-–—])\s*$/u.test(antes))return null;
 if(/(?:^|[^\p{L}\p{N}_])(?:no(?:\s+(?:son|en))?|hasta|desde|m[aá]s de|menos de|por lo menos|al menos|m[aá]ximo|m[ií]nimo)\s*$/u.test(antes))return null;
 if(/^\s*(?:(?:o|u|y|a|hasta|al|[-+−*/=×÷^–—])\s*\d|(?:restantes|adicionales|extra|m[aá]s|menos)\b)/u.test(despues))return null;
 const n=Number(m[1]);return n<=600?n:null;
}
function interpretar(texto){
 if(typeof texto!=="string"||!texto.trim()||texto.length>5000)throw Object.assign(new Error("Consulta de compra inválida"),{statusCode:400});
 const t=texto.normalize("NFC").replace(/\s+/g," ").trim(),q=t.toLowerCase(),faltantes=[];
 const agregar=k=>{if(!faltantes.includes(k))faltantes.push(k);};
 const otra=s=>s&&s.toUpperCase()!=="COP"&&monedas?.has(s.toUpperCase());
 if(!monedas||/\b(?:d[oó]lares?|euros?|yenes?|yuanes?|bitcoin|ether|USDT|USDC|BTC|ETH)\b/i.test(t)||[...t.matchAll(/\ben\s+([a-z]{3})\b/gi)].some(x=>otra(x[1])))agregar("IMPORTES_EN_COP");
 const importes=[...t.matchAll(/(?:\$\s*)?(?:\d+(?:[.,]\d+)*|un|una)\s*(?:pesos?|COP|lucas?|mil|k|palos?|barras?|mill[oó]n|millones|m)\b|\$\s*\d+(?:[.,]\d+)*/giu)];
 const grupos={precio:[],intereses:[],cargos:[]};
 for(const m of importes){
  const antes=t.slice(0,m.index),despues=t.slice(m.index+m[0].length),etiqueta=/(inter[eé]s(?:es)?|cargos?)(?:\s+totales?)?\s*(?:(?:de|por|son)\s*)?[:=]?\s*$/i.exec(antes),tipo=etiqueta?/^cargo/i.test(etiqueta[1])?"cargos":"intereses":"precio";
  if(otra(/\b([a-z]{3})\s*$/i.exec(antes)?.[1])||otra(/^\s*([a-z]{3})\b/i.exec(despues)?.[1]))agregar("IMPORTES_EN_COP");
  const antesGuardia=etiqueta&&/=\s*$/.test(antes)?antes.slice(0,etiqueta.index):antes;
  let valor=null;
  if(!/[-+−*/=]\s*$/.test(antesGuardia)&&!/[\p{L}\p{N}_.,]$/u.test(antes)&&!/^(?:[\p{L}\p{N}_]|\s*[-+−*/=])/u.test(despues))try{valor=tipo!=="precio"&&/^(?:\$\s*0(?:\s*(?:pesos?|COP))?|0\s*(?:pesos?|COP|lucas?|mil|k|palos?|barras?|mill[oó]n|millones|m))$/i.test(m[0].trim())?0:importeExacto(m[0]);}catch{}
  grupos[tipo].push(valor);
 }
 // Desambiguación conservadora del artículo del objeto, sólo antes de «por» + precio.
 const qImportes=q.replace(/(\bcomprar\s+)(?:unos|unas)(\s+(?!(?:un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|quinientos|mil|mill[oó]n|millones|pesos?|lucas?|palos?|barras?)\b)[\p{L}][\p{L}-]*(?:\s+[\p{L}][\p{L}-]*){0,3}\s+por\s+(?=\$?\s*\d))/giu,"$1$2");
 const aproximado=/(?:^|[^\p{L}\p{N}_])(?:m[aá]s o menos|aprox(?:imadamente)?|aproximad[oa]s?|por ah[ií]|unos|unas|casi|alrededor de|cerca de)(?=$|[^\p{L}\p{N}_])/iu.test(qImportes);
 if(aproximado||grupos.precio.length!==1||!Number.isSafeInteger(grupos.precio[0])||grupos.precio[0]<=0)agregar("PRECIO_UNICO_EXACTO");
 const mencionaCredito=/\b(?:cr[eé]dito|cuotas?|financiar|financiad[oa]|inter[eé]s(?:es)?|cargos?)\b|\btarjeta(?!\s+(?:de\s+)?d[eé]bito\b)/i.test(q.replace(/\bsin\s+cr[eé]dito\b/g,""));
 let credito;
 if(mencionaCredito){
  for(const [k,codigo]of [["intereses","INTERESES_TOTALES_EXACTOS"],["cargos","CARGOS_TOTALES_EXACTOS"]])if(aproximado||grupos[k].length!==1||!Number.isSafeInteger(grupos[k][0])||grupos[k][0]<0)agregar(codigo);
  const cuotas=cantidadCuotasExacta(q);
  if(cuotas===null)agregar("NUMERO_CUOTAS_EXACTO");
  if(!faltantes.length)credito={interesesMinor:grupos.intereses[0],cargosMinor:grupos.cargos[0],cuotas};
 }
 if(/\b(?:no s[eé] si|tal vez|quiz[aá]s|no estoy segur[oa] si)\b[^.!?;]{0,100}\b(?:obligatori[oa]|obligaci[oó]n)\b/iu.test(q))agregar("OBLIGACION_POR_CONFIRMAR");
 if(faltantes.length)return{completo:false,faltantes};
 const obligacion=q.replace(/\b(?:no(?:\s+(?:es|tengo|tiene|hay|existe))?|sin|tampoco(?:\s+es)?)\s+(?:(?:para\s+nada|ninguna?|una?|compra)\s+){0,3}(?:obligatori[oa]|obligaci[oó]n)\b/g,"");
 return{completo:true,entrada:{montoMinor:grupos.precio[0],obligatorio:/\b(?:obligatori[oa]|obligaci[oó]n)\b/i.test(obligacion),...(credito?{credito}:{})}};
}
async function consultar(usuarioId,texto){
 const p=interpretar(texto);
 if(!p.completo){const nombres={OBLIGACION_POR_CONFIRMAR:"si declaras la compra como obligación o como gasto discrecional",IMPORTES_EN_COP:"todos los importes expresados en COP, sin conversión asumida",PRECIO_UNICO_EXACTO:"un precio COP único y exacto",INTERESES_TOTALES_EXACTOS:"intereses totales exactos",CARGOS_TOTALES_EXACTOS:"cargos totales exactos",NUMERO_CUOTAS_EXACTO:"un número de cuotas exacto entre 1 y 600"};return{tipo:"GASTO_INTELIGENTE",respuesta:"🟡 Falta confirmar: "+p.faltantes.map(k=>nombres[k]).join(", ")+"."+(p.faltantes.some(k=>["INTERESES_TOTALES_EXACTOS","CARGOS_TOTALES_EXACTOS"].includes(k))?"\nIndica 0 pesos si un costo es cero; una tasa no equivale a un costo total.":"")+"\nAcción: confirma esos datos antes de evaluar la compra.",datos:{estado:"FALTAN_DATOS_COMPRA",faltantes:p.faltantes,soloLectura:true,afectaCaja:false}};}
 const e=await G.evaluar(usuarioId,p.entrada);
 return{tipo:"GASTO_INTELIGENTE",respuesta:e.mensaje,datos:{...e,soloLectura:true,afectaCaja:false}};
}
module.exports={esConsultaCompra,interpretar,consultar};
