"use strict";

const {
  obtenerUltimaDecision,
  procesarOrden,
  obtenerAuditoria,
  obtenerPlanesPagoDecision,
  confirmarItemPlanPago
} = require("./cerebro.service");

function responderError(res, error, operacion) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      ok: false,
      error: error.message
    });
  }

  console.error(`Cerebro ${operacion}:`, error);
  return res.status(500).json({
    ok: false,
    error: "Error procesando solicitud del Cerebro"
  });
}

async function ultimaDecision(req, res) {
  try {
    const decision = await obtenerUltimaDecision(req.auth);
    return res.json({
      ok: true,
      decision: decision || null
    });
  } catch (error) {
    return responderError(res, error, "ultima decision");
  }
}

async function confirmarItemPlan(req, res) {
  try {
    const plan =
      await confirmarItemPlanPago({
        auth:
          req.auth,
        planId:
          req.params.planId,
        itemId:
          req.params.itemId
      });

    return res.json({
      ok: true,
      plan
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "confirmar item de plan de pago"
    );
  }
}

async function planesPagoDecision(req, res) {
  try {
    const planes =
      await obtenerPlanesPagoDecision(
        req.auth,
        req.params.decisionId
      );

    return res.json({
      ok: true,
      planes
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "planes de pago"
    );
  }
}

async function auditoriaCerebro(req, res) {
  try {
    const eventos = await obtenerAuditoria(req.auth, req.query?.limit);
    return res.json({ ok: true, eventos });
  } catch (error) {
    return responderError(res, error, "auditoria");
  }
}

function crearProcesadorOrden(accion, operacion) {
  return async function procesar(req, res) {
    try {
      const orden = await procesarOrden({
        auth: req.auth,
        decisionId: req.params.decisionId,
        ordenId: req.params.ordenId,
        accion
      });

      return res.json({
        ok: true,
        orden
      });
    } catch (error) {
      return responderError(res, error, operacion);
    }
  };
}

const aprobarOrden = crearProcesadorOrden("APROBAR", "aprobar orden");
const rechazarOrden = crearProcesadorOrden("RECHAZAR", "rechazar orden");

// Financial audit uses authenticated branch scope only; no client tenant overrides.
async function auditoriaFinanciera(req,res) {
  res.set("Cache-Control","no-store");
  const auth=req.auth;
  if(!auth?.empresaId || !auth?.sedeId) return res.status(403).json({ok:false,error:"SEDE_AUTENTICADA_REQUERIDA"});
  if(!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)) return res.status(403).json({ok:false,error:"ROL_AUDITORIA_NO_AUTORIZADO"});
  const q=req.query||{};
  if(Object.keys(q).some(k=>!["cuentaId","desde","hasta","intencion"].includes(k)) ||
     (q.intencion!==undefined && !["RIESGOS","RENTABILIDAD","LIQUIDEZ","FISCAL","CIERRE","ANOMALIAS"].includes(q.intencion)) ||
     typeof q.cuentaId!=="string" || !/^[a-f0-9]{24}$/i.test(q.cuentaId) ||
     ![q.desde,q.hasta].every(v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v))) return res.status(400).json({ok:false,error:"PARAMETROS_INVALIDOS"});
  const desde=new Date(q.desde),hasta=new Date(q.hasta);
  if(!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde.toISOString().replace(".000Z","Z")!==q.desde||hasta.toISOString().replace(".000Z","Z")!==q.hasta||desde>=hasta||hasta-desde>32*86400000) return res.status(400).json({ok:false,error:"PERIODO_INVALIDO"});
  try {
    const {ejecutarAuditoriaFinanciera}=require("../../core/finanzas/auditoriaOrquestador.service");
    const informe=await ejecutarAuditoriaFinanciera({scope:{empresaId:auth.empresaId,sedeId:auth.sedeId,cuentaId:q.cuentaId,moneda:"COP"},desde,hasta});
    if(informe.cobertura==="CUENTA_NO_DISPONIBLE") return res.status(404).json({ok:false,error:"CUENTA_NO_DISPONIBLE"});
    const {interpretarAuditoria}=require("../neurons/finanzas.neuron");
    const {interpretarContextoAuditoria}=require("./auditoriaContexto.service");
    return res.json({ok:true,informe,evidenciaCerebro:interpretarAuditoria({auth,informe}),...(q.intencion===undefined?{}:{interpretacion:interpretarContextoAuditoria({auth,informe,intencion:q.intencion})})});
  } catch {return res.status(500).json({ok:false,error:"AUDITORIA_NO_DISPONIBLE"});}
}

