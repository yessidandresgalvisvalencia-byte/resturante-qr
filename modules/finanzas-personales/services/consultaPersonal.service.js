"use strict";
const fragmentos=require("./fragmentoCostosPersonal.service");
const contexto=require("./contextoPersonal.service");const compra=require("./consultaCompraPersonal.service");const obligaciones=require("./obligacionesPersonal.service");const progreso=require("./progresoEconomicoPersonal.service");const interprete=require("./interpreteFinanciero.service");const patrimonio=require("./patrimonioCanonico.service");
function money(n){return new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(n);}
async function consultar(usuarioId,pregunta,{guardarContexto=true}={}){const q=String(pregunta||"").trim().toLowerCase();if(!q)throw Object.assign(new Error("Pregunta requerida"),{statusCode:400});
 if(fragmentos.esFragmentoCostos(q))return fragmentos.aclarar();
 if(compra.esConsultaCompra(q))return compra.consultar(usuarioId,pregunta);
 if(/(?:zapatos|tenis|calzado)/.test(q)&&/(?:cuotas|cr[eé]dito|financiar|inter[eé]s)/.test(q)&&/(?:quiero|pensando|comprar|compro)/.test(q))return compra.consultar(usuarioId,pregunta);
 if(/cu[aá]nto\s+(?:necesito|debo|tengo que).*ingres|ingresos?.*(?:necesito|para).*gastar|cu[aá]nto.*ingres.*gastar bien/.test(q)){return require("./disponibleConversacionalPersonal.service").consultar(usuarioId,{tipo:"META_INGRESOS_PARA_GASTAR"});}
 if(/cu[aá]nto.*gastar|cu[aá]nto\s+puedo(?:\s+hoy)?[?¿\s]*$|disponible hoy|me alcanza/.test(q)){return require("./disponibleConversacionalPersonal.service").consultar(usuarioId); }
 if(!(/(?:invertir|inversi[oó]n)/.test(q)&&/(?:deuda|cr[eé]dito|pr[eé]stamo|moto|carro|abonar|amortizar|pagar)/.test(q))&&/(?:mejor (?:forma|manera)|c[oó]mo (?:deber[ií]a|puedo)|qu[eé] (?:recomiendas|conviene)|estrategia|aconsejas|qu[eé] hago)/.test(q)&&/(?:invertir|inversi[oó]n|ahorrar|ahorro|dinero|finanzas|ingresos|gastos)/.test(q)){
  const tema=/invertir|inversi[oó]n/.test(q)?"inversion":/ahorrar|ahorro/.test(q)?"ahorro":"finanzas";
  return require("./orientacionVerificadaPersonal.service").consultar(usuarioId,{tipo:"ASESORIA_FINANCIERA_ABIERTA",tema});
 }
 if(/vivienda|hipoteca|arriendo|seguro|jubilacion|jubilación|pension|pensión|presupuesto/.test(q)&&/mejor|conviene|recomiendas|como|cómo|que|qué|deberia|debería|plan|estrategia/.test(q)){
  const tema=/vivienda|hipoteca|arriendo/.test(q)?"vivienda":/seguro/.test(q)?"seguros":/jubilacion|jubilación|pension|pensión/.test(q)?"retiro":"presupuesto";
  return require("./orientacionVerificadaPersonal.service").consultar(usuarioId,{tipo:"ASESORIA_PLANIFICACION",tema});
 }
 if((/(?:y si|y s[ií]|en vez de|mejor uso|ese dinero|esa plata|lo anterior)/.test(q)&&/(?:moto|deuda|pagar|abonar)/.test(q))||(/(?:invertir|inversi[oó]n)/.test(q)&&/(?:deuda|cr[eé]dito|pr[eé]stamo|moto|carro|abonar|amortizar|pagar)/.test(q))){
  const deudaRef=await contexto.resolverDeuda(usuarioId,pregunta);
  if(!deudaRef.deuda)return{tipo:"DEUDA_NO_IDENTIFICADA",respuesta:"Para comparar invertir con abonar necesito identificar la deuda correcta. Indícame su nombre o concepto; no voy a suponer cuál es.",datos:{requiereIdentificarDeuda:true}};
  return require("./asesoriaDeudaVerificadaPersonal.service").consultar(usuarioId,deudaRef.deuda._id,{tipo:"COMPARACION_ABONO_DEUDA"});
 }
 if(/(?:me deben|por cobrar|quien me debe|quién me debe|plata pendiente)/.test(q))return require("./resumenConversacionalVerificadoPersonal.service").consultar(usuarioId,{tipo:"CUENTAS_POR_COBRAR"});
 if(/^[¿\s]*(?:mis deudas|deudas|resumen de (?:mis )?deudas|total de (?:mis )?deudas)[?\s]*$/.test(q))return require("./resumenConversacionalVerificadoPersonal.service").consultar(usuarioId,{tipo:"DEUDA"});
 const referenciaDeuda=await contexto.resolverDeuda(usuarioId,pregunta);
 if(referenciaDeuda.aplica){
  const d=referenciaDeuda.deuda;
  if(!d)return{tipo:"REFERENCIA_AMBIGUA",respuesta:"Entiendo que preguntas por una deuda, pero no puedo determinar cuál con certeza. Dime cuál deuda (por ejemplo, la moto) y continúo sobre esa misma sin cambiar de tema.",datos:{requiereAclaracion:true}};
  if(/(?:debo pagar|tengo que pagar|obligacion|obligación)/.test(q)){const it=interprete.interpretarSegmento(pregunta);if(Number.isSafeInteger(it?.montoMinor)&&it.montoMinor>0){const e=await obligaciones.evaluar(usuarioId,{montoMinor:it.montoMinor,prestamoId:String(d._id),concepto:typeof d.concepto==="string"?d.concepto.slice(0,140):""});return{tipo:"OBLIGACION_REFERENCIADA",respuesta:e.respuesta,datos:e};}}
  const plan=/(?:cu[aá]nto.*abonar|mejor manera|mejor forma|c[oó]mo (?:la|lo|puedo|deber[ií]a)? ?pagar|conviene|recomiendas|estrategia|plan de pago|qu[eé] hago)/.test(q);
  const resultado=await require("./asesoriaDeudaVerificadaPersonal.service").consultar(usuarioId,d._id,{tipo:plan?"ASESORIA_DEUDA_CONTEXTUAL":"DEUDA_CONTEXTUAL"});
  if(guardarContexto&&resultado.datos.deudaId)try{await contexto.recordar(usuarioId,{foco:"DEUDA",entidadId:resultado.datos.deudaId,etiqueta:resultado.datos.concepto,ultimaIntencion:"CONSULTAR_DEUDA",ultimaPregunta:pregunta});}catch{resultado.datos.contextoActualizado=false;}
  return resultado;
 }
 if(/(?:como puedo ganar mas|cómo puedo ganar más|generar mas|generar más|aumentar ingresos|mejorar mis ingresos|salir adelante|progreso economico|progreso económico)/.test(q)){const p=await progreso.analizar(usuarioId);const o=p.ordenes[0];return{tipo:"GENERAR_MAS",respuesta:o?o.accion+" "+o.justificacion:"Todavía no hay una acción económica verificable con los datos registrados.",datos:p};}
 if(/(?:debo pagar|tengo que pagar|obligacion|obligación)/.test(q)){const it=interprete.interpretarSegmento(pregunta),m=it&&it.montoMinor;if(!Number.isSafeInteger(m)||m<1)return{tipo:"OBLIGACION",respuesta:"Dime el valor exacto de la obligación. Sin ese dato no voy a inventar una salida.",datos:{}};const e=await obligaciones.evaluar(usuarioId,{montoMinor:m,concepto:it.concepto});return{tipo:"OBLIGACION",respuesta:e.respuesta,datos:e};}
 if(/(?:puedo comprar|me conviene comprar|vale la pena|como gastar|cómo gastar)/.test(q))return compra.consultar(usuarioId,pregunta);
 if(q.includes("patrimonio")){const p=await patrimonio.obtener(usuarioId);if(p.totalConocido!==true)return{tipo:"PATRIMONIO",respuesta:"🟡 No puedo confirmar tu patrimonio total con estas fuentes.\n"+(p.saldoVerificado?"Caja conciliada: "+money(p.saldoLiquidoMinor)+".":"Falta una caja conciliada; el saldo de perfil no la reemplaza.")+"\n"+(p.estado==="REQUIERE_REVISION_HISTORICA"?"Hay referencias históricas pendientes; no las sumé ni las eliminé.\nAcción: revisa esas fuentes antes de confirmar un total.":"Acción: concilia el saldo de tus cuentas."),datos:p,fuente:p.fuente};return{tipo:"PATRIMONIO",respuesta:(p.patrimonioNetoMinor<0?"🔴":"🟢")+" Patrimonio financiero registrado: "+money(p.patrimonioNetoMinor)+".\nCaja conciliada: "+money(p.saldoLiquidoMinor)+".\nBienes no líquidos: "+money(p.bienesNoLiquidosMinor)+"; inversiones activas: "+money(p.inversionesMinor)+".\nPor cobrar: "+money(p.cuentasPorCobrarMinor)+"; deudas registradas: "+money(p.deudasMinor)+".\nLos retiros y compensaciones ya están aplicados; no es dinero disponible para gastar.\nAcción: revisa el detalle de tus fuentes.",datos:p,fuente:p.fuente};}
 if(q.includes("invert"))return require("./orientacionVerificadaPersonal.service").consultar(usuarioId,{tipo:"INVERSION",tema:"inversion"});
 if(q.includes("deuda")||q.includes("credito")||q.includes("crédito"))return require("./resumenConversacionalVerificadoPersonal.service").consultar(usuarioId,{tipo:"DEUDA"});
 if(/\b(resumen|c[oó]mo voy|como voy|este mes|balance del mes|flujo libre)\b/.test(q))return require("./resumenConversacionalVerificadoPersonal.service").consultar(usuarioId,{tipo:"RESUMEN"});
 return{tipo:"ASESORIA_ABIERTA",respuesta:"Puedo ayudarte a analizar esa decisión financiera. Para darte una recomendación útil necesito conocer el objetivo que buscas, el plazo y las alternativas que estás considerando. Si la pregunta se refiere a tus finanzas registradas, puedo utilizar esos datos sin crear movimientos ni modificar saldos. ¿Qué resultado quieres conseguir?",datos:{requiereAclaracion:true,soloLectura:true}};}
module.exports={consultar};
