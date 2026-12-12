const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config();
const http = require("http");
const { Server } = require("socket.io");
const { createSocketAuthMiddleware } = require("./core/auth/socketAuth.middleware");
const eventBus = require("./core/eventos/eventBus");
const { registrarFinanzasListener } = require("./intelligence/listeners/finanzas.listener");
const { registrarCajaListener } = require("./intelligence/listeners/caja.listener");
const { registrarJuntaVivaListener } = require("./intelligence/listeners/juntaViva.listener");
const { registrarAgendaFinancieraListener } = require("./intelligence/listeners/agendaFinanciera.listener");
const estadisticasRoutes = require("./routes/estadisticas");
const restaurantRoutes = require("./routes/restaurants");
const onboardingRoutes = require("./routes/onboarding");
const facturacionRoutes = require("./routes/facturacion");
const pagosRoutes = require("./routes/pagos");
const { accesoEmpresarialGratis } = require("./core/comercial/grukFreeAccess.service");
const facturacionCoreRoutes = require("./core/facturacion/facturacion.routes");
const { registrarFacturacionListener } = require("./core/facturacion/facturacion.listener");
const laboralRoutes = require("./routes/laboral");
const gastosRoutes = require("./routes/gastos");
const finanzasRoutes = require("./routes/finanzas");
const productosServiciosRoutes = require("./routes/productosServicios");
const comprasRoutes = require("./routes/compras");
const cerebroRoutes = require("./routes/cerebro");
const juntaRoutes = require("./routes/junta");
const memoriaRoutes = require("./routes/memoria");
const tesoreriaRoutes = require("./routes/tesoreria");
const configuracionInteligenciaRoutes = require("./routes/configuracionInteligencia");
const ejecutivoRoutes = require("./routes/ejecutivo");
const iniciarCerebroJob = require("./shared/jobs/cerebro.job");
const iniciarCajaJob = require("./shared/jobs/caja.job");
const iniciarMemoriaJob = require("./shared/jobs/memoria.job");
const app = express();
app.disable("x-powered-by");
const {registerHttpHealthRoutes}=require("./core/health/httpHealth.routes");
registerHttpHealthRoutes(app,mongoose,{version:require("./package.json").version});
require("./core/health/storagePhaseOne.routes").registerStoragePhaseOne(app);

const { securityHeaders, noStore } = require("./core/security/httpSecurity.middleware");
const rateLimit = require("./core/security/rateLimit.middleware");
app.set("trust proxy", 1);
app.use(securityHeaders);
app.use("/api", noStore, rateLimit({ windowMs: 60 * 1000, max: 180 }));
app.use(express.json({ limit: "1mb", strict: true }));
app.use(express.urlencoded({ extended: false, limit: "256kb", parameterLimit: 200 }));
const inventarioRoutes =
require("./routes/inventario");
const recetasRoutes = require("./routes/recetas");
app.use("/api/recetas", recetasRoutes);
app.use("/api/sync", require("./routes/sync"));
const mensajesLaboralRoutes = require("./routes/mensajesLaboral");

const iniciarJobSuscripciones = require("./jobs/suscripciones");
const apiRoutes = require("./routes/API");

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

const io = new Server(server, { maxHttpBufferSize: 1e6, cors: { origin: false } });

app.set("io", io);

registrarCajaListener();
registrarFinanzasListener();
registrarAgendaFinancieraListener();
registrarJuntaVivaListener();
registrarFacturacionListener();
eventBus.on("VENTA_COMPLETADA", (event) => {
  console.log(
    "[GRUK EVENT] VENTA_COMPLETADA",
    {
      ventaId: event.payload.ventaId?.toString(),
      empresaId: event.payload.empresaId?.toString(),
      sedeId: event.payload.sedeId?.toString() || null,
      total: event.payload.total,
      occurredAt: event.occurredAt
    }
  );
});

// Legacy subscription pages cannot collect card information in the free phase.
app.use((req,res,next)=>{
 if(req.method==="GET"&&accesoEmpresarialGratis()){
  if(req.path==="/registro-restaurante.html")return res.redirect(302,"/registro-empresa.html");
  if(["/pago-empresa.html","/pago-suscripcion.html","/pago-suscripcion"].includes(req.path))
   return res.redirect(302,"/login-empresa.html");
 }
 return next();
});
app.use(express.static("public"));
app.use("/estadisticas", estadisticasRoutes);
app.use("/api/restaurants", restaurantRoutes);
// Canonical enterprise entry; existing enterprise identities never fall back on bad credentials.
app.post("/api/onboarding/login", async (req,res,next)=>{
  try {
    const usuario=String(req.body?.usuario||"").trim();
    const password=req.body?.password;
    if(
      !usuario ||
      usuario.length>120 ||
      !require("./core/auth/passwordPolicy").passwordCompatible(password)
    )return res.status(400).json({
      ok:false,
      error:"Credenciales inválidas. Verifica la longitud de la contraseña."
    });
    const identity=await require("./models/usuario").exists({usuario});
    if(identity)return next();
    req.url="/admin/login";
    return apiRoutes(req,res,next);
  } catch(error){return res.status(503).json({ok:false,error:"Autenticación temporalmente no disponible"});}
});
app.use("/api/onboarding", onboardingRoutes);
app.use("/pagos", pagosRoutes);
app.use("/api/facturacion", facturacionRoutes); // legado: no retirar aún
app.use("/api/facturacion-v2", facturacionCoreRoutes);
app.use("/api/gastos", gastosRoutes);