async function auditoriaOperativa(req,res){
 res.set("Cache-Control","no-store");
 const a=req.auth,q=req.query||{};
 if(!require("../../core/operaciones/auditoriaOperativaActivacion.service").permiteOperativa("API",req.auth?.empresaId))return res.status(404).json({ok:false,error:"AUDITORIA_OPERATIVA_NO_HABILITADA"});
 if(!a||!["DUEÑO","ADMIN_SEDE"].includes(a.rol)||!["ADMIN","PERSONAL","RESTAURANTE","USUARIO"].includes(a.identityType)||![a.empresaId,a.sedeId].every(v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v)))return res.status(403).json({ok:false,error:"ALCANCE_NO_AUTORIZADO"});
 const {intents,interpretarOperativa}=require("./auditoriaOperativaContexto.service");
 if(Object.keys(q).some(k=>!["desde","hasta","intencion"].includes(k))||!Object.hasOwn(intents,q.intencion??"RESUMEN")||![q.desde,q.hasta].every(v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)))return res.status(400).json({ok:false,error:"PARAMETROS_INVALIDOS"});
 const desde=new Date(q.desde),hasta=new Date(q.hasta);
 if(!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde.toISOString().replace(".000Z","Z")!==q.desde||hasta.toISOString().replace(".000Z","Z")!==q.hasta||desde>=hasta||hasta>new Date()||hasta-desde>32*86400000)return res.status(400).json({ok:false,error:"PERIODO_INVALIDO"});
 try{
  const {ejecutarAuditoriaOperativa}=require("../../core/operaciones/auditoriaOperativaLectura.service");
  const informe=await ejecutarAuditoriaOperativa({auth:a,desde,hasta});
  if(!informe.scope)return res.status(informe.codigo==="SEDE_NO_DISPONIBLE"?404:503).json({ok:false,error:"AUDITORIA_OPERATIVA_NO_DISPONIBLE"});
  return res.json({ok:true,interpretacion:interpretarOperativa({auth:a,informe,intencion:q.intencion??"RESUMEN"})});
 }catch{return res.status(503).json({ok:false,error:"AUDITORIA_OPERATIVA_NO_DISPONIBLE"});}
}

async function alertasOperativas(req,res){
 res.set("Cache-Control","no-store");
 if(!require("../../core/operaciones/auditoriaOperativaActivacion.service").permiteOperativa("API",req.auth?.empresaId))return res.status(404).json({ok:false,error:"AUDITORIA_OPERATIVA_NO_HABILITADA"});
 const a=req.auth;
 if(!a||!["DUEÑO","ADMIN_SEDE"].includes(a.rol)||!["ADMIN","PERSONAL","RESTAURANTE","USUARIO"].includes(a.identityType)||![a.empresaId,a.sedeId].every(v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v)))return res.status(403).json({ok:false,error:"ALCANCE_NO_AUTORIZADO"});
 if(Object.keys(req.query||{}).length)return res.status(400).json({ok:false,error:"PARAMETROS_INVALIDOS"});
 try{
  const Sede=require("../../models/sede"),Outbox=require("../../models/AuditoriaOperativaOutbox");
  const {mensajeOperativo}=require("../../core/operaciones/auditoriaOperativaMensaje.service");
  if(!await Sede.exists({_id:a.sedeId,empresaId:a.empresaId}).maxTimeMS(5000))return res.status(404).json({ok:false,error:"SEDE_NO_DISPONIBLE"});
  const rows=await Outbox.find({empresaId:a.empresaId,sedeId:a.sedeId}).select("clave control prioridad tipo medicion mejora estado createdAt").sort({_id:-1}).limit(50).maxTimeMS(5000).lean();
  return res.json({ok:true,alertas:rows.map(x=>({clave:x.clave,control:x.control,prioridad:x.prioridad,tipo:x.tipo||"NUEVO",estado:x.estado,fecha:x.createdAt,...mensajeOperativo(x)}))});
 }catch{return res.status(503).json({ok:false,error:"ALERTAS_NO_DISPONIBLES"});}
}

module.exports = {
  alertasOperativas,
  auditoriaOperativa,
  auditoriaFinanciera,
  ultimaDecision,
  auditoriaCerebro,
  planesPagoDecision,
  confirmarItemPlan,
  aprobarOrden,
  rechazarOrden
};
