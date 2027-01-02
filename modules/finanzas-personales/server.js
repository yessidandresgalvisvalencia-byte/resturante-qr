"use strict";
require("dotenv").config();
const http=require("http");const path=require("path");const express=require("express");const mongoose=require("mongoose");const {Server}=require("socket.io");const routes=require("./routes");const {registerPersonalRealtime}=require("./realtime/personalRealtime");const sync=require("./security/entitlementSync.service");const crypto=require("crypto");const MarketSnapshot=require("./models/marketSnapshot.model");const marketValidator=require("./services/marketDataValidator.service");const macroCollector=require("./services/macroCollector.service");const recordatoriosCobro=require("./services/recordatoriosCobro.service");const flujoCaja=require("./services/flujoCajaPersonal.service");
const {auditarIndicesMongoV81}=require("./security/auditoriaIndicesMongoV81.service");
const Transaccion=require("./models/TransaccionPersonal");
const ReservaCuota=require("./models/reservaCuotaRecurrente.model");
const VinculoHistorico=require("./models/vinculoHistoricoV81.model");
const {auditarPrivilegiosLedgerPersonal}=require("./security/ledgerPersonalDbPrivileges.service");
const {exigirIndices}=require("./services/registradorCompensacionPersonal.service");
const {crearTrabajoAuxiliar}=require("./services/trabajoAuxiliarPersonal.service");
const REQUIRED=["PERSONAL_MARKET_INGEST_SECRET","PERSONAL_MONGO_URI","PERSONAL_JWT_SECRET","PERSONAL_RESET_SECRET","PERSONAL_IDEMPOTENCY_SECRET","PERSONAL_DATA_KEY","PERSONAL_ENTITLEMENT_SYNC_SECRET"];
function validateEnv(){const missing=REQUIRED.filter(k=>!process.env[k]);if(missing.length)throw new Error("Configuración personal incompleta: "+missing.join(","));const key=Buffer.from(process.env.PERSONAL_DATA_KEY,"base64");if(key.length!==32)throw new Error("PERSONAL_DATA_KEY debe ser base64 de 32 bytes");}
let indicesVerificados=false;
let privilegiosVerificados=false;
function buildApp(){const app=express();app.disable("x-powered-by");app.set("trust proxy",1);app.use(express.json({limit:"256kb",strict:true}));app.use(express.urlencoded({extended:false,limit:"64kb",parameterLimit:100}));app.post("/internal/market/snapshots",async(req,res)=>{try{const raw=JSON.stringify(req.body),sig=String(req.get("x-gruk-signature")||""),expected=crypto.createHmac("sha256",process.env.PERSONAL_MARKET_INGEST_SECRET).update(raw).digest("hex");if(sig.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return res.status(401).json({ok:false,error:"Firma inválida"});const rows=Array.isArray(req.body)?req.body:[req.body];if(!rows.length||rows.length>100)return res.status(400).json({ok:false,error:"Lote inválido"});for(const x of rows){try{marketValidator.validateSnapshot(x)}catch(v){return res.status(400).json({ok:false,error:v.message})}if(!x.riesgo)return res.status(400).json({ok:false,error:"Snapshot sin clasificación de riesgo"});}await MarketSnapshot.insertMany(rows,{ordered:true});return res.status(201).json({ok:true,insertados:rows.length});}catch(e){return res.status(e?.code===11000?409:500).json({ok:false,error:e?.code===11000?"Snapshot duplicado":"Error de ingestión"});}});app.post("/internal/entitlements/sync",async(req,res)=>{try{if(!sync.verify(req.body,req.get("x-gruk-signature")))return res.status(401).json({ok:false,error:"Firma inválida"});return res.json(await sync.apply(req.body));}catch(e){return res.status(e.statusCode||500).json({ok:false,error:e.statusCode?e.message:"Error de sincronización"});}});app.get("/healthz",(_req,res)=>{const ok=mongoose.connection.readyState===1&&indicesVerificados&&privilegiosVerificados;return res.set("Cache-Control","no-store").status(ok?200:503).json({ok,service:"gruk-finanzas-personales"});});app.use("/api",routes);app.use("/api",(err,_req,res,_next)=>{console.error("[FIN_PERSONAL_API]",err.message);return res.status(err.statusCode||500).json({ok:false,error:err.statusCode?err.message:"Error interno"});});app.use((req,res,next)=>{if(req.path==="/"||req.path==="/finanzas-personales.js"||req.path==="/finanzas-personales.css"||req.path==="/finanzas-personales.html"){res.set("Cache-Control","no-store, max-age=0");res.set("Pragma","no-cache");}next();});app.use(express.static(path.join(__dirname,"../../public"),{index:false}));app.get("/",(_req,res)=>res.sendFile(path.join(__dirname,"../../public/finanzas-personales.html")));return app;}
async function start(){indicesVerificados=false;privilegiosVerificados=false;validateEnv();const app=buildApp(),server=http.createServer(app),io=new Server(server,{maxHttpBufferSize:256000,cors:{origin:false}});registerPersonalRealtime(io);try{await mongoose.connect(process.env.PERSONAL_MONGO_URI,{
 autoIndex:false,autoCreate:false,...(process.env.PERSONAL_MONGO_DB?{dbName:process.env.PERSONAL_MONGO_DB}:{})
});
await require("./security/baseOperativaPersonal.service").exigirBaseOperativa(mongoose.connection.db);
const privilegios=await auditarPrivilegiosLedgerPersonal(mongoose.connection.db);
console.log("[GRUK_PRIVILEGIOS_PERSONAL]",JSON.stringify(privilegios));
privilegiosVerificados=privilegios.compatible===true;
if(!privilegiosVerificados)throw new Error("PRIVILEGIOS_FINANCIEROS_NO_VERIFICADOS");
await recordatoriosCobro.exigirIndices();
const auditoria=await auditarIndicesMongoV81({
 transacciones:Transaccion,reservas:ReservaCuota,vinculos:VinculoHistorico
});console.log("[GRUK_INDICES_V81]",JSON.stringify(auditoria));
try{await require("./services/operacionTarjetaRecuperablePersonal.service").exigirIndices();await require("./services/calendarioIngresoPersonal.service").exigirIndices();await require("./services/capturaCopilotPersonal.service").exigirIndices();await require("./services/cicloInversionPersonal.service").exigirIndices();await require("./services/cicloActivoPersonal.service").exigirIndices();await require("./services/creacionInversionRecuperablePersonal.service").exigirIndices();await require("./services/creacionActivoRecuperablePersonal.service").exigirIndices();await require("./services/cicloCuentaPersonal.service").exigirIndices();await require("./services/conciliacionCuentaPersonal.service").exigirIndices();await require("./services/creacionCuentaRecuperablePersonal.service").exigirIndices();await require("./services/creacionPrestamoRecuperablePersonal.service").exigirIndices();await exigirIndices();await require("./services/retiroDeudaPersonal.service").exigirIndices();await require("./services/creditoLegacyRecuperablePersonal.service").exigirIndices();await require("./services/correccionPrestamoPersonal.service").exigirIndices();await require("./services/reciboAprobacionPersonal.service").exigirIndices();}catch{throw new Error("INDICES_FINANCIEROS_NO_VERIFICADOS");}
indicesVerificados=auditoria.integridadIndices==="VERIFICADA";
if(!indicesVerificados){
 console.error("[GRUK_INDICES_V81] Índices de seguridad no verificados: servicio personal no inicia.");
 throw new Error("INDICES_FINANCIEROS_NO_VERIFICADOS");
}
const port=Number(process.env.PORT||process.env.PERSONAL_PORT||3100);if(!Number.isInteger(port)||port<1||port>65535)throw new Error("Puerto personal inválido");await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"0.0.0.0",resolve);});console.log("GRUK Finanzas Personales escuchando en",port);
// Estos trabajos son auxiliares. No deben bloquear el arranque ni la
// disponibilidad del API si el proveedor externo o un lote tarda en responder.
Promise.resolve().then(()=>macroCollector.persistColombia())
 .then(()=>console.log("GRUK macro CO actualizado"))
 .catch(e=>console.error("[MACRO_COLLECTOR]",e.message));