// GRUK Empresarial: Costos centralizados.
// Deshabilitado por defecto.
require("./core/costos/costos.mount")
  .mountEnterpriseCosts(app);

app.use("/api/finanzas", finanzasRoutes);
// P0-06 is disabled unless explicitly enabled and dedicated normalized collections exist.
// Never read legacy cash/stock schemas or derive the expected balance from movements.
require("./core/finanzas/mountP006MongoRoute").mountP006MongoRoute(app, mongoose, {
  enabled: process.env.GRUK_P006_READ_ENABLED === "true",
  collectionNames: {
    movements: "gruk_p006_movements",
    stock: "gruk_p006_stock",
    expected: "gruk_p006_expected"
  }
});
app.use("/api/productos-servicios", productosServiciosRoutes);
app.use("/api/compras", comprasRoutes);
app.use("/api/cerebro", cerebroRoutes);
app.use("/api/junta", juntaRoutes);
app.use("/api/memoria", memoriaRoutes);
app.use("/api/tesoreria", tesoreriaRoutes);
app.use("/api/configuracion-inteligencia", configuracionInteligenciaRoutes);
app.use("/api/ejecutivo", ejecutivoRoutes);
app.use("/api", apiRoutes);
app.use(
"/api/inventario",
inventarioRoutes
);
app.use("/laboral/mensajes", mensajesLaboralRoutes);
app.use("/laboral", laboralRoutes);

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/pago-suscripcion.html", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "pago-suscripcion.html"));
});

app.get("/pago-suscripcion", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "pago-suscripcion.html"));
});

console.log("MONGO_URI EXISTE", !!process.env.MONGO_URI);
mongoose.connection.once("open", () => {
  console.log("GRUK MongoDB:", {
    host: mongoose.connection.host,
    db: mongoose.connection.name
  });
});
async function iniciarAplicacion() {
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI no configurado");
    process.exit(1);
  }

  try {
    await mongoose.connect(
      require("./core/config/mongoUri").normalizeMongoUri(process.env.MONGO_URI),
      process.env.MONGO_DB
        ? { dbName: process.env.MONGO_DB }
        : {}
    );

    console.log("MongoDB conectado");
    // Explicit migration switch: do not change legacy startup behavior until reviewed.
    // If enabled, duplicate ledger keys fail startup before the HTTP listener opens.
    if (process.env.GRUK_OFFLINE_LEDGER_INDEX_BOOTSTRAP === "true") {
      await require("./core/offline/offlineLedgerIndexes.service")
        .ensureOfflineLedgerIndexes(mongoose.connection.db);
      console.log("[GRUK OFFLINE] Índice único de ledger verificado");
    }


    // Keep legacy uniqueness until both replacement indexes are verified.
    // Render may overlap old and new instances; do not enable multisector writes
    // until the migration has completed.
    const EmpleadoLaboral = require("./models/EmpleadoLaboral");
    await EmpleadoLaboral.createCollection();
    await require("./scripts/migrate-laboral-indexes").migrate(EmpleadoLaboral.collection);
    console.log("[GRUK LABORAL] Índices multisectoriales verificados");

    iniciarJobSuscripciones();
    iniciarCajaJob();
    iniciarCerebroJob({ io });
    iniciarMemoriaJob();

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor corriendo en puerto ${PORT}`);
      void require('./core/health/storageVaultProbe.service').runStartupVaultProbe();
       void require('./core/health/storageReadinessProbe.service').runStartupReadiness();
    });
  } catch (err) {
    console.error("Error MongoDB:", err.message);
    process.exit(1);
  }
}

io.use(createSocketAuthMiddleware());

io.on("connection", (socket) => {
  // Only owners subscribe to the tenant-wide room; branch staff cannot read
  // notifications from sibling sites in the same company.
  if (socket.auth.rol === "DUEÑO") {
    socket.join(`empresa-${socket.auth.empresaId}`);
  } else if (socket.auth.sedeId) {
    socket.join(`empresa-${socket.auth.empresaId}-sede-${socket.auth.sedeId}`);
  }
});

iniciarAplicacion();