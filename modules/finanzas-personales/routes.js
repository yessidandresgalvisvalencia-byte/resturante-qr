"use strict";
const express=require("express"),Joi=require("joi");
const tarjetaCredito=require("./services/tarjetaCreditoPersonal.service");const validate=(schema,options={})=>(req,res,next)=>{const {value,error}=schema.validate(req.body,{abortEarly:false,stripUnknown:true,...options});if(error)return res.status(400).json({ok:false,error:"Datos inválidos",detalles:error.details.map(x=>x.message)});req.validated=value;return next();};const auth=require("./security/personalAuth.middleware"),entitlement=require("./security/entitlement.middleware"),service=require("./services/finanzasPersonales.service"),flujoCaja=require("./services/flujoCajaPersonal.service"),brain=require("./intelligence/brain"),consulta=require("./services/consultaPersonal.service"),cerebroPersonal=require("./intelligence/personal_brain/cerebro_personal"),migracionLedger=require("./services/migracionLedgerPersonal.service");const patrimonioV2=require("./routesPatrimonioV2");const personalAuthService=require("./security/personalAuth.service");const patrimonioPersonal=require("./services/patrimonioPersonal.service");const personalAuthRateLimit=require("./security/personalAuthRateLimit.middleware");const interpreteFinanciero=require("./services/interpreteFinanciero.service");const aprobacionConversacional=require("./services/aprobacionConversacional.service");const BorradorFinanciero=require("./models/borradorFinanciero.model");const investmentIntelligence=require("./services/investmentIntelligence.service");const homePersonal=require("./services/homePersonal.service");const conversacionPersonal=require("./services/conversacionPersonal.service");const RecomendacionInversion=require("./models/recomendacionInversion.model");const mentorAdaptativo=require("./services/mentorAdaptativo.service");const progresoEconomico=require("./services/progresoEconomicoPersonal.service");const obligacionesPersonal=require("./services/obligacionesPersonal.service");const router=express.Router();const authLimiter=personalAuthRateLimit({windowMs:15*60*1000,max:8});
const registroSchema=Joi.object({email:Joi.string().email().max(254).required(),nombre:Joi.string().trim().min(2).max(120).required(),password:Joi.string().min(12).max(128).required()});
const loginSchema=Joi.object({email:Joi.string().email().max(254).required(),password:Joi.string().min(12).max(128).required(),mantenerSesion:Joi.boolean().default(false)});
router.post("/auth/registro",authLimiter,validate(registroSchema),async(req,res)=>{try{return res.status(201).json({ok:true,...await personalAuthService.registrar(req.validated)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
router.post("/auth/login",authLimiter,validate(loginSchema),async(req,res)=>{try{return res.json({ok:true,...await personalAuthService.login(req.validated)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
// Esta lectura privada conserva no-store también cuando autenticación o suscripción la rechazan.
router.get("/metas/revision-fuentes",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");return next();});
router.get("/transacciones/:id/auditoria",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");next();});
router.get("/prestamos/:id/retiros/resoluciones",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");next();});
router.get("/transferencias/recibos/:externalId",(req,res,next)=>{res.set("Cache-Control","private, no-store");return next();});
router.get("/transferencias/:externalId/estado",(req,res,next)=>{res.set("Cache-Control","private, no-store");return next();});
router.get("/transferencias/:externalId/cierres",(req,res,next)=>{res.set("Cache-Control","private, no-store");return next();});
router.get("/transferencias/:externalId/historial",(req,res,next)=>{res.set("Cache-Control","private, no-store");return next();});
router.get("/transferencias/originales",(req,res,next)=>{res.set("Cache-Control","private, no-store");return next();});
router.use("/v81/restituciones",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");next();});
router.use("/v81/movimientos",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");next();});
router.use("/v81/vinculos-historicos",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");next();});
router.use("/conversaciones/sesiones",(req,res,next)=>{res.set("Cache-Control","private, no-store, max-age=0");return next();});
router.use(auth,entitlement);
// Las respuestas privadas no deben persistir en cachés del navegador ni de intermediarios.
router.use((req,res,next)=>{
 res.set("Cache-Control","private, no-store, max-age=0");
 res.set("Pragma","no-cache");
 res.set("Expires","0");
 return next();
});
router.post("/conversaciones/sesiones/:sesionId/cierres",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),require("./services/cierreSesionPersonal.handler").crear());
router.post("/conversaciones/sesiones",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),require("./services/emisionSesionPersonal.handler").crear());
router.get("/conversaciones/sesiones/:sesionId/cierres/recibos/:clave",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),require("./services/reciboCierreSesionPersonal.handler").crear());
// Calendario por eventos: identidad JWT y confirmación estricta del servicio.
const calendarioIngresoHandler=require("./services/calendarioIngresoPersonal.handler").crear;
const limiteCalendarioIngreso=require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81();
router.get("/calendario-ingresos",calendarioIngresoHandler({operacion:"LISTAR"}));
router.get("/calendario-ingresos/recibos/:clave",calendarioIngresoHandler({operacion:"RECIBO"}));
router.get("/calendario-ingresos/:id/recepciones-elegibles",calendarioIngresoHandler({operacion:"RECEPCIONES"}));
router.get("/calendario-ingresos/:id/historial",calendarioIngresoHandler({operacion:"HISTORIAL"}));
router.post("/calendario-ingresos",limiteCalendarioIngreso,calendarioIngresoHandler({operacion:"CREAR"}));
router.post("/calendario-ingresos/:id/eventos",limiteCalendarioIngreso,calendarioIngresoHandler({operacion:"CAMBIAR"}));
// V81: diagnóstico en solo lectura, con identidad obtenida exclusivamente del JWT personal verificado.
// Esta ruta no permite escoger usuario por body, params, query ni headers.
router.get("/v81/integridad",require("./services/consultaIntegridadV81.handler").crearConsultaIntegridadV81());
router.get("/v81/saldo-verificado",require("./services/consultaSaldoV81.handler").crearConsultaSaldoV81());
router.post("/v81/movimientos/cierres",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81({clienteRedis:router.redisV81}),require("./services/cierreMovimientoBaseV81.handler").crear());
router.get("/v81/movimientos/cierres/:id",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),require("./services/cierreMovimientoBaseV81.handler").crear({operacion:"RECIBO"}));
router.get("/v81/movimientos/recibos/:id",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),require("./services/reciboMovimientoBaseV81.handler").crear());
router.get("/v81/conciliacion-cuenta",require("./services/consultaConciliacionCuentaV81.handler").crearConsultaConciliacionCuentaV81());
router.get("/v81/vinculos-historicos",require("./services/consultaVinculosHistoricosV81.handler").crearConsultaVinculosHistoricosV81());
router.get("/v81/vinculos-historicos/recibos/:movimientoId",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),require("./services/reciboVinculoHistoricoV81.handler").crear());
const confirmacionVinculoHistoricoV81Schema=Joi.object({
 movimientoId:Joi.string().hex().length(24).required(),
 cuentaId:Joi.string().hex().length(24).required(),
 evidencia:Joi.string().trim().min(12).max(240).required(),
 idempotencyKey:Joi.string().guid({version:["uuidv4","uuidv7"]}).required(),
 confirmacionExplicita:Joi.boolean().valid(true).required()
});
router.post("/v81/vinculos-historicos/confirmar",
 require("./security/limiteConfirmacionHistoricaV81.middleware").crearLimiteConfirmacionHistoricaV81(),
 validate(confirmacionVinculoHistoricoV81Schema,{stripUnknown:false,allowUnknown:false}),
 require("./services/confirmarVinculoHistoricoV81.handler").crearConfirmacionVinculoHistoricoV81());
const restitucionV81=require("./services/restitucionV81.handler").crear;
const limiteRestitucionV81=require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81();
router.get("/v81/restituciones/elegibles",limiteRestitucionV81,restitucionV81({operacion:"ELEGIBLES"}));
router.post("/v81/restituciones",limiteRestitucionV81,restitucionV81());
router.post("/v81/restituciones/cierres",limiteRestitucionV81,require("./services/cierreRestitucionV81.handler").crear());
router.get("/v81/restituciones/cierres/:id",limiteRestitucionV81,require("./services/cierreRestitucionV81.handler").crear({operacion:"RECIBO"}));
router.get("/v81/restituciones/recibos/:id",limiteRestitucionV81,restitucionV81({operacion:"RECIBO"}));
// Escritura V81: la cadena auth + entitlement ya validó el JWT personal.
router.post("/v81/movimientos",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81({clienteRedis:router.redisV81}),require("./services/registroMovimientoV81.handler").crearRegistroMovimientoV81());
router.get("/diagnostico-integridad",async(req,res)=>{
 try{
  const Identidad=require("./models/identidadPersonal.model");
  const Transaccion=require("./models/TransaccionPersonal");
  const Prestamo=require("./models/prestamoPersonal.model");
  const Cuenta=require("./models/cuentaFinanciera.model");
  const [identidad,movimientos,deudas,cuentas]=await Promise.all([
   Identidad.findById(req.personalAuth.userId).select("createdAt ultimoLoginEn").lean(),
   Transaccion.countDocuments({usuarioId:req.personalAuth.userId}),
   Prestamo.countDocuments({usuarioId:req.personalAuth.userId}),
   Cuenta.countDocuments({usuarioId:req.personalAuth.userId})
  ]);
  return res.set("Cache-Control","no-store").json({ok:true,diagnostico:{identidadExistente:Boolean(identidad),fechaCreacionCuenta:identidad?.createdAt||null,movimientos,deudas,cuentas,soloLectura:true}});
 }catch(e){console.error("[FIN_PERSONAL_INTEGRIDAD]",e);return res.status(500).json({ok:false,error:"No se pudo verificar la integridad de los registros"});}
});
router.use(patrimonioV2);const accionProgresoSchema=Joi.object({estado:Joi.string().valid("APROBADA","COMPLETADA","DESCARTADA").required(),resultadoMinor:Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER),evidencia:Joi.string().trim().max(300).allow(""),transaccionEvidenciaId:Joi.string().hex().length(24)});
router.patch("/progreso-economico/acciones/:id",validate(accionProgresoSchema),async(req,res)=>{
 try{
  const salida=await require("./services/actualizarAccionProgresoPersonal.service").actualizarAccion(req.personalAuth.userId,req.params.id,req.validated);
  return res.json({ok:true,accion:salida,medicion:salida.estado==="COMPLETADA"?{
   baselineMinor:salida.baselineMinor,objetivoMinor:salida.objetivoMinor,resultadoMinor:salida.resultadoMinor,
   cumplimientoObjetivo:salida.objetivoMinor>0?salida.resultadoMinor>=salida.objetivoMinor:null}:null});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible actualizar la acción económica"});}
});
const {crearLecturaPanelPersonal}=require("./services/lecturaPanelPersonal.handler");
router.get("/progreso-economico",crearLecturaPanelPersonal({campo:"progreso",leer:usuarioId=>progresoEconomico.analizar(usuarioId)}));
router.post("/obligaciones/evaluar",require("./services/evaluacionObligacionPersonal.handler").crearHandler());
router.get("/notificaciones",require("./services/consultaNotificacionesPersonal.handler").crearHandler());router.post("/notificaciones/:id/leida",async(req,res)=>{if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});const N=require("./models/notificacionPersonal.model");const n=await N.findOneAndUpdate({_id:req.params.id,usuarioId:req.personalAuth.userId},{$set:{leidaEn:new Date()}},{new:true});return n?res.json({ok:true}):res.status(404).json({ok:false,error:"Notificación no encontrada"});});
// Evaluacion preventiva de compra: solo lectura y usuario exclusivamente del JWT personal.
const gastoInteligente=require("./services/gastoInteligentePersonal.service");
const evaluarCompraSchema=Joi.object({
 montoMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).required(),
 obligatorio:Joi.boolean().default(false),
 credito:Joi.object({
  interesesMinor:Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER).required(),
  cargosMinor:Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER).required(),
  cuotas:Joi.number().integer().min(1).max(600).required()
 }).optional()
}).required();
router.post("/gastos/evaluar",validate(evaluarCompraSchema,{convert:false,stripUnknown:false,allowUnknown:false}),async(req,res)=>{
 try{
  const evaluacion=await gastoInteligente.evaluar(req.personalAuth.userId,req.validated);
  return res.set("Cache-Control","private, no-store, max-age=0").json({ok:true,evaluacion,soloLectura:true});
 }catch(e){
  return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo evaluar el gasto"});
 }
});
// Agregado de consumo hormiga del usuario autenticado; nunca acepta identidad del cliente.
router.get("/gastos/hormiga/resumen",async(req,res)=>{
 try{
  const resumen=await require("./services/gastosHormigaResumen.service").obtener(req.personalAuth.userId);
  return res.set("Cache-Control","private, no-store, max-age=0").json({ok:true,resumen,soloLectura:true});
 }catch(e){
  return res.status(503).json({ok:false,error:"No se pudo verificar el resumen de gastos hormiga"});
 }
});
router.get("/home",crearLecturaPanelPersonal({campo:"home",leer:usuarioId=>homePersonal.obtener(usuarioId)}));
router.post("/cuentas",async(req,res)=>{
 try{const r=await require("./services/creacionCuentaRecuperablePersonal.service").crear(req.personalAuth.userId,req.get("Idempotency-Key"),req.body,{capturarContexto:()=>require("./security/contextoAuditoriaCuentaPersonal.service").capturar(req,req.personalAuth.userId)});return res.status(r.duplicado?200:201).json({ok:true,...r});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar la cuenta"});}
});
router.get("/cuentas/confirmacion-creacion/:solicitudId",async(req,res)=>{
 try{return res.json({ok:true,recibo:await require("./services/creacionCuentaRecuperablePersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo de la cuenta"});}
});
router.get("/cuentas/conciliaciones",async(req,res)=>{try{return res.json({ok:true,cuentas:await require("./services/conciliacionCuentaPersonal.service").listar(req.personalAuth.userId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible consultar cuentas"});}});
router.post("/cuentas/:id/conciliar",async(req,res)=>{try{const r=await require("./services/conciliacionCuentaPersonal.service").registrarHttp(req.personalAuth.userId,req.params.id,req.get("Idempotency-Key"),req.body,{capturarContexto:()=>require("./security/contextoAuditoriaConciliacionPersonal.service").capturar(req,req.personalAuth.userId)});const {recibo,duplicado,...cuenta}=r;return res.json({ok:true,cuenta,recibo,duplicado});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar la conciliación"});}});
router.get("/cuentas/confirmacion-conciliacion/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await require("./services/conciliacionCuentaPersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar la conciliación"});}});
router.get("/cuentas/:id/conciliaciones",async(req,res)=>{try{return res.json({ok:true,...await require("./services/conciliacionCuentaPersonal.service").historial(req.personalAuth.userId,req.params.id,Number(req.query.pagina||1))});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible revisar el historial de conciliaciones"});}});
router.get("/cuentas/ciclo",async(req,res)=>{try{return res.json({ok:true,cuentas:await require("./services/cicloCuentaPersonal.service").listar(req.personalAuth.userId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible consultar cuentas y retiros"});}});
for(const [accion,tipo] of [["retirar","RETIRO"],["restaurar-retiro","RESTAURACION"]])router.post("/cuentas/:id/"+accion,async(req,res)=>{try{return res.json({ok:true,...await require("./services/cicloCuentaPersonal.service").aplicar(req.personalAuth.userId,req.params.id,tipo,req.get("Idempotency-Key"),req.body,{capturarContexto:()=>require("./security/contextoAuditoriaCuentaPersonal.service").capturar(req,req.personalAuth.userId)})});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar la operación de cuenta"});}});
router.get("/cuentas/confirmacion-ciclo/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await require("./services/cicloCuentaPersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo de la cuenta"});}});
router.get("/cuentas/:id/ciclo",async(req,res)=>{try{return res.json({ok:true,...await require("./services/cicloCuentaPersonal.service").historial(req.personalAuth.userId,req.params.id,Number(req.query.pagina||1))});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible revisar el historial de retiros"});}});
router.get("/activos/ciclo",async(req,res)=>{try{return res.json({ok:true,activos:await require("./services/cicloActivoPersonal.service").listar(req.personalAuth.userId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible consultar activos y retiros"});}});
for(const [accion,tipo] of [["retirar","RETIRO"],["restaurar-retiro","RESTAURACION"]])router.post("/activos/:id/"+accion,async(req,res)=>{try{return res.json({ok:true,...await require("./services/cicloActivoPersonal.service").aplicar(req.personalAuth.userId,req.params.id,tipo,req.get("Idempotency-Key"),req.body)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar la operación de activo"});}});
router.get("/activos/confirmacion-ciclo/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await require("./services/cicloActivoPersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo del activo"});}});
router.get("/activos/:id/ciclo",async(req,res)=>{try{return res.json({ok:true,...await require("./services/cicloActivoPersonal.service").historial(req.personalAuth.userId,req.params.id,Number(req.query.pagina||1))});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible revisar el historial de retiros"});}});
router.get("/inversiones/ciclo",async(req,res)=>{try{return res.json({ok:true,inversiones:await require("./services/cicloInversionPersonal.service").listar(req.personalAuth.userId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible consultar inversiones y retiros"});}});
for(const [accion,tipo] of [["retirar","RETIRO"],["restaurar-retiro","RESTAURACION"]])router.post("/inversiones/:id/"+accion,async(req,res)=>{try{return res.json({ok:true,...await require("./services/cicloInversionPersonal.service").aplicar(req.personalAuth.userId,req.params.id,tipo,req.get("Idempotency-Key"),req.body)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar la operación de inversión"});}});
router.get("/inversiones/confirmacion-ciclo/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await require("./services/cicloInversionPersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo de la inversión"});}});
router.get("/inversiones/:id/ciclo",async(req,res)=>{try{return res.json({ok:true,...await require("./services/cicloInversionPersonal.service").historial(req.personalAuth.userId,req.params.id,Number(req.query.pagina||1))});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible revisar el historial de retiros"});}});
router.get("/patrimonio-financiero",async(req,res)=>res.json({ok:true,snapshot:await patrimonioPersonal.snapshot(req.personalAuth.userId)}));
// Reparación puntual retirada: no sobrescribir deudas con importes fijos ni anular fuentes.
router.post("/prestamos/reparar-moto",(req,res)=>res.status(410).json({
 ok:false,
 error:"La reparación automática de moto fue retirada; revisa la deuda y sus movimientos antes de corregirlos.",
 codigo:"REPARACION_MOTO_RETIRADA"
}));
router.get("/historial/buscar",async(req,res)=>{
 try{
  const Joi=require("joi");
  const schema=Joi.object({q:Joi.string().trim().max(100).allow("").default(""),tipo:Joi.string().valid("TODOS","INGRESO","GASTO","COBRO_PRESTAMO","PRESTAMO","TRABAJO").default("TODOS"),estado:Joi.string().valid("TODOS","ACTIVO","PAGADO","VENCIDO","ANULADA").default("TODOS"),monto:Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER),desde:Joi.date().iso().raw(),hasta:Joi.date().iso().raw(),pagina:Joi.number().integer().min(1).max(1000).default(1)});
  const {value:f,error}=schema.validate(req.query,{stripUnknown:true});
  if(error)return res.status(400).json({ok:false,error:"Filtros inválidos"});
  let periodo;try{periodo=require("./services/periodoHistorialPersonal.service").periodoHistorial(f);}catch{return res.status(400).json({ok:false,error:"Rango de fechas inválido"});}
  const historial=require("./services/historialCompensadoPersonal.service"),Prestamo=require("./models/prestamoPersonal.model"),usuarioId=req.personalAuth.userId;
  const patron=f.q?new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i"):null;
  const textoPrestamo=patron?{$or:[{concepto:patron},{contraparte:patron}]}:{};
  const loanFilter={usuarioId,...textoPrestamo};
  if(f.monto!==undefined)loanFilter.principalMinor=f.monto;
  if(f.desde||f.hasta)loanFilter.fechaInicio={...(f.desde?{$gte:new Date(periodo.desde)}:{}),...(f.hasta?{$lt:new Date(periodo.hasta)}:{})};
  if(f.tipo==="PRESTAMO")loanFilter.origenCuentaPorCobrar="PRESTAMO";
  if(f.tipo==="TRABAJO")loanFilter.origenCuentaPorCobrar="TRABAJO";
  if(["ACTIVO","PAGADO","VENCIDO"].includes(f.estado))loanFilter.estado=f.estado;
  const buscarTx=!["PRESTAMO","TRABAJO","ACTIVO","PAGADO","VENCIDO"].includes(f.tipo==="TODOS"?f.estado:f.tipo);
  const buscarPrestamos=!["INGRESO","GASTO","COBRO_PRESTAMO","ANULADA"].includes(f.tipo==="TODOS"?f.estado:f.tipo);
  const pageSize=20,skip=(f.pagina-1)*pageSize;
  const [transacciones,prestamos]=await Promise.all([
   buscarTx?historial.buscar(usuarioId,f,{prefijo:true}):[],
   buscarPrestamos?Prestamo.find(loanFilter).sort({fechaInicio:-1,_id:-1}).limit(skip+pageSize+1).maxTimeMS(5000).select("_id direccion origenCuentaPorCobrar contraparte concepto principalMinor saldoMinor estado fechaInicio fechaVencimiento createdAt").lean():[]
  ]);
  const items=[...transacciones.map(t=>({...t,clase:"MOVIMIENTO"})),...prestamos.map(p=>({...p,clase:"CUENTA_POR_COBRAR"}))].sort((a,b)=>new Date(b.fecha||b.fechaInicio)-new Date(a.fecha||a.fechaInicio)||String(b._id).localeCompare(String(a._id))||a.clase.localeCompare(b.clase)).slice(skip,skip+pageSize+1);
  return res.json({ok:true,items:items.slice(0,pageSize), pagina:f.pagina,hayMas:items.length>pageSize,soloLectura:true});
 }catch(e){console.error("[HISTORIAL_PERSONAL_BUSCAR]","LECTURA_NO_CONFIRMADA");return res.status(500).json({ok:false,error:"No fue posible buscar en el historial"});}
});
router.get("/prestamos",async(req,res)=>{const Prestamo=require("./models/prestamoPersonal.model");const prestamos=await Prestamo.find({usuarioId:req.personalAuth.userId}).sort({estado:1,fechaVencimiento:1,createdAt:-1}).lean();return res.json({ok:true,prestamos});});
router.post("/prestamos",async(req,res)=>{
 try{const r=await require("./services/creacionPrestamoRecuperablePersonal.service").crear(req.personalAuth.userId,req.get("Idempotency-Key"),req.body);return res.status(r.duplicado?200:201).json({ok:true,...r});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo confirmar la creación del préstamo"});}
});
router.get("/prestamos/confirmacion-creacion/:solicitudId",async(req,res)=>{
 try{return res.json({ok:true,recibo:await require("./services/creacionPrestamoRecuperablePersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar la confirmación del préstamo"});}
});
const editarPrestamoSchema=Joi.object({
 contraparte:Joi.string().trim().min(1).max(140),
 concepto:Joi.string().trim().min(1).max(160),
 origenCuentaPorCobrar:Joi.string().valid("PRESTAMO","TRABAJO","OTRO"),
 principalMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER),
 cuotaMinor:Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER),
 tasaMensualPct:Joi.number().min(0).max(100),
 fechaVencimiento:Joi.date().iso().allow(null),
 numeroCuotas:Joi.number().integer().min(1).max(360),
 periodicidad:Joi.string().valid("UNICA","SEMANAL","QUINCENAL","MENSUAL"),
 diaPago:Joi.number().integer().min(1).max(31),
 periodicidadConfirmada:Joi.boolean()
}).min(1);
router.get("/prestamos/:id/cuotas",async(req,res)=>{
 if(!/^[0-9a-f]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});
 try{
 const {prestamo:p,pagos:vigentes,totalPagadoRealMinor}=await require("./services/reversionCuotaCreditoPersonal.service").obtenerPagosCredito(req.personalAuth.userId,req.params.id);
 const pagos=vigentes.map(t=>({_id:t._id,descripcion:t.descripcion,montoMinor:t.montoMinor,montoPagadoRealMinor:t.montoPagadoRealMinor,fecha:t.fecha}));
 const vencimientoOriginal=p.fechaVencimiento?new Date(p.fechaVencimiento):null;
 let proximoVencimiento=null,frecuenciaSinConfirmar=false;
 if(p.saldoMinor>0&&vencimientoOriginal&&!Number.isNaN(vencimientoOriginal.getTime())){
  if(p.periodicidad==="MENSUAL"||(p.periodicidad==null&&pagos.length>0)){
   const anio=vencimientoOriginal.getUTCFullYear(),mes=vencimientoOriginal.getUTCMonth(),dia=vencimientoOriginal.getUTCDate();
   const base=new Date(Date.UTC(anio,mes+pagos.length,1));
   const ultimoDia=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+1,0)).getUTCDate();
   proximoVencimiento=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth(),Math.min(dia,ultimoDia))).toISOString().slice(0,10);
   frecuenciaSinConfirmar=p.periodicidad!=="MENSUAL";
  }else if(pagos.length===0)proximoVencimiento=vencimientoOriginal.toISOString().slice(0,10);
 }

 return res.json({ok:true,proximoVencimiento,frecuenciaSinConfirmar,totalPagadoRealMinor,valorOriginalMinor:p.principalMinor,costoAdicionalObservadoMinor:pagos.length&&p.saldoMinor===0?totalPagadoRealMinor-p.principalMinor:null,cuotasPagadas:pagos,proximaCuota:pagos.length+1,importeProximaMinor:p.saldoMinor>0?Math.min(p.cuotaMinor||0,p.saldoMinor):0,saldoPendienteMinor:p.saldoMinor,periodicidadConfirmada:Boolean(p.periodicidadConfirmada)});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudieron consultar las cuotas"});}
});
const cuotaPagoSchema=Joi.object({cuentaId:Joi.string().hex().length(24).allow(null).default(null),modo:Joi.string().valid("CUENTA","HISTORICO").default("CUENTA"),numeroCuota:Joi.number().integer().min(1).max(600).required(),montoPagadoRealMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).required(),externalId:Joi.string().guid({version:"uuidv4"}).required()});
router.post("/prestamos/:id/cuotas/pagar",validate(cuotaPagoSchema),async(req,res)=>{
 if(!/^[0-9a-f]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});
 try{return res.json({ok:true,resultado:await patrimonioPersonal.pagarCuotaCredito(req.personalAuth.userId,{prestamoId:req.params.id,...req.validated},require("./services/auditoriaRegistroPersonal.service").opcionesCuotaHttp(req))});}
 catch(e){return res.status(e.statusCode||(e.code===11000?409:500)).json({ok:false,error:e.statusCode?e.message:e.code===11000?"Operación concurrente; consulta la cuota antes de reintentar":"No se pudo registrar la cuota"});}
});
router.get("/prestamos/:id/cuotas/:movimientoId/recibos/:clave",limiteCalendarioIngreso,require("./services/restauracionCicloPagoPersonal.handler").crearHandler("RECIBO"));
router.get("/prestamos/:id/cuotas/:movimientoId/recuperacion",limiteCalendarioIngreso,require("./services/restauracionCicloPagoPersonal.handler").crearHandler("CONSULTAR"));
router.post("/prestamos/:id/cuotas/restaurar-con-ciclo",limiteCalendarioIngreso,require("./services/restauracionCicloPagoPersonal.handler").crearHandler("RESTAURAR"));
router.post("/prestamos/:id/cuotas/deshacer",require("./services/reversionCuotaCredito.handler").crearReversionCuotaCredito());
router.patch("/prestamos/:id",validate(editarPrestamoSchema),async(req,res)=>{
 try{
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});
  const prestamo=await patrimonioPersonal.corregirPrestamo(req.personalAuth.userId,req.params.id,req.validated,{confirmacion:req.body.confirmacion,solicitudId:req.get("Idempotency-Key")},{capturarContexto:()=>require("./security/contextoAuditoriaCorreccionPrestamoPersonal.service").capturar(req,req.personalAuth.userId)});
  return res.json({ok:true,prestamo});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo corregir el préstamo"});}
});
router.get("/prestamos/:id/imputaciones/recibos/:clave",require("./services/imputacionPagoPersonal.handler").crearHandler("RECIBO"));
router.get("/prestamos/:id/imputaciones",require("./services/imputacionPagoPersonal.handler").crearHandler("CONSULTAR"));
router.post("/prestamos/:id/imputaciones",limiteCalendarioIngreso,require("./services/imputacionPagoPersonal.handler").crearHandler("APLICAR"));
router.get("/prestamos/:id/confirmaciones-origen/recibos/:clave",async(req,res)=>{
 res.set("Cache-Control","no-store");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"El recibo no admite parámetros"});return res.json({ok:true,...await require("./services/reciboOrigenCobroPersonal.service").consultar(req.personalAuth.userId,req.params.id,req.params.clave)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el recibo; conserva la solicitud pendiente"});}
});
router.post("/prestamos/:id/confirmar-origen",async(req,res)=>{
 try{
  if(!/^[a-f0-9]{24}$/i.test(req.params.id)||Object.keys(req.query).length||!/^origen_cobro_[A-Za-z0-9_-]{8,80}$/.test(req.get("Idempotency-Key")||""))return res.status(400).json({ok:false,error:"Identificador de confirmación inválido"});
  const {error,value}=Joi.object({confirmacion:Joi.boolean().valid(true).required(),origenCuentaPorCobrar:Joi.string().valid("TRABAJO","PRESTAMO","OTRO").required(),versionOrigen:Joi.string().pattern(/^[a-f0-9]{64}$/).required()}).validate(req.body,{convert:false});
  if(error)return res.status(400).json({ok:false,error:"Origen, versión y confirmación explícita requeridos"});
  const prestamo=await patrimonioPersonal.corregirPrestamo(req.personalAuth.userId,req.params.id,{origenCuentaPorCobrar:value.origenCuentaPorCobrar,versionOrigen:value.versionOrigen},{confirmacion:true,solicitudId:req.get("Idempotency-Key")},{capturarContexto:()=>require("./security/contextoAuditoriaCorreccionPrestamoPersonal.service").capturar(req,req.personalAuth.userId)});return res.json({ok:true,prestamo,reciboOrigen:require("./services/reciboOrigenCobroPersonal.service").publico(req.personalAuth.userId,String(prestamo._id),req.get("Idempotency-Key"),{versionOrigen:value.versionOrigen,origenCuentaPorCobrar:value.origenCuentaPorCobrar},prestamo.correccion.hash,prestamo.correccion.duplicado)});
 }catch(e){return res.status(e.statusCode||(e.code===11000?409:500)).json({ok:false,error:e.statusCode?e.message:"No se confirmó el origen; conserva la solicitud para consultar su resultado"});}
});
router.get("/prestamos/:id/origen-cobro",async(req,res)=>{
 try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"La consulta no admite parámetros"});res.set("Cache-Control","no-store");return res.json({ok:true,...await require("./services/diagnosticoOrigenCobroPersonal.service").consultar(req.personalAuth.userId,req.params.id)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el origen; conserva los originales"});}
});
router.get("/prestamos/:id/correcciones",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{return res.json({ok:true,...await require("./services/correccionPrestamoPersonal.service").historial(req.personalAuth.userId,req.params.id)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo consultar el historial de correcciones"});}
});
const cobroSchema=Joi.object({montoMinor:Joi.number().integer().min(1).required(),cuentaId:Joi.string().hex().length(24).optional(),externalId:Joi.string().guid({version:"uuidv4"}).required()});
router.post("/prestamos/:id/cobros",validate(cobroSchema),async(req,res)=>{try{if(!/^[0-9a-fA-F]{24}$/.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});const resultado=await patrimonioPersonal.cobrarCuentaPorCobrar(req.personalAuth.userId,{prestamoId:req.params.id,...req.validated},require("./services/auditoriaRegistroPersonal.service").opcionesCobroHttp(req));return res.status(resultado.duplicado?200:201).json({ok:true,...resultado});}catch(e){return res.status(e.statusCode|| (e.code===11000?409:500)).json({ok:false,error:e.statusCode?e.message:"No se pudo registrar el cobro"});}});
const transferenciaSchema=Joi.object({origenId:Joi.string().hex().length(24).required(),destinoId:Joi.string().hex().length(24).required(),montoMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).required(),externalId:Joi.string().guid({version:"uuidv4"}).required()});
router.get("/transferencias/recibos/:externalId",async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Consulta el recibo propio sin filtros"});return res.json({ok:true,recibo:await require("./services/transferenciaDirectaPersonal.service").consultar(req.personalAuth.userId,req.params.externalId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el recibo de transferencia"});}});
router.get("/transferencias/:externalId/historial",async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).some(k=>k!=="antes"))return res.status(400).json({ok:false,error:"Consulta el historial propio sin filtros ajenos"});return res.json({ok:true,...await require("./services/cicloTransferenciaDirectaPersonal.service").historial(req.personalAuth.userId,req.params.externalId,req.query.antes)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo consultar el historial de transferencia"});}});
router.get("/transferencias/originales",async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).some(k=>k!=="antes"))return res.status(400).json({ok:false,error:"Consulta transferencias propias sin filtros ajenos"});return res.json({ok:true,...await require("./services/cicloTransferenciaDirectaPersonal.service").listar(req.personalAuth.userId,req.query.antes)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo consultar las transferencias"});}});
router.get("/transferencias/:externalId/estado",async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Consulta el estado propio sin filtros"});return res.json({ok:true,estado:await require("./services/cicloTransferenciaDirectaPersonal.service").estado(req.personalAuth.userId,req.params.externalId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el estado de transferencia"});}});
router.get("/transferencias/:externalId/cierres",async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).some(k=>k!=="antes"))return res.status(400).json({ok:false,error:"Consulta cierres propios sin filtros ajenos"});return res.json({ok:true,...await require("./services/cierreTransferenciaPersonal.service").listar(req.personalAuth.userId,req.params.externalId,req.query.antes)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudieron consultar los cierres"});}});
router.post("/transferencias/:externalId/cerrar-solicitud",async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Confirma el cierre sin filtros"});const resultado=await require("./services/cierreTransferenciaPersonal.service").cerrar(req.personalAuth.userId,req.params.externalId,req.get("Idempotency-Key"),req.body,{capturarContexto:()=>require("./security/contextoAuditoriaTransferenciaPersonal.service").capturar(req,req.personalAuth.userId)});return res.status(resultado.duplicado?200:201).json({ok:true,...resultado});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el cierre de transferencia"});}});
for(const [ruta,tipo] of [["anular","ANULACION"],["restaurar","RESTAURACION"]])router.post("/transferencias/:externalId/"+ruta,async(req,res)=>{res.set("Cache-Control","private, no-store");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Confirma el cambio sin filtros"});const resultado=await require("./services/cicloTransferenciaDirectaPersonal.service").aplicar(req.personalAuth.userId,req.params.externalId,tipo,req.body,req.get("Idempotency-Key"),{capturarContexto:()=>require("./security/contextoAuditoriaTransferenciaPersonal.service").capturar(req,req.personalAuth.userId)});return res.status(resultado.duplicado?200:201).json({ok:true,...resultado});}catch(e){return res.status(e.statusCode||(e.code===11000?409:500)).json({ok:false,error:e.statusCode?e.message:"No se pudo confirmar el cambio de transferencia"});}});
router.post("/transferencias",validate(transferenciaSchema,{convert:false,stripUnknown:false,allowUnknown:false}),async(req,res)=>{try{return res.json({ok:true,transferencia:await patrimonioPersonal.transferir(req.personalAuth.userId,req.validated,{capturarContexto:()=>require("./security/contextoAuditoriaTransferenciaPersonal.service").capturar(req,req.personalAuth.userId)})});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});

const inversionAnalisisSchema=Joi.object({capitalMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).required(),perfilRiesgo:Joi.string().valid("CONSERVADOR","MODERADO","AGRESIVO"),horizonteMeses:Joi.number().integer().min(1).max(600),drawdownMaxPct:Joi.number().min(0).max(100).required(),liquidezMaxDias:Joi.number().integer().min(0).max(3650).required()});
router.post("/inversiones/inteligencia",validate(inversionAnalisisSchema),async(req,res)=>{try{return res.json({ok:true,recomendacion:await investmentIntelligence.analizar(req.personalAuth.userId,req.validated)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
const mentorFeedbackSchema=Joi.object({decisionId:Joi.string().max(120).required(),rubro:Joi.string().max(80).default("GENERAL"),accion:Joi.string().valid("ACEPTADA","RECHAZADA").required(),motivo:Joi.string().allow("").max(240).default("")});router.post("/mentor/feedback",validate(mentorFeedbackSchema),async(req,res)=>{try{return res.json({ok:true,preferencias:await mentorAdaptativo.registrar(req.personalAuth.userId,req.validated)});}catch(e){if(e?.code===11000)return res.status(409).json({ok:false,error:"Esta decisión ya recibió feedback"});throw e}});
router.get("/inversiones/inteligencia/ultima",async(req,res)=>{const r=await RecomendacionInversion.findOne({usuarioId:req.personalAuth.userId}).sort({timestamp:-1}).lean();return res.json({ok:true,recomendacion:r});});

const capturaSchema=Joi.object({texto:Joi.string().trim().min(2).max(5000).required(),canal:Joi.string().valid("TEXTO","AUDIO_TRANSCRITO").default("TEXTO")});
router.get("/copilot/historial",async(req,res)=>{try{const Turno=require("./models/turnoConversacionalPersonal.model");const turnos=await Turno.find({usuarioId:req.personalAuth.userId}).sort({createdAt:-1}).limit(50).lean();return res.json({ok:true,turnos:turnos.reverse()});}catch(e){return res.status(500).json({ok:false,error:"Error interno"});}});
router.get("/copilot/confirmacion/:solicitudId",require("./services/capturaCopilotPersonal.handler").crearHandler({consulta:true}));
router.post("/copilot",require("./services/capturaCopilotPersonal.handler").crearHandler());
router.post("/captura/interpretar",validate(capturaSchema),async(req,res)=>{try{return res.status(201).json({ok:true,borrador:await interpreteFinanciero.crearBorrador(req.personalAuth.userId,req.validated)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
router.get("/captura/pendientes",async(req,res)=>{
 const filas=await BorradorFinanciero.find({usuarioId:req.personalAuth.userId,estado:{$in:["PENDIENTE","PARCIAL"]}}).sort({createdAt:-1}).limit(50).lean();
 return res.json({ok:true,borradores:filas.map(b=>({...b,versionAprobacion:require("./services/reciboAprobacionPersonal.service").versionBorrador(b)}))});
});
router.post("/captura/:id/aprobar",async(req,res)=>{if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});try{return res.json({ok:true,resultado:await aprobacionConversacional.aprobar(req.personalAuth.userId,req.params.id,null,{confirmacion:req.body?.confirmacion,versionBorrador:req.body?.versionBorrador,solicitudId:req.get("Idempotency-Key")},require("./services/reciboAprobacionPersonal.service").opcionesHttp(req))});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});router.post("/captura/:id/items/:itemId/aprobar",async(req,res)=>{if(!/^[a-f0-9]{24}$/i.test(req.params.id)||!/^[a-f0-9]{24}$/i.test(req.params.itemId))return res.status(400).json({ok:false,error:"Identificador inválido"});try{return res.json({ok:true,resultado:await aprobacionConversacional.aprobar(req.personalAuth.userId,req.params.id,req.params.itemId,{confirmacion:req.body?.confirmacion,versionBorrador:req.body?.versionBorrador,solicitudId:req.get("Idempotency-Key")},require("./services/reciboAprobacionPersonal.service").opcionesHttp(req))});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
router.get("/captura/confirmacion-aprobacion/:solicitudId",async(req,res)=>{
 try{return res.json({ok:true,recibo:await require("./services/reciboAprobacionPersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el recibo de aprobación"});}
});
router.get("/captura/descartados",require("./services/cicloBorradorPersonal.handler").crear("LISTAR"));
router.get("/captura/recibos-ciclo/:solicitudId",require("./services/cicloBorradorPersonal.handler").crear("RECIBO"));
router.post("/captura/:id/descartar",limiteCalendarioIngreso,require("./services/cicloBorradorPersonal.handler").crear("DESCARTE"));
router.post("/captura/:id/restaurar-descarte",limiteCalendarioIngreso,require("./services/cicloBorradorPersonal.handler").crear("RESTAURACION"));

router.post("/migracion/ledger",async(req,res)=>{try{return res.json({ok:true,reporte:await migracionLedger.migrar(req.personalAuth.userId)});}catch(e){console.error("[FIN_PERSONAL_MIGRACION]",e);return res.status(500).json({ok:false,error:"Migración no completada; datos legacy preservados"});}});
router.get("/migracion/reconciliacion",async(req,res)=>{try{return res.json({ok:true,reporte:await migracionLedger.reconciliar(req.personalAuth.userId)});}catch(e){return res.status(500).json({ok:false,error:"No fue posible reconciliar"});}});
const pregunta=Joi.object({pregunta:Joi.string().trim().min(2).max(500).required()});
router.post("/consulta",validate(pregunta),async(req,res)=>res.json({ok:true,resultado:await consulta.consultar(req.personalAuth.userId,req.validated.pregunta)}));
const decisionInput=Joi.object({desde:Joi.date().iso().required(),hasta:Joi.date().iso().required(),objetivoAhorroPct:Joi.number().min(0).max(100).default(20),ingresoMensual:Joi.number().min(0).default(0),pagoExtraDisponible:Joi.number().min(0).default(0),umbralCargaPct:Joi.number().min(0).max(100).default(35)});
router.post("/cerebro/decidir",validate(decisionInput),async(req,res)=>res.json({ok:true,decision:await cerebroPersonal.tomarDecisionPersonal(req.personalAuth.userId,req.validated)}));

const transaccion=Joi.object({prestamoId:Joi.string().hex().length(24).allow(null),recurrenteOrigenId:Joi.string().hex().length(24),tipo:Joi.string().valid("INGRESO","GASTO","PAGO_DEUDA","PRESTAMO_OTORGADO","PRESTAMO_RECIBIDO","COBRO_PRESTAMO").required(),montoMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).required(),moneda:Joi.string().valid("COP").default("COP"),concepto:Joi.string().trim().max(140).required(),categoria:Joi.string().trim().max(80).required(),subcategoria:Joi.string().trim().max(80).allow("").default(""),cuenta:Joi.string().trim().max(100).default("EFECTIVO"),medioPago:Joi.string().valid("EFECTIVO","DEBITO","CREDITO","TRANSFERENCIA","PSE","OTRO").default("EFECTIVO"),contraparte:Joi.string().trim().max(140).allow("").default(""),descripcion:Joi.string().trim().max(240).allow("").default(""),recurrente:Joi.boolean().default(false),frecuencia:Joi.string().valid("NINGUNA","DIARIA","SEMANAL","QUINCENAL","MENSUAL","ANUAL").default("NINGUNA"),fecha:Joi.date().iso().required(),origen:Joi.string().valid("MANUAL","OPEN_BANKING","PASARELA","COMPROBANTE","SISTEMA").default("MANUAL"),externalId:Joi.string().max(160),metadatosSensibles:Joi.object().unknown(true)});
router.get("/tarjetas",async(req,res)=>{try{return res.json({ok:true,tarjetas:await tarjetaCredito.listar(req.personalAuth.userId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudieron consultar las tarjetas"});}});
router.get("/tarjetas/:deudaId/pagos/:solicitudId/vigencia",async(req,res)=>{
 res.set("Cache-Control","private, no-store, max-age=0");
 try{if(Object.keys(req.query||{}).length)return res.status(400).json({ok:false,error:"Consulta el pago sin filtros"});
  return res.json({ok:true,vigencia:await require("./services/cicloTarjetaPersonal.service").consultarVigenciaPago(req.personalAuth.userId,req.params.deudaId,req.params.solicitudId)});
 }catch(e){const status=[400,404,409,422,503].includes(e.statusCode)?e.statusCode:500;return res.status(status).json({ok:false,error:"No se pudo verificar la vigencia del pago; conserva la referencia"});}
});
router.get("/tarjetas/recibos",async(req,res)=>{try{const q=req.query||{};if(Object.keys(q).some(k=>k!=="despues")||q.despues!==undefined&&(typeof q.despues!=="string"||!/^tarjeta_[A-Za-z0-9_-]{8,80}$/.test(q.despues)))return res.status(400).json({ok:false,error:"Cursor de recibos no válido"});return res.json({ok:true,historial:await require("./services/operacionTarjetaRecuperablePersonal.service").listar(req.personalAuth.userId,q.despues??"")});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo consultar el historial de tarjeta"});}});
for(const [path,tipo] of [["/tarjetas/compras","COMPRA"],["/tarjetas/pagos","PAGO"]]){
 router.post(path+"/ciclo/:originalSolicitudId/cerrar-solicitud",limiteCalendarioIngreso,async(req,res)=>{res.set("Cache-Control","private, no-store, max-age=0");try{if(Object.keys(req.query||{}).length)return res.status(400).json({ok:false,error:"Cierra la solicitud sin filtros"});const r=await require("./services/cicloTarjetaPersonal.service").cerrar(req.personalAuth.userId,req.params.originalSolicitudId,tipo,req.get("Idempotency-Key"),req.body,{capturarContexto:()=>require("./security/contextoAuditoriaCompensacionPersonal.service").capturar(req,req.personalAuth.userId)});return res.status(r.duplicado?200:201).json({ok:true,...r});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible cerrar la solicitud de ciclo de tarjeta"});}});
 router.get(path+"/ciclo/:originalSolicitudId",async(req,res)=>{try{if(Object.keys(req.query||{}).length)return res.status(400).json({ok:false,error:"Consulta el ciclo sin filtros"});return res.json({ok:true,estado:await require("./services/cicloTarjetaPersonal.service").estado(req.personalAuth.userId,req.params.originalSolicitudId,tipo)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el ciclo de tarjeta"});}});
 router.get(path+"/ciclo/:originalSolicitudId/cierres",async(req,res)=>{res.set("Cache-Control","private, no-store, max-age=0");try{const q=req.query||{};if(Object.keys(q).some(k=>k!=="cursor")||q.cursor!==undefined&&(typeof q.cursor!=="string"||q.cursor.length>1024||! /^[A-Za-z0-9_-]+$/.test(q.cursor)))return res.status(400).json({ok:false,error:"Cursor de cierres de tarjeta no válido"});return res.json({ok:true,historial:await require("./services/cicloTarjetaPersonal.service").listarCierres(req.personalAuth.userId,req.params.originalSolicitudId,tipo,q.cursor??"")});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar los cierres de tarjeta"});}});
 router.get(path+"/ciclo/:originalSolicitudId/historial",async(req,res)=>{try{const q=req.query||{};if(Object.keys(q).some(k=>k!=="cursor")||q.cursor!==undefined&&(typeof q.cursor!=="string"||q.cursor.length>1024||! /^[A-Za-z0-9_-]+$/.test(q.cursor)))return res.status(400).json({ok:false,error:"Cursor del historial de ciclos no válido"});return res.json({ok:true,historial:await require("./services/cicloTarjetaPersonal.service").listar(req.personalAuth.userId,req.params.originalSolicitudId,tipo,q.cursor??"")});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el historial de ciclos de tarjeta"});}});
 router.get(path+"/ciclo/:originalSolicitudId/confirmacion/:solicitudId",async(req,res)=>{try{if(Object.keys(req.query||{}).length)return res.status(400).json({ok:false,error:"Consulta el recibo del ciclo sin filtros"});return res.json({ok:true,recibo:await require("./services/cicloTarjetaPersonal.service").consultar(req.personalAuth.userId,req.params.originalSolicitudId,tipo,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo consultar el recibo del ciclo de tarjeta"});}});

 router.get(path+"/previsualizar-anulacion/:solicitudId",async(req,res)=>{try{if(Object.keys(req.query||{}).length)return res.status(400).json({ok:false,error:"Consulta la referencia sin filtros"});return res.json({ok:true,previsualizacion:await require("./services/operacionTarjetaRecuperablePersonal.service").previsualizarAnulacion(req.personalAuth.userId,req.params.solicitudId,tipo)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar la previsualización de tarjeta"});}});
 router.post(path,async(req,res)=>{try{const S=require("./services/operacionTarjetaRecuperablePersonal.service"),Aud=require("./security/contextoAuditoriaTarjetaPersonal.service"),r=await S.crear(req.personalAuth.userId,req.get("Idempotency-Key"),tipo,req.body,{capturarContexto:()=>Aud.capturar(req,req.personalAuth.userId)});return res.status(r.duplicado?200:201).json({ok:true,...r});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo confirmar la operación de tarjeta"});}});
 router.get(path+"/confirmacion/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await require("./services/operacionTarjetaRecuperablePersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId,tipo)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo consultar la operación de tarjeta"});}});
}
router.post("/transacciones/confirmar-intento",validate(transaccion),async(req,res)=>{
 try{
  const resultado=await flujoCaja.confirmarRegistroIntento(req.personalAuth.userId,req.validated);
  return res.json({ok:true,...resultado});
 }catch(e){
  return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar el intento"});
 }
});
router.post("/transacciones/constancia-intento",(req,res,next)=>{res.set("Cache-Control","private, no-store");next();},validate(transaccion),async(req,res)=>{
 try{require("../../public/finanzas-personales-constancia").cuerpo(req.validated);}catch{return res.status(400).json({ok:false,error:"Solicitud manual no verificable"});}
 try{const r=await flujoCaja.confirmarRegistroIntento(req.personalAuth.userId,req.validated,{incluirConstancia:true});return res.json({ok:true,constancia:r.constancia||null});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible consultar la constancia"});}
});
router.post("/transacciones",validate(transaccion),async(req,res)=>{try{return res.status(201).json({ok:true,transaccion:await flujoCaja.registrarTransaccion(req.personalAuth.userId,req.validated,require("./services/auditoriaRegistroPersonal.service").opcionesHttp(req))});}catch(e){if(e?.code===11000)return res.status(409).json({ok:false,error:"Transacción duplicada"});return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
router.get("/transacciones/:id/auditoria",require("./services/auditoriaMovimientoPersonal.handler").crearHandler());
const correccionTx=Joi.object({tipo:Joi.string().valid("INGRESO","GASTO"),montoMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER),concepto:Joi.string().trim().max(140),categoria:Joi.string().trim().max(80)}).min(1);
router.patch("/transacciones/:id",validate(correccionTx),require("./services/compensacionPersonal.handler").crearHandler({tipo:"CORRECCION"}));
const restauracionTx=Joi.object({confirmar:Joi.boolean().strict().valid(true).required(),anulacionHash:Joi.string().pattern(/^[a-f0-9]{64}$/).required()});
router.post("/transacciones/:id/restaurar",validate(restauracionTx),require("./services/compensacionPersonal.handler").crearHandler({tipo:"RESTAURACION"}));
router.delete("/transacciones/:id",require("./services/compensacionPersonal.handler").crearHandler({tipo:"ANULACION"}));
router.get("/flujo-caja",async(req,res)=>{try{const desde=req.query.desde,hasta=req.query.hasta;if(!desde||!hasta)return res.status(400).json({ok:false,error:"desde y hasta son obligatorios"});return res.json({ok:true,flujo:await flujoCaja.flujoPeriodo(req.personalAuth.userId,{desde,hasta})});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
const movimiento=Joi.object({tipo:Joi.string().valid("INGRESO","GASTO").required(),monto:Joi.number().integer().positive().max(Number.MAX_SAFE_INTEGER).required(),concepto:Joi.string().max(140).required(),categoria:Joi.string().max(80).required(),subcategoria:Joi.string().max(80).allow("").default(""),cuenta:Joi.string().max(100).default("EFECTIVO"),medioPago:Joi.string().valid("EFECTIVO","DEBITO","CREDITO","TRANSFERENCIA","PSE","OTRO").default("EFECTIVO"),contraparte:Joi.string().max(140).allow("").default(""),descripcion:Joi.string().max(240).allow("").default(""),fecha:Joi.date().iso().required(),recurrente:Joi.boolean().default(false),recurrenteOrigenId:Joi.string().hex().length(24),frecuencia:Joi.string().valid("NINGUNA","DIARIA","SEMANAL","QUINCENAL","MENSUAL","ANUAL").default("NINGUNA"),origen:Joi.string().valid("MANUAL","IMPORTADO","WEBHOOK").default("MANUAL"),externalId:Joi.string().max(160).allow(null)});
router.post("/movimientos",validate(movimiento),async(req,res)=>{try{const d=req.validated;const tx=await flujoCaja.registrarTransaccion(req.personalAuth.userId,{tipo:d.tipo,montoMinor:d.monto,moneda:"COP",concepto:d.concepto,categoria:d.categoria,subcategoria:d.subcategoria,cuenta:d.cuenta,medioPago:d.medioPago,contraparte:d.contraparte,descripcion:d.descripcion,recurrente:d.recurrente,recurrenteOrigenId:d.recurrenteOrigenId,frecuencia:d.frecuencia,fecha:d.fecha,origen:d.origen==="WEBHOOK"?"PASARELA":d.origen==="IMPORTADO"?"SISTEMA":"MANUAL",externalId:d.externalId||undefined},require("./services/auditoriaRegistroPersonal.service").opcionesHttp(req));return res.status(201).json({ok:true,movimiento:tx,fuente:"ledger_canonico"});}catch(e){if(e?.code===11000)return res.status(409).json({ok:false,error:"Movimiento duplicado"});console.error("[FIN_PERSONAL]",e);return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error interno"});}});
router.get("/diagnostico-movimientos",async(req,res)=>{try{
 const Legacy=require("./models/movimiento.model"),Canon=require("./models/TransaccionPersonal"),Prestamo=require("./models/prestamoPersonal.model");
 const usuarioId=req.personalAuth.userId;
 const [legacy,canonicos,anulados,deudas]=await Promise.all([
  Legacy.countDocuments({userId:usuarioId}),
  Canon.countDocuments({usuarioId,estado:{$ne:"ANULADA"},tipo:{$in:["INGRESO","GASTO"]}}),
  Canon.countDocuments({usuarioId,estado:"ANULADA"}),
  Prestamo.countDocuments({usuarioId})
 ]);
 return res.json({ok:true,diagnostico:{movimientosHistoricos:legacy,movimientosActivos:canonicos,movimientosAnulados:anulados,prestamos:deudas,soloLectura:true}});
 }catch(e){console.error("[FIN_PERSONAL_DIAGNOSTICO]",e.message);return res.status(500).json({ok:false,error:"No fue posible verificar el historial"});}
});
router.get("/reconciliar-ingresos-trabajo/previsualizacion",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  if(Object.keys(req.query).length) return res.status(400).json({ok:false,error:"La selección se obtiene de tus cobros propios, sin filtros enviados"});
  const seleccion=await require("./services/reclasificarTrabajoCompensadoPersonal.service").previsualizarIngresosTrabajo(req.personalAuth.userId);
  return res.json({ok:true,...seleccion});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible previsualizar la revisión"});}
});
router.get("/reconciliar-ingresos-trabajo/recibos",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{if(Object.keys(req.query).some(k=>k!=="cursor"))return res.status(400).json({ok:false,error:"Solo se admite el cursor del historial propio"});
  const resultado=await require("./services/reciboRevisionTrabajoPersonal.service").listar(req.personalAuth.userId,req.query.cursor===undefined?null:req.query.cursor);return res.json({ok:true,...resultado});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible consultar el historial de recibos"});}
});
router.get("/reconciliar-ingresos-trabajo/recibos/:solicitudId",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{const resultado=await require("./services/reciboRevisionTrabajoPersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId);return res.json({ok:true,...resultado});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo"});}
});
router.post("/reconciliar-ingresos-trabajo",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  if(!req.body||Object.keys(req.body).some(k=>!["confirmacion","versionSeleccion"].includes(k)))return res.status(400).json({ok:false,error:"Confirma solo la selección previsualizada"});
  const resultado=await require("./services/reclasificarTrabajoCompensadoPersonal.service").reconciliarIngresosTrabajo(req.personalAuth.userId,{...req.body,solicitudId:req.get("Idempotency-Key")},{capturarContexto:()=>require("./services/reciboRevisionTrabajoPersonal.service").Aud.capturar(req,req.personalAuth.userId)});
  if(resultado.recibo.noAplicada)return res.status(409).json({ok:false,...resultado,error:"La selección cambió; revisión no aplicada y conservada en recibo. Previsualiza de nuevo."});
  return res.json({ok:true,...resultado,detalle:"La revisión conserva los cobros originales. Las reclasificaciones confirmadas no crean cobros ni modifican saldos."});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo reconciliar; no se aplicaron cambios parciales"});}
});
router.post("/cuentas-por-cobrar/:id/cerrar-revision-origen-sin-aplicar",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  const {error,value}=Joi.object({confirmacion:Joi.boolean().valid(true).required(),versionOrigen:Joi.string().pattern(/^[a-f0-9]{64}$/)}).required().validate(req.body,{convert:false});
  if(error)return res.status(400).json({ok:false,error:"Confirma el cierre conservando el cuerpo y la clave de la revisión original"});
  const resultado=await require("./services/reciboRevisionOrigenTrabajoPersonal.service").cerrarSinAplicar(req.personalAuth.userId,req.params.id,{...value,solicitudId:req.get("Idempotency-Key")},{capturarContexto:()=>require("./security/contextoAuditoriaCorreccionPrestamoPersonal.service").capturar(req,req.personalAuth.userId)});
  return res.json({ok:true,...resultado});
 }catch(e){return res.status(e.statusCode||(e.code===11000?409:500)).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el cierre; conserva la solicitud original"});}
});
router.get("/revisiones-origen-trabajo/recibos/:solicitudId",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Consulta solo la clave propia, sin filtros"});const resultado=await require("./services/reciboRevisionOrigenTrabajoPersonal.service").consultarPorClave(req.personalAuth.userId,req.params.solicitudId);return res.json({ok:true,...resultado});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo legado"});}
});
router.get("/cuentas-por-cobrar/:id/revisiones-origen-trabajo/recibos/:solicitudId",async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"El recibo se consulta por su cuenta y clave propias, sin filtros"});
  const resultado=await require("./services/reciboRevisionOrigenTrabajoPersonal.service").consultar(req.personalAuth.userId,req.params.id,req.params.solicitudId);
  return res.json({ok:true,...resultado});
 }catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo de revisión"});}
});
router.post("/cuentas-por-cobrar/:id/corregir-origen-trabajo",async(req,res)=>{
 try{
  const {error,value}=Joi.object({confirmacion:Joi.boolean().valid(true).required(),versionOrigen:Joi.string().pattern(/^[a-f0-9]{64}$/)}).required().validate(req.body,{convert:false});
  if(error)return res.status(400).json({ok:false,error:"Confirma solo la selección vigente de origen; conserva el cuerpo original de una solicitud histórica"});
  const resultado=await require("./services/reclasificarTrabajoCompensadoPersonal.service").corregirOrigenTrabajo(req.personalAuth.userId,req.params.id,{confirmacion:true,solicitudId:req.get("Idempotency-Key"),...(value.versionOrigen!==undefined?{versionOrigen:value.versionOrigen}:{})},{capturarContexto:()=>require("./security/contextoAuditoriaCorreccionPrestamoPersonal.service").capturar(req,req.personalAuth.userId)});
  const detalle=resultado.correccion.duplicado?"Confirmación anterior recuperada; no se aplicaron reclasificaciones nuevas.":resultado.reclasificados>0?"Se registraron reclasificaciones compensatorias sin cambiar caja ni cobros originales.":"Origen confirmado en auditoría; no fue necesario reclasificar cobros ni modificar caja.";
  return res.json({ok:true,...resultado,detalle});
 }catch(e){return res.status(e.statusCode||(e.code===11000?409:500)).json({ok:false,error:e.statusCode?e.message:"No fue posible corregir la cuenta"});}
});
// Diagnósticos sobre el estado efectivo: una reparación no debe seguir apareciendo pendiente.
async function movimientosDiagnosticoVigentes(usuarioId,{prestamoIds,montoMinor,tipos,incluirAnuladas=false,limite,orden="fecha",campos}){
 const filas=await require("./services/consultaCompensadaPersonal.service").consultarPeriodo({usuarioId,
  desde:"0001-01-01T00:00:00.000Z",hasta:"9999-12-31T23:59:59.999Z",incluirAnuladas});
 const ids=prestamoIds?new Set(prestamoIds.map(String)):null;
 const visibles=filas.filter(m=>(!ids||ids.has(String(m.prestamoId)))&&
  (montoMinor===undefined||m.montoMinor===montoMinor)&&(!tipos||tipos.includes(m.tipo)))
  .sort((a,b)=>+new Date(b[orden])-+new Date(a[orden])||String(b._id).localeCompare(String(a._id)));
 return (limite===undefined?visibles:visibles.slice(0,limite)).map(m=>Object.fromEntries(
  ("_id "+campos).split(" ").filter(k=>Object.hasOwn(m,k)).map(k=>[k,m[k]])));
}
router.get("/rastrear-cobro",async(req,res)=>{try{const monto=Number(req.query.montoMinor);if(!Number.isSafeInteger(monto)||monto<=0)return res.status(400).json({ok:false,error:"Importe inválido"});const Prestamo=require("./models/prestamoPersonal.model"),Transaccion=require("./models/TransaccionPersonal"),Cuenta=require("./models/cuentaFinanciera.model");const usuarioId=req.personalAuth.userId;const [cuentasPorCobrar,movimientos]=await Promise.all([Prestamo.find({usuarioId,direccion:"POR_COBRAR",principalMinor:monto}).select("_id concepto origenCuentaPorCobrar estado principalMinor saldoMinor updatedAt").lean(),movimientosDiagnosticoVigentes(usuarioId,{montoMinor:monto,incluirAnuladas:true,limite:100,orden:"createdAt",campos:"prestamoId tipo montoMinor fecha createdAt cuentaId estado categoria concepto"})]);const ids=[...new Set(movimientos.map(x=>String(x.cuentaId||"")).filter(x=>/^[0-9a-f]{24}$/i.test(x)))];const cuentas=await Cuenta.find({usuarioId,_id:{$in:ids}}).select("_id nombre saldoMinor").lean();const mapa=new Map(cuentas.map(x=>[String(x._id),{nombre:x.nombre,saldoMinor:x.saldoMinor}]));return res.json({ok:true,soloLectura:true,montoMinor:monto,cuentasPorCobrar,movimientos:movimientos.map(x=>({...x,cuentaDestino:mapa.get(String(x.cuentaId))||null})),advertencia:"La ausencia de coincidencias no autoriza crear un segundo cobro."});}catch(e){console.error("[FIN_PERSONAL_RASTREO]",e);return res.status(500).json({ok:false,error:"No se pudo completar el rastreo"});}});
router.get("/diagnostico-cobro-importe",async(req,res)=>{try{const mongoose=require("mongoose"),Prestamo=require("./models/prestamoPersonal.model"),Transaccion=require("./models/TransaccionPersonal");const monto=Number(req.query.montoMinor);if(!Number.isSafeInteger(monto)||monto<1)return res.status(400).json({ok:false,error:"Importe inválido"});const usuarioId=req.personalAuth.userId;const [cuentas,movimientos]=await Promise.all([Prestamo.find({usuarioId,direccion:"POR_COBRAR",$or:[{principalMinor:monto},{saldoMinor:0}]}).sort({updatedAt:-1}).limit(100).select("_id contraparte concepto origenCuentaPorCobrar principalMinor saldoMinor estado updatedAt").lean(),movimientosDiagnosticoVigentes(usuarioId,{montoMinor:monto,tipos:["INGRESO","COBRO_PRESTAMO"],limite:100,campos:"prestamoId tipo montoMinor fecha contraparte cuentaId"})]);return res.json({ok:true,soloLectura:true,importeMinor:monto,cuentas,movimientos,nota:"La coincidencia por importe no prueba identidad; confirmar persona y cuenta antes de corregir."});}catch(e){return res.status(500).json({ok:false,error:"No fue posible auditar el importe"});}});
router.get("/diagnostico-cobro-trabajo",async(req,res)=>{try{const Prestamo=require("./models/prestamoPersonal.model"),Transaccion=require("./models/TransaccionPersonal");const usuarioId=req.personalAuth.userId;const nombre=String(req.query.nombre||"").trim();const monto=Number(req.query.montoMinor);if(nombre.length<2||nombre.length>100||!Number.isSafeInteger(monto)||monto<=0)return res.status(400).json({ok:false,error:"Nombre e importe válidos requeridos"});const escaped=nombre.replace(/[.*+?^\${}()|[\]\\]/g,"\\$&");const cuentas=await Prestamo.find({usuarioId,direccion:"POR_COBRAR",contraparte:{$regex:escaped,$options:"i"},$or:[{principalMinor:monto},{saldoMinor:0}]}).sort({updatedAt:-1}).limit(20).lean();const ids=cuentas.map(x=>x._id);const tx=await movimientosDiagnosticoVigentes(usuarioId,{prestamoIds:ids,campos:"prestamoId tipo montoMinor fecha cuentaId"});return res.json({ok:true,soloLectura:true,casos:cuentas.map(x=>{const movimientos=tx.filter(t=>String(t.prestamoId)===String(x._id));const ingreso=movimientos.filter(t=>t.tipo==="INGRESO").reduce((n,t)=>n+t.montoMinor,0);return{prestamoId:x._id,contraparte:x.contraparte,origen:x.origenCuentaPorCobrar,estado:x.estado,principalMinor:x.principalMinor,saldoMinor:x.saldoMinor,ingresoRegistradoMinor:ingreso,movimientos:movimientos.map(t=>({tipo:t.tipo,montoMinor:t.montoMinor,fecha:t.fecha,cuentaId:t.cuentaId})),requiereRevision:x.saldoMinor===0&&ingreso<monto};})});}catch(e){console.error("[FIN_PERSONAL_DIAGNOSTICO_TRABAJO]",e);return res.status(500).json({ok:false,error:"No fue posible revisar el cobro"});}});
router.get("/diagnostico-cobros",async(req,res)=>{try{const Prestamo=require("./models/prestamoPersonal.model"),Transaccion=require("./models/TransaccionPersonal");const usuarioId=req.personalAuth.userId;const cuentas=await Prestamo.find({usuarioId,direccion:"POR_COBRAR",origenCuentaPorCobrar:"TRABAJO"}).sort({updatedAt:-1}).limit(30).select("_id estado saldoMinor principalMinor concepto").lean();const ids=cuentas.map(x=>x._id);const movimientos=await movimientosDiagnosticoVigentes(usuarioId,{prestamoIds:ids,campos:"prestamoId tipo montoMinor fecha cuentaId"});return res.json({ok:true,soloLectura:true,cobros:cuentas.map(x=>({prestamoId:x._id,estado:x.estado,saldoPendienteMinor:x.saldoMinor,totalRegistradoMinor:movimientos.filter(m=>String(m.prestamoId)===String(x._id)).reduce((a,m)=>a+m.montoMinor,0),requiereRevision:x.estado==="PAGADO"&&movimientos.filter(m=>String(m.prestamoId)===String(x._id)&&m.tipo==="INGRESO").reduce((a,m)=>a+m.montoMinor,0)<x.principalMinor,movimientos:movimientos.filter(m=>String(m.prestamoId)===String(x._id)).map(m=>({tipo:m.tipo,montoMinor:m.montoMinor,fecha:m.fecha,cuentaId:m.cuentaId}))}))});}catch(e){return res.status(500).json({ok:false,error:"No fue posible verificar los cobros"});}});
router.get("/diario",async(req,res)=>{try{const limit=Math.min(Number(req.query.limit)||100,500);return res.json({ok:true,dias:await service.diario(req.personalAuth.userId,{desde:req.query.desde,hasta:req.query.hasta,limit})});}catch(e){console.error("[FIN_PERSONAL_DIARIO]",e);return res.status(500).json({ok:false,error:"Error interno"});}});
router.get("/resumen-periodo",async(req,res)=>{try{const desde=req.query.desde,hasta=req.query.hasta;if(!desde||!hasta)return res.status(400).json({ok:false,error:"desde y hasta son obligatorios"});return res.json({ok:true,resumen:await service.resumenPeriodo(req.personalAuth.userId,{desde,hasta})});}catch(e){console.error("[FIN_PERSONAL_PERIODO]",e);return res.status(500).json({ok:false,error:"Error interno"});}});
const perfil=Joi.object({moneda:Joi.string().length(3),fondoEmergenciaObjetivoMeses:Joi.number().integer().min(1).max(24),ahorroObjetivoPct:Joi.number().min(0).max(100),saldoLiquido:Joi.number().integer().min(0).max(Number.MAX_SAFE_INTEGER)}).min(1);
router.put("/perfil",validate(perfil),async(req,res)=>res.json({ok:true,perfil:await service.upsertPerfil(req.personalAuth.userId,req.validated)}));
const creacionActivo=require("./services/creacionActivoRecuperablePersonal.service");
router.post("/activos",async(req,res)=>{try{const r=await service.registrarActivo(req.personalAuth.userId,req.body,{solicitudId:req.get("Idempotency-Key")});return res.status(r.duplicado?200:201).json({ok:true,...r});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se confirmó el activo; conserva la clave y consulta su recibo"});}});
router.get("/activos/confirmacion-creacion/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await creacionActivo.consultar(req.personalAuth.userId,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el recibo del activo"});}});
// Una deuda no acredita la propiedad, el costo de adquisición ni el valor actual de un bien.
router.post("/activos/reconciliar-moto",async(req,res)=>res.status(422).json({ok:false,error:"No se puede deducir el valor de una moto a partir de una deuda. Revisa tus activos y declara el bien y su valor explícitamente en Agregar activo; no se modificó información."}));

const creacionInversion=require("./services/creacionInversionRecuperablePersonal.service");
router.post("/inversiones",async(req,res)=>{try{const r=await service.registrarInversion(req.personalAuth.userId,req.body,{solicitudId:req.get("Idempotency-Key")});return res.status(r.duplicado?200:201).json({ok:true,...r});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se confirmó la inversión; conserva la clave y consulta su recibo"});}});
router.get("/inversiones/confirmacion-creacion/:solicitudId",async(req,res)=>{try{return res.json({ok:true,recibo:await creacionInversion.consultar(req.personalAuth.userId,req.params.solicitudId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el recibo de la inversión"});}});
const perfilInv=Joi.object({horizonteMeses:Joi.number().integer().min(1).max(600).required(),toleranciaRiesgo:Joi.string().valid("CONSERVADOR","MODERADO","AGRESIVO").required(),necesidadLiquidez:Joi.string().valid("ALTA","MEDIA","BAJA").required(),objetivoPrincipal:Joi.string().valid("PRESERVAR","CRECER","INGRESO","META_ESPECIFICA").required()});
router.put("/perfil-inversion",validate(perfilInv),async(req,res)=>res.json({ok:true,perfil:await service.upsertPerfilInversion(req.personalAuth.userId,req.validated)}));
router.get("/patrimonio",async(req,res)=>{try{return res.json({ok:true,patrimonio:await service.patrimonio(req.personalAuth.userId)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo verificar el patrimonio; revisa tus fuentes"});}});
router.get("/plan-financiero",require("./services/resumenHttpPersonal.handler").crearConsultaDerivadaPersonal("plan",u=>service.planFinanciero(u)));
const creditoLegacyRecuperable=require("./services/creditoLegacyRecuperablePersonal.service");
router.get("/creditos",async(req,res)=>{
 try{return res.json({ok:true,...await creditoLegacyRecuperable.listar(req.personalAuth.userId)});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudieron consultar los créditos previos"});}
});
for(const [metodo,ruta,accion] of [["post","/creditos/:id/incorporar-a-deudas","incorporar"],["delete","/creditos/:id","retirar"],["post","/creditos/:id/restaurar-retiro","restaurar"]]){
 router[metodo](ruta,async(req,res)=>{
  try{return res.json({ok:true,resultado:await creditoLegacyRecuperable[accion](req.personalAuth.userId,req.params.id,req.body)});}
  catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar la operación del crédito"});}
 });
}
router.post("/prestamos/:id/retiros/cerrar-solicitud",limiteCalendarioIngreso,async(req,res)=>{res.set("Cache-Control","private, no-store, max-age=0");try{return res.json({ok:true,...await require("./services/resolucionRetiroDeudaPersonal.service").cerrar(req.personalAuth.userId,req.params.id,req.body,{capturarContexto:()=>require("./security/contextoAuditoriaRetiroDeudaPersonal.service").capturar(req,req.personalAuth.userId)})});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible cerrar la solicitud de retiro"});}});
router.get("/prestamos/:id/retiros/recibos/:clave",async(req,res)=>{res.set("Cache-Control","private, no-store, max-age=0");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Consulta el recibo propio sin filtros"});return res.json({ok:true,...await require("./services/retiroDeudaPersonal.service").consultarRecibo(req.personalAuth.userId,req.params.id,req.params.clave)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo de retiro"});}});
router.get("/prestamos/:id/retiros/resoluciones",require("./security/limiteSeleccionadoV81.middleware").crearLimiteSeleccionadoV81(),async(req,res)=>{res.set("Cache-Control","private, no-store, max-age=0");try{return res.json({ok:true,...await require("./services/historialResolucionesRetiroDeudaPersonal.service").listar(req.personalAuth.userId,req.params.id,req.query)});}catch(e){const status=[400,404,409,503].includes(e.statusCode)?e.statusCode:500;return res.status(status).json({ok:false,error:status===500?"No fue posible verificar el historial de resoluciones de retiro":e.message});}});
router.get("/prestamos/:id/retiros",async(req,res)=>{res.set("Cache-Control","private, no-store, max-age=0");try{if(Object.keys(req.query).length)return res.status(400).json({ok:false,error:"Consulta solo el historial propio sin filtros"});return res.json({ok:true,...await require("./services/retiroDeudaPersonal.service").historial(req.personalAuth.userId,req.params.id)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar los retiros de la deuda"});}});
router.delete("/prestamos/:id",async(req,res)=>{
 if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});
 try{const resultado=await patrimonioPersonal.retirarDeudaVisible(req.personalAuth.userId,req.params.id,req.body,{capturarContexto:()=>require("./security/contextoAuditoriaRetiroDeudaPersonal.service").capturar(req,req.personalAuth.userId)});return res.json({ok:true,resultado});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible retirar la deuda"});}
});
router.post("/prestamos/:id/restaurar-retiro",async(req,res)=>{
 try{const resultado=await require("./services/retiroDeudaPersonal.service").restaurar(req.personalAuth.userId,req.params.id,req.body,{capturarContexto:()=>require("./security/contextoAuditoriaRetiroDeudaPersonal.service").capturar(req,req.personalAuth.userId)});return res.json({ok:true,resultado});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible recuperar la deuda"});}
});
router.post("/creditos",async(req,res)=>{
 try{const r=await require("./services/creacionPrestamoRecuperablePersonal.service").crearCredito(req.personalAuth.userId,req.get("Idempotency-Key"),req.body);return res.status(r.duplicado?200:201).json({ok:true,...r,registro:"DEUDA_CANONICA"});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible confirmar el crédito"});}
});
router.get("/creditos/confirmacion-creacion/:solicitudId",async(req,res)=>{
 try{return res.json({ok:true,recibo:await require("./services/creacionPrestamoRecuperablePersonal.service").consultar(req.personalAuth.userId,req.params.solicitudId,"/creditos")});}
 catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No fue posible verificar el recibo del crédito"});}
});
router.get("/metas/revision-fuentes",require("./services/revisionFuentesMetaPersonal.handler").crear());
router.get("/metas/recibos-ciclo/:solicitudId",require("./services/cicloMetaPersonal.handler").crear("RECIBO"));
router.get("/metas/:id/simulacion-aporte",limiteCalendarioIngreso,require("./services/simulacionAporteMetaPersonal.handler").crear());
router.get("/metas/:id/historial",require("./services/cicloMetaPersonal.handler").crear("HISTORIAL"));
router.post("/metas/:id/adoptar-legado",limiteCalendarioIngreso,require("./services/cicloMetaPersonal.handler").crear("ADOPCION"));
router.post("/metas/:id/corregir",limiteCalendarioIngreso,require("./services/cicloMetaPersonal.handler").crear("CORRECCION"));
router.post("/metas/:id/retirar",limiteCalendarioIngreso,require("./services/cicloMetaPersonal.handler").crear("RETIRO"));
router.post("/metas/:id/restaurar-retiro",limiteCalendarioIngreso,require("./services/cicloMetaPersonal.handler").crear("RESTAURACION"));
router.get("/metas",require("./services/creacionMetaRecuperablePersonal.handler").crear("LISTAR"));
router.get("/metas/confirmacion-creacion/:solicitudId",require("./services/creacionMetaRecuperablePersonal.handler").crear("RECIBO"));
router.post("/metas",limiteCalendarioIngreso,require("./services/creacionMetaRecuperablePersonal.handler").crear("CREAR"));
router.get("/resumen",require("./services/resumenHttpPersonal.handler").crearResumenHttpPersonal());router.get("/analisis",require("./services/resumenHttpPersonal.handler").crearConsultaDerivadaPersonal("analisis",u=>brain.analizar(u)));
const simulacion=Joi.object({capital:Joi.number().positive().required(),tasaMensualPct:Joi.number().min(0).max(100).required(),meses:Joi.number().integer().min(1).max(600).required()});
router.post("/creditos/simular",require("./services/simulacionCreditoExactaPersonal.service").crearHandler(service.simularCredito));
router.post("/creditos/evaluar",validate(simulacion),require("./services/resumenHttpPersonal.handler").crearConsultaDerivadaPersonal("evaluacion",(u,req)=>service.evaluarCredito(u,req.validated)));
const compromisosCuotas=require("./services/compromisosCuotas.service");
const nuevoCompromisoSchema=Joi.object({
 concepto:Joi.string().trim().min(1).max(140).required(),
 categoria:Joi.string().trim().min(1).max(80).required(),
 montoTotalMinor:Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).required(),
 numeroCuotas:Joi.number().integer().min(1).max(360).required()
});
router.get("/compromisos-cuotas",async(req,res)=>{try{return res.json({ok:true,compromisos:await compromisosCuotas.listar(req.personalAuth.userId)});}catch(e){return res.status(500).json({ok:false,error:"No se pudieron consultar compromisos"});}});
router.post("/compromisos-cuotas",validate(nuevoCompromisoSchema),async(req,res)=>{try{return res.status(201).json({ok:true,compromiso:await compromisosCuotas.crear(req.personalAuth.userId,req.validated)});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo crear compromiso"});}});
const pagoCompromisoSchema=Joi.object({numero:Joi.number().integer().min(1).max(360).required(),cuentaId:Joi.string().hex().length(24).allow(null).default(null),modo:Joi.string().valid("CUENTA","HISTORICO").required(),externalId:Joi.string().guid({version:"uuidv4"}).required()});
router.post("/compromisos-cuotas/:id/pagar",validate(pagoCompromisoSchema),async(req,res)=>{if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({ok:false,error:"Identificador inválido"});try{return res.json({ok:true,resultado:await compromisosCuotas.pagar(req.personalAuth.userId,{compromisoId:req.params.id,...req.validated})});}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"No se pudo pagar cuota"});}});
router.post("/compromisos-cuotas/:id/cuotas/:numero/deshacer",require("./services/reversionCuotaCompromiso.handler").crearReversionCuota());
module.exports=router;
