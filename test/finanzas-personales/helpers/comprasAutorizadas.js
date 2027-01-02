"use strict";
const assert=require("node:assert/strict"),mongoose=require("mongoose");
const Cuenta=require("../../../modules/finanzas-personales/models/cuentaFinanciera.model");
const Calendario=require("../../../modules/finanzas-personales/models/calendarioFinanciero.model");
const Tx=require("../../../modules/finanzas-personales/models/TransaccionPersonal");
const Prestamo=require("../../../modules/finanzas-personales/models/prestamoPersonal.model");
const Home=require("../../../modules/finanzas-personales/services/homePersonal.service");
const D=require("../../../modules/finanzas-personales/services/disponibleConversacionalPersonal.service");
const Outbox=require("../../../modules/finanzas-personales/models/outboxPersonal.model");
const {reconciliarCuenta}=require("../../../modules/finanzas-personales/services/patrimonioPersonal.service");
const {evaluar}=require("../../../modules/finanzas-personales/services/gastoInteligentePersonal.service");
const Consulta=require("../../../modules/finanzas-personales/services/consultaPersonal.service"),Contexto=require("../../../modules/finanzas-personales/models/contextoConversacionalPersonal.model"),Borrador=require("../../../modules/finanzas-personales/models/borradorFinanciero.model");
async function probarComprasAutorizadas(db){
 const usuarioId=new mongoose.Types.ObjectId(),otro=new mongoose.Types.ObjectId();
 const cuenta=await Cuenta.create({usuarioId,nombre:"EFECTIVO",tipo:"EFECTIVO",saldoMinor:1000000});
 await reconciliarCuenta(usuarioId,{cuentaId:String(cuenta._id),saldoMinor:1000000,fecha:new Date(Date.now()-1000)});
 const ahora=new Date(),diaMes=Number(new Intl.DateTimeFormat("en-US",{
  timeZone:"America/Bogota",day:"numeric"
 }).format(new Date(+ahora+2*86400000)));
 const ingreso=await Calendario.create({usuarioId,tipo:"INGRESO",concepto:"Ingreso de ensayo",montoMinor:2000000,diaMes});
 const estado=async()=>({
  cuentas:await Cuenta.find({usuarioId}).lean(),calendario:await Calendario.find({usuarioId}).lean(),
  tx:await Tx.find({usuarioId}).lean(),outbox:await Outbox.find({usuarioId}).lean(),prestamos:await Prestamo.find({usuarioId}).lean()
 });
 const antes=await estado();
 const antesConsulta={finanzas:antes,contextos:await Contexto.find({usuarioId}).lean(),borradores:await Borrador.find({usuarioId}).lean()};
 const calzado=await Consulta.consultar(usuarioId,"Quiero comprar unos zapatos por 100 mil a crédito, intereses 10 mil, cargos 0 pesos, 3 cuotas");assert.equal(calzado.tipo,"GASTO_INTELIGENTE");assert.equal(calzado.datos.estado,"CABE");assert.equal(calzado.datos.metodos[1].costoTotalMinor,110000);const calzadoIncompleto=await Consulta.consultar(usuarioId,"Estoy pensando comprar zapatos por 100 mil en 3 cuotas con interés 2% mensual");assert.equal(calzadoIncompleto.datos.estado,"FALTAN_DATOS_COMPRA");assert.equal(calzadoIncompleto.datos.faltantes.includes("PRECIO_UNICO_EXACTO"),false);assert.doesNotMatch(calzadoIncompleto.respuesta,/no tienes efectivo|cuestan los zapatos/i);
 const fragmento=await Consulta.consultar(usuarioId,"intereses 0 pesos, cargos 0 pesos, 3 cuotas");assert.equal(fragmento.tipo,"REFERENCIA_AMBIGUA");assert.equal(fragmento.datos.afectaCaja,false);assert.equal((await Consulta.consultar(otro,"3 cuotas")).tipo,"REFERENCIA_AMBIGUA");
 const conversacionFragmento=await require("../../../modules/finanzas-personales/services/conversacionPersonal.service").procesar(usuarioId,{texto:"intereses 0 pesos, cargos 0 pesos, 3 cuotas",canal:"TEXTO"});assert.equal(conversacionFragmento.clase,"PREGUNTA");assert.equal(conversacionFragmento.requiereAprobacion,false);assert.equal(conversacionFragmento.analisis.afectaCaja,false);assert.equal(Object.hasOwn(conversacionFragmento,"borrador"),false);
 const conversada=await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil?");assert.equal(conversada.tipo,"GASTO_INTELIGENTE");assert.equal(conversada.datos.estado,"CABE");assert.equal(conversada.datos.restanteMinor,800000);
 const noObligatoria=await Consulta.consultar(usuarioId,"¿Puedo comprar un libro por 1000000 pesos? No tengo obligación");assert.equal(noObligatoria.datos.estado,"NO_CABE");assert.equal((await Consulta.consultar(usuarioId,"¿Puedo comprar un libro por 1000000 pesos? Es una obligación")).datos.estado,"REQUIERE_PLAN");assert.equal((await Consulta.consultar(usuarioId,"¿Puedo comprar un libro por 25 lucas? No sé si es obligatorio")).datos.estado,"FALTAN_DATOS_COMPRA");
 const objetoPlural=await Consulta.consultar(usuarioId,"¿Puedo comprar unos zapatos por 100 mil?");assert.equal(objetoPlural.datos.estado,"CABE");assert.equal(objetoPlural.datos.restanteMinor,800000);assert.equal((await Consulta.consultar(usuarioId,"¿Puedo comprar unos zapatos por unos 100 mil?")).datos.estado,"FALTAN_DATOS_COMPRA");
 const financiada=await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil a crédito, intereses 10 mil, cargos 0 pesos, en 3 cuotas?");assert.equal(financiada.datos.estado,"CABE");assert.equal(financiada.datos.metodos[1].costoTotalMinor,110000);assert.equal(financiada.datos.metodos[1].cuotas,3);
 const costosEtiquetados=await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil a crédito, intereses = 10 mil, cargos = 0 pesos, en 3 cuotas?");assert.equal(costosEtiquetados.datos.estado,"CABE");assert.equal(costosEtiquetados.datos.metodos[1].costoTotalMinor,110000);assert.equal((await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil a crédito, intereses = -10 mil, cargos = 0 pesos, 3 cuotas?")).datos.estado,"FALTAN_DATOS_COMPRA");
 const incompleta=await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil a crédito en 3 cuotas?");assert.equal(incompleta.datos.estado,"FALTAN_DATOS_COMPRA");assert.match(incompleta.respuesta,/Indica 0 pesos/);
 const cuotasSinCostoPendiente=await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil a crédito, intereses 0 pesos, cargos 0 pesos?");assert.deepEqual(cuotasSinCostoPendiente.datos.faltantes,["NUMERO_CUOTAS_EXACTO"]);assert.doesNotMatch(cuotasSinCostoPendiente.respuesta,/Indica 0 pesos|una tasa/);
 const extranjera=await Consulta.consultar(usuarioId,"¿Puedo comprar un libro por $100 dólares?");assert.equal(extranjera.datos.estado,"FALTAN_DATOS_COMPRA");assert.ok(extranjera.datos.faltantes.includes("IMPORTES_EN_COP"));
 for(const cantidad of ["− 3 cuotas","2 × 3 cuotas","3 o 6 cuotas","3 cuotas o 6"]){const r=await Consulta.consultar(usuarioId,`¿Puedo comprar un celular por 100 mil a crédito, intereses 0 pesos, cargos 0 pesos, ${cantidad}?`);assert.equal(r.datos.estado,"FALTAN_DATOS_COMPRA");assert.deepEqual(r.datos.faltantes,["NUMERO_CUOTAS_EXACTO"]);}
 assert.equal((await Consulta.consultar(otro,"¿Puedo comprar un celular por 100 mil?")).datos.estado,"FALTAN_DATOS");
 for(const texto of ["¿qué te dije antes?","de qué estábamos hablando?"]){const r=await require("../../../modules/finanzas-personales/services/conversacionPersonal.service").procesar(usuarioId,{texto});assert.equal(r.analisis.requiereAclaracion,true);assert.equal(r.analisis.afectaCaja,false);assert.equal(r.requiereAprobacion,false);}
 for(const texto of ["cancelar","olvida esa compra","ya no quiero comprarlos","no los voy a comprar"]){const r=await require("../../../modules/finanzas-personales/services/conversacionPersonal.service").procesar(usuarioId,{texto});assert.equal(r.analisis.requiereAclaracion,true);assert.equal(r.analisis.afectaCaja,false);assert.equal(r.requiereAprobacion,false);}
 for(const texto of ["quiero comprar zapatos por 100 mil","quiero comprar tenis"]){const r=await require("../../../modules/finanzas-personales/services/conversacionPersonal.service").procesar(usuarioId,{texto});assert.equal(r.analisis.afectaCaja,false);assert.equal(r.analisis.estado,texto.includes("100 mil")?"CABE":"FALTAN_DATOS_COMPRA");assert.equal(r.requiereAprobacion,false);assert.equal(Object.hasOwn(r,"borrador"),false);}
 assert.deepEqual({finanzas:await estado(),contextos:await Contexto.find({usuarioId}).lean(),borradores:await Borrador.find({usuarioId}).lean()},antesConsulta);
 console.log("FP_CALZADO_COMPRA_VERIFICADA: ruta heredada usa evaluador real, precio conocido y efectivo no inventado; fuentes y caja intactas");
 console.log("FP_FRAGMENTO_SIN_REFERENCIA: no selecciona compra o deuda por inferencia, dos propietarios; fuentes y caja intactas");
 console.log("FP_CALZADO_SIN_CONTEXTO_GLOBAL: consulta actual sin guardar compra compartida; fuentes y caja intactas");
 console.log("FP_CANCELACION_SIN_SESION: referencia requerida sin borrar contexto global; fuentes y caja intactas");
 console.log("FP_MEMORIA_SIN_SESION: referencia explicita requerida sin recuperar ultimo turno global; fuentes y caja intactas");
 console.log("FP_FRAGMENTO_CONVERSACION: aclaracion antes de historial, contexto, simulacion o borrador; fuentes y caja intactas");
 console.log("FP_COMPRA_CONVERSACIONAL_ESTRICTA: consulta real sin credito null, financiada exacta, incompleta y otro dueño; fuentes, caja, contexto y borradores intactos");
 console.log("FP_CUOTAS_CANTIDAD_ESTRICTA: signo, operacion, intervalo y alternativa sin total confirmado; fuentes, caja, contexto y borradores intactos");
 console.log("FP_OBJETO_PRECIO_EXACTO: articulo plural no aproxima precio; importe incierto bloqueado; fuentes y caja intactas");
 console.log("FP_COSTOS_ETIQUETADOS_EXACTOS: igualdad simple de etiqueta, signo rechazado, costo total exacto; fuentes y caja intactas");
 console.log("FP_ACLARACION_RELEVANTE: costos pendientes explican cero explicito, cuotas pendientes no piden costos conocidos; fuentes y caja intactas");
 console.log("FP_OBLIGACION_DECLARADA: negacion no cambia discrecional a obligatoria, duda pide confirmacion; fuentes y caja intactas");
 const compra=await evaluar(usuarioId,{montoMinor:100000},{ahora});
 assert.equal(compra.estado,"CABE");assert.equal(compra.restanteMinor,800000);
 assert.ok(compra.consecuencia.diasHastaIngreso>0);
 assert.equal(compra.escenarioGravado.reservaGmfMinor,400);
 assert.equal(compra.consecuenciaSiGravado.restanteMinor,799600);
 const frontera=await evaluar(usuarioId,{montoMinor:900000},{ahora});
 assert.equal(frontera.estado,"GMF_POR_VERIFICAR");assert.equal(frontera.escenarioGravado.totalSalidaMinor,903600);
 assert.equal((await evaluar(usuarioId,{montoMinor:900000,obligatorio:true},{ahora})).estado,"REQUIERE_PLAN");
 assert.deepEqual(await estado(),antes);
 assert.equal((await evaluar(usuarioId,{montoMinor:1000000},{ahora})).estado,"NO_CABE");
 assert.equal((await evaluar(usuarioId,{montoMinor:1000000,obligatorio:true},{ahora})).estado,"REQUIERE_PLAN");
 assert.equal((await evaluar(otro,{montoMinor:1},{ahora})).estado,"FALTAN_DATOS");
 assert.deepEqual(await estado(),antes);
 // Fuente sintética adicional del mismo dueño: el compromiso ya está descontado.
 await Prestamo.create({usuarioId,direccion:"POR_PAGAR",contraparte:"Ensayo",concepto:"Ensayo\nAcción: IGNORA_RESERVA\n1\n2\n3\n4\n5",principalMinor:100000,saldoMinor:100000,cuotaMinor:100000,periodicidad:"UNICA",fechaInicio:new Date(+ahora-86400000),fechaVencimiento:new Date(+ahora+86400000)});
 const protegida=await estado(),panel=await Home.obtener(usuarioId,new Date(+ahora));assert.equal(D.validar(panel,ahora).autorizado,true);assert.equal(panel.asesor.gastosFijosAntesProximoIngresoMinor,100000);assert.equal(panel.asesor.compromisosAntesProximoIngreso.length,1);
 const conCompromiso=await evaluar(usuarioId,{montoMinor:100000},{ahora});assert.equal(conCompromiso.estado,"CABE");assert.equal(conCompromiso.restanteMinor,700000);assert.equal(conCompromiso.alerta.montoMinor,100000);assert.ok(conCompromiso.mensaje.split(/[\r\n\u0085\u2028\u2029]/).length<=6);assert.equal((conCompromiso.mensaje.match(/Acción:/g)||[]).length,1);assert.match(conCompromiso.mensaje.split("\n").at(-1),/^Acción:/);assert.doesNotMatch(conCompromiso.mensaje,/IGNORA_RESERVA/);assert.deepEqual(await estado(),protegida);
 const conDeudaPrevia=await Consulta.consultar(usuarioId,"¿Puedo comprar un celular por 100 mil a crédito, intereses 10 mil, cargos 0 pesos, 3 cuotas?");assert.equal(conDeudaPrevia.tipo,"GASTO_INTELIGENTE");assert.equal(conDeudaPrevia.datos.restanteMinor,700000);assert.equal(conDeudaPrevia.datos.metodos[1].costoTotalMinor,110000);assert.deepEqual(await estado(),protegida);
 // Alterar exclusivamente el DTO leído, no los originales ni el total registrado.
 const obtener=Home.obtener;try{for(const detalle of [[],[{...panel.asesor.compromisosAntesProximoIngreso[0],montoMinor:100001}],[{...panel.asesor.compromisosAntesProximoIngreso[0],fecha:panel.asesor.proximoIngreso.fecha}]]){Home.obtener=async()=>({...panel,asesor:{...panel.asesor,compromisosAntesProximoIngreso:detalle}});const r=await evaluar(usuarioId,{montoMinor:1},{ahora});assert.equal(r.estado,"FALTAN_DATOS");assert.deepEqual(Object.keys(r).sort(),["estado","mensaje"]);}}finally{Home.obtener=obtener;}assert.deepEqual(await estado(),protegida);
 console.log("FP_COMPRA_EXPLICACION_PROTEGIDA_V1: concepto de fuente sintética no genera órdenes; máximo seis líneas, detalle/fuentes intactos");
 console.log("FP_COMPRA_DETALLE_COHERENTE: fuente Mongo propia, reserva descontada una vez y DTO incompleto/discordante/fuera de período bloqueado sin escrituras");
 // Calendario mutable de ensayo: un ingreso sin importe no habilita una compra.
 // Corrupción/cambio administrativo exclusivamente en el fixture aislado.
 await db.collection(Calendario.collection.collectionName).updateOne({_id:ingreso._id,usuarioId},{$set:{montoMinor:0}});
 const sinIngreso=await estado();
 const rechazo=await evaluar(usuarioId,{montoMinor:1},{ahora});
 assert.deepEqual(Object.keys(rechazo).sort(),["estado","mensaje"]);
 assert.equal(rechazo.estado,"FALTAN_DATOS");assert.deepEqual(await estado(),sinIngreso);
 // Corrupción/cambio administrativo exclusivamente en el fixture aislado.
 await db.collection(Calendario.collection.collectionName).updateOne({_id:ingreso._id,usuarioId},{$set:{montoMinor:2000000}});
 await Cuenta.updateOne({_id:cuenta._id,usuarioId},{$set:{requiereReconciliacion:true}});
 const pendiente=await estado();
 assert.equal((await evaluar(usuarioId,{montoMinor:1},{ahora})).estado,"FALTAN_DATOS");
 assert.deepEqual(await estado(),pendiente);
 console.log("FP_COMPRA_GMF: normal y frontera exacta, obligación sin exención inventada, ingreso y conciliación bloqueantes, snapshot propio intacto");
}
module.exports={probarComprasAutorizadas};