const runCobros=crearTrabajoAuxiliar(()=>recordatoriosCobro.ejecutar(),
 ()=>console.error("[RECORDATORIOS_COBRO]","TRABAJO_NO_CONFIRMADO"));
void runCobros();
const recordatoriosTimer=setInterval(runCobros,60*60*1000);recordatoriosTimer.unref();
const runOutbox=crearTrabajoAuxiliar(async()=>{
 const informe=await flujoCaja.republicarPendientesConInforme(100);
 console.log("[FIN_PERSONAL_OUTBOX_LOTE]",JSON.stringify(informe));
 if(informe.fallidos||informe.sinConfirmacion)console.error("[FIN_PERSONAL_OUTBOX]","LOTE_SIN_CONFIRMACION_COMPLETA");
},
 ()=>console.error("[FIN_PERSONAL_OUTBOX]","TRABAJO_NO_CONFIRMADO"));
void runOutbox();
const outboxTimer=setInterval(runOutbox,60*1000);outboxTimer.unref();
return{app,server,io};
}catch(error){
 indicesVerificados=false;privilegiosVerificados=false;
 await new Promise(resolve=>io.close(()=>resolve()));
 await mongoose.disconnect();throw error;
}}
if(require.main===module)start().catch(err=>{console.error("[FIN_PERSONAL_BOOT]",err.message);process.exit(1);});
module.exports={buildApp,start,validateEnv};
