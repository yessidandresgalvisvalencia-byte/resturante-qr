const express = require("express");
const mongoose = require("mongoose");

const Venta = require("../models/Venta");
const Gasto = require("../models/Gasto");
const Empresa = require("../models/Empresa");
const authMiddleware = require("../core/auth/auth.middleware");
const {
  ROLES_GRUK,
  roleCheck
} = require("../core/auth/roleCheck.middleware");

const { exactFinancialSummary, exactCostCoverage } = require("../core/finance/enterpriseFinancialSummary");

const router = express.Router();

router.get(
  "/resumen/:empresaId",
  authMiddleware,
  roleCheck(ROLES_GRUK.DUENO, ROLES_GRUK.ADMIN_SEDE),
  async (req, res) => {
  try {
    const { empresaId } = req.params;
    const { desde, hasta, sedeId } = req.query;

    // Express may parse repeated/nested query parameters as arrays or objects.
    // Reject them before Date coercion so malformed client input never becomes a 500.
    if (['desde', 'hasta'].some(key => req.query[key] !== undefined && typeof req.query[key] !== 'string')) {
      return res.status(400).json({ ok: false, error: "Parámetros de fecha inválidos" });
    }

    if (String(empresaId) !== String(req.auth.empresaId)) {
      return res.status(403).json({
        ok: false,
        error: "No tienes acceso a la informacion financiera de esta empresa"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(empresaId)) {
      return res.status(400).json({
        ok: false,
        error: "empresaId inválido"
      });
    }

    const empresa = await Empresa.findById(empresaId);

    if (!empresa) {
      return res.status(404).json({
        ok: false,
        error: "Empresa no encontrada"
      });
    }

    // =========================
    // FILTRO DE FECHAS
    // =========================

    const filtroFechaVenta = {};
    const filtroFechaGasto = {};

    if (desde || hasta) {
      filtroFechaVenta.fecha = {};
      filtroFechaGasto.fecha = {};

      if (desde) {
        const fechaDesde = new Date(desde);

        if (isNaN(fechaDesde.getTime())) {
          return res.status(400).json({
            ok: false,
            error: "Fecha 'desde' inválida"
          });
        }

        filtroFechaVenta.fecha.$gte = fechaDesde;
        filtroFechaGasto.fecha.$gte = fechaDesde;
      }

      if (hasta) {
        const fechaHasta = new Date(hasta);

        if (isNaN(fechaHasta.getTime())) {
          return res.status(400).json({
            ok: false,
            error: "Fecha 'hasta' inválida"
          });
        }

        fechaHasta.setHours(23, 59, 59, 999);

        filtroFechaVenta.fecha.$lte = fechaHasta;
        filtroFechaGasto.fecha.$lte = fechaHasta;
      }
    }

    // Reject inverted periods before querying transactional collections.
    if (filtroFechaVenta.fecha?.$gte && filtroFechaVenta.fecha?.$lte &&
        filtroFechaVenta.fecha.$gte > filtroFechaVenta.fecha.$lte) {
      return res.status(400).json({ ok: false, error: "Rango de fechas inválido: desde es posterior a hasta" });
    }

    // =========================
    // FILTROS
    // =========================

    const filtroVentas = {
      empresaId,
      estado: "pagada",
      ...filtroFechaVenta
    };

    const filtroGastos = {
      empresaId,
      estado: "registrado",
      ...filtroFechaGasto
    };

    let sedeEfectiva = sedeId || null;

    if (req.auth.rol === ROLES_GRUK.ADMIN_SEDE) {
      if (!req.auth.sedeId) {
        return res.status(403).json({
          ok: false,
          error: "ADMIN_SEDE requiere una sede autorizada"
        });
      }

      if (sedeId && String(sedeId) !== String(req.auth.sedeId)) {
        return res.status(403).json({
          ok: false,
          error: "No tienes acceso a las finanzas de otra sede"
        });
      }

      sedeEfectiva = req.auth.sedeId;
    }

    if (sedeEfectiva) {
      if (!mongoose.Types.ObjectId.isValid(sedeEfectiva)) {
        return res.status(400).json({
          ok: false,
          error: "sedeId inválido"
        });
      }

      filtroVentas.sedeId = sedeEfectiva;
      filtroGastos.sedeId = sedeEfectiva;
    }

    // =========================
    // CONSULTAR DATOS
    // =========================

    const [ventas, gastos] = await Promise.all([
      Venta.find(filtroVentas).lean(),
      Gasto.find(filtroGastos).lean()
    ]);

    // Optional exact, read-only response. Legacy response remains unchanged.
    if (req.query.precision === "exact") {
      try {
        return res.json({ ok: true, empresa: { id: empresa._id, nombre: empresa.nombre }, resumenExacto: exactFinancialSummary(ventas, gastos), ...(req.query.cobertura === "1" ? { cobertura: exactCostCoverage(ventas) } : {}) });
      } catch (error) {
        if (error instanceof TypeError || error instanceof RangeError) {
          return res.status(422).json({ ok: false, error: "Montos historicos no aptos para calculo exacto", codigo: "FINANZAS_PRECISION_INVALIDA" });
        }
        throw error;
      }
    }

    // =========================
    // CÁLCULOS FINANCIEROS
    // =========================

    const ingresos = ventas.reduce(
      (total, venta) => total + Number(venta.total || 0),
      0
    );

    const totalGastos = gastos.reduce(
      (total, gasto) => total + Number(gasto.monto || 0),
      0
    );

    const resultado = ingresos - totalGastos;

    const margen =
      ingresos > 0
        ? (resultado / ingresos) * 100
        : 0;

    const ticketPromedio =
      ventas.length > 0
        ? ingresos / ventas.length
        : 0;

    res.json({
      ok: true,

      empresa: {
        id: empresa._id,
        nombre: empresa.nombre
      },

      periodo: {
        desde: desde || null,
        hasta: hasta || null
      },

      resumen: {
        ingresos,
        gastos: totalGastos,
        resultado,
        margen: Number(margen.toFixed(2)),
        numeroVentas: ventas.length,
        numeroGastos: gastos.length,
        ticketPromedio: Number(ticketPromedio.toFixed(2))
      }
    });

  } catch (error) {
    console.error("Error calculando finanzas:", error);

    res.status(500).json({
      ok: false,
      error: "Error calculando resumen financiero"
    });
  }
});


/* Isolated planning snapshots: never posted to the accounting ledger.
 * Revision comparison prevents silent replacement by another device. */
const SedePlanificacion = require("../models/sede");
const dominiosPlanificacion = new Set(["costos","centros-costos","deudas","presupuestos"]);
const esquemaPlanificacion = new mongoose.Schema({
  empresaId: {type: mongoose.Schema.Types.ObjectId, required:true},
  sedeId: {type: mongoose.Schema.Types.ObjectId, required:true},
  dominio: {type:String, required:true},
  datos: {type:String, required:true},
  revision: {type:Number, required:true},
  actualizadoPor: {type:String, required:true}
}, {timestamps:true});
esquemaPlanificacion.index({empresaId:1,sedeId:1,dominio:1},{unique:true});
const Planificacion = mongoose.models.PlanificacionFinanciera || mongoose.model("PlanificacionFinanciera", esquemaPlanificacion);
async function alcancePlanificacion(req,res,next) {
  try {
    const {sedeId,dominio}=req.params;
    if (!dominiosPlanificacion.has(dominio) || !/^[a-fA-F0-9]{24}$/.test(sedeId))
      return res.status(400).json({ok:false,error:"Alcance inválido"});
    if (req.auth.rol === ROLES_GRUK.ADMIN_SEDE && req.auth.sedeId !== sedeId)
      return res.status(403).json({ok:false,error:"Sede no autorizada"});
    if (!await SedePlanificacion.exists({_id:sedeId,empresaId:req.auth.empresaId}))
      return res.status(403).json({ok:false,error:"Sede no autorizada"});
    req.planificacionFiltro={empresaId:req.auth.empresaId,sedeId,dominio};
    next();
  } catch(error) { next(error); }
}
const permisosPlanificacion=[authMiddleware,roleCheck(ROLES_GRUK.DUENO,ROLES_GRUK.ADMIN_SEDE),alcancePlanificacion];
router.get("/planificacion/:sedeId/:dominio", ...permisosPlanificacion, async(req,res,next)=>{
  try {
    const registro=await Planificacion.findOne(req.planificacionFiltro).lean();
    res.json({ok:true,revision:registro?.revision ?? 0,datos:registro ? JSON.parse(registro.datos) : null});
  } catch(error) { next(error); }
});
router.put("/planificacion/:sedeId/:dominio", ...permisosPlanificacion, async(req,res,next)=>{
  try {
    const {revision,datos}=req.body || {};
    if (!Number.isSafeInteger(revision) || revision<0 || !Array.isArray(datos) || datos.length>5000)
      return res.status(400).json({ok:false,error:"Datos o revisión inválidos"});
    const serializado=JSON.stringify(datos);
    if (Buffer.byteLength(serializado)>500000) return res.status(413).json({ok:false,error:"Registro demasiado grande"});
    await Planificacion.init();
    const registro=await Planificacion.findOneAndUpdate({...req.planificacionFiltro,revision},
      {$set:{datos:serializado,actualizadoPor:req.auth.usuarioId},$inc:{revision:1}},
      {upsert:revision===0,new:true,runValidators:true});
    if (!registro) return res.status(409).json({ok:false,error:"Conflicto de revisión"});
    res.json({ok:true,revision:registro.revision});
  } catch(error) {
    if(error.code===11000) return res.status(409).json({ok:false,error:"Conflicto de revisión"});
    next(error);
  }
});

// Planning records are not accounting entries. Scope is verified against the existing Sede model.
const Sede = require("../models/sede");
const tiposPlanificacion = new Set(["costos", "centros-costos", "deudas", "presupuestos", "configuracion"]);
router.get("/planificacion/:sedeId/:tipo", authMiddleware,
  roleCheck(ROLES_GRUK.DUENO, ROLES_GRUK.ADMIN_SEDE), async (req,res,next) => {
  try {
    const {sedeId,tipo} = req.params;
    if (!/^[a-fA-F0-9]{24}$/.test(sedeId) || !tiposPlanificacion.has(tipo))
      return res.status(400).json({ok:false,error:"Ámbito inválido"});
    if (req.auth.rol === ROLES_GRUK.ADMIN_SEDE && req.auth.sedeId !== sedeId)
      return res.status(403).json({ok:false,error:"Sede no autorizada"});
    const sede = await Sede.findOne({_id:sedeId,empresaId:req.auth.empresaId}).select("_id").lean();
    if (!sede) return res.status(403).json({ok:false,error:"Sede no autorizada"});
    const id = JSON.stringify([req.auth.empresaId,sedeId,tipo]);
    const registro = await mongoose.connection.collection("planificacion_financiera").findOne({_id:id});
    return res.json({ok:true,revision:registro?.revision ?? 0,datos:registro?.datos ?? null});
  } catch(error) { next(error); }
});
router.put("/planificacion/:sedeId/:tipo", authMiddleware,
  roleCheck(ROLES_GRUK.DUENO, ROLES_GRUK.ADMIN_SEDE), async (req,res,next) => {
  try {
    const {sedeId,tipo} = req.params;
    const {revision,datos} = req.body || {};
    if (!/^[a-fA-F0-9]{24}$/.test(sedeId) || !tiposPlanificacion.has(tipo) ||
        !Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER ||
        !Array.isArray(datos) || datos.length > 2000 || Buffer.byteLength(JSON.stringify(datos)) > 500000)
      return res.status(400).json({ok:false,error:"Datos o revisión inválidos"});
    if (req.auth.rol === ROLES_GRUK.ADMIN_SEDE && req.auth.sedeId !== sedeId)
      return res.status(403).json({ok:false,error:"Sede no autorizada"});
    const sede = await Sede.findOne({_id:sedeId,empresaId:req.auth.empresaId}).select("_id").lean();
    if (!sede) return res.status(403).json({ok:false,error:"Sede no autorizada"});
    // Reject unsafe nested field names before storing planning records.
    function seguro(v) { return v === null || typeof v !== "object" || Object.entries(v).every(([k,x]) => !k.startsWith("$") && !k.includes(".") && !["__proto__","constructor","prototype"].includes(k) && seguro(x)); }
    if (!seguro(datos)) return res.status(400).json({ok:false,error:"Campos inválidos"});
    const id = JSON.stringify([req.auth.empresaId,sedeId,tipo]);
    const col = mongoose.connection.collection("planificacion_financiera");
    const registro = {datos, revision:revision+1, actualizadoAt:new Date(), actualizadoPor:req.auth.usuarioId};
    // Never overwrite a concurrent revision.
    try {
      const resultado = await col.updateOne({_id:id,revision}, {
        $set:registro,
        $setOnInsert:{empresaId:req.auth.empresaId,sedeId,tipo}
      }, {upsert:revision===0});
      if (!resultado.matchedCount && !resultado.upsertedCount)
        return res.status(409).json({ok:false,error:"Conflicto de revisión"});
    } catch(error) {
      if (error.code===11000) return res.status(409).json({ok:false,error:"Conflicto de revisión"});
      throw error;
    }
    return res.json({ok:true,revision:revision+1});
  } catch(error) { next(error); }
});
module.exports = router;