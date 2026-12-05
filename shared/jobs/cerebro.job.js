"use strict";

const cron = require("node-cron");
const Empresa = require("../../models/Empresa");
const { ejecutarCicloEmpresa } = require("../../intelligence/orchestrator/cicloInteligencia");

let iniciado = false;
let cicloEnCurso = false;

async function ejecutarCiclosActivos() {
  if (cicloEnCurso) return;
  cicloEnCurso = true;

  try {
    // INTELLIGENCE es parte estructural de GRUK, no un modulo opcional.
    const empresas = await Empresa.find({ estado: "activa" })
      .select("_id")
      .lean();

    for (const empresa of empresas) {
      try {
        await ejecutarCicloEmpresa(empresa._id, { forzarDecision: true });
      } catch (error) {
        console.error("[GRUK CEREBRO] ciclo empresa fallo", {
          empresaId: String(empresa._id),
          error: error.message
        });
      }
    }
  } catch (error) {
    console.error("[GRUK CEREBRO] job fallo", error);
  } finally {
    cicloEnCurso = false;
  }
}

function iniciarCerebroJob({ io } = {}) {
  if (iniciado) return;
  iniciado = true;

  cron.schedule("0 */3 * * *", () => {
    void ejecutarCiclosActivos();
  });

  // Opt-in until distributed coordination and production gates are verified.
  if (process.env.GRUK_AUDITORIA_FINANCIERA_AUTO === "true" &&
      process.env.NODE_ENV !== "production") {
    const { crearCicloAuditoria } = require("../../core/finanzas/auditoriaAutomatica.service");
    const CuentaTesoreria = require("../../core/finanzas/models/CuentaTesoreria");
    const { registrarHallazgo } = require("../../core/finanzas/auditoriaHistorial.service");
    const { reevaluarObservaciones } = require("../../core/finanzas/auditoriaReevaluacion.service");
    const persistir = process.env.GRUK_AUDITORIA_FINANCIERA_HISTORIAL === "true";
    const { crearControlEmisiones } = require('../../core/finanzas/auditoriaAlertas.service');
    const emisiones = crearControlEmisiones();
    const {crearCoordinacionAuditoria}=require("../../core/finanzas/auditoriaCoordinacion.service");
    const {crearProveedorMongo}=require("../../core/finanzas/auditoriaCoordinacionMongo.service");
    const coordinar=crearCoordinacionAuditoria({proveedor:crearProveedorMongo({Empresa})});
    const ciclo = crearCicloAuditoria({ CuentaTesoreria, registrar: persistir ? registrarHallazgo : null, diferirSupresion: true, coordinar });
    const cursores = new Map();
    const reevaluar = process.env.GRUK_AUDITORIA_FINANCIERA_REEVALUAR === "true";
    cron.schedule("15 * * * *", async () => {
      try {
        const resultado = await ciclo();
        const { entregarAlertasAuditoria } = require('../../core/finanzas/auditoriaSocket.service');
        let pendientes = emisiones.pendientes(resultado.alertas || []);
        const {registrarRecepcion,recuperarRecepciones}=require("../../core/finanzas/auditoriaRecepciones.service");
        if(persistir){
          const previas=new Set(await recuperarRecepciones(pendientes,new Date()));
          pendientes=pendientes.filter(a=>!previas.has(a.clave));
        }
        const entrega = await entregarAlertasAuditoria(io, pendientes);
        const confirmadas=new Set(entrega.clavesConfirmadas || []);
        const fechaRecepcion=new Date();
        let erroresRecepcion=0;
        if(persistir){
          for(const alerta of pendientes){
            if(!confirmadas.has(alerta.clave))continue;
            try{
              const r=await coordinar({empresaId:alerta.empresaId,ejecutar:({protegido})=>protegido(session=>registrarRecepcion(alerta,fechaRecepcion,{session}))});
              if(r.estado!=="COMPLETADO"||!["REGISTRADO","YA_REGISTRADO"].includes(r.resultado?.estado))throw Error("RECEPCION_NO_PERSISTIDA");
            }catch{confirmadas.delete(alerta.clave);erroresRecepcion++;}
          }
        }
        emisiones.registrar([...confirmadas]);
        let revisadas=0, erroresRevision=0;
        if(reevaluar){
          for(const item of resultado.informes.slice(0,2)){
            const scope=item.informe?.scope;
            if(!scope)continue;
            const {empresaId,sedeId,cuentaId}=scope;
            const clave=JSON.stringify([empresaId,sedeId,cuentaId]);
            try{
              const revision=await reevaluarObservaciones({empresaId,sedeId,cuentaId,despuesId:cursores.get(clave),limite:5});
              revisadas+=revision.resultados.length;
              cursores.delete(clave);
              if(revision.continuacion)cursores.set(clave,revision.continuacion);
              if(cursores.size>1000)cursores.delete(cursores.keys().next().value);
            }catch{erroresRevision++;}
          }
        }
        console.info("[GRUK AUDITORIA] ciclo", {
          revisadas, erroresRevision, historial: resultado.historial,
          estado: resultado.estado,
          cuentas: resultado.informes.length,
          emisiones: entrega.entregas,
          clavesConfirmadas: entrega.clavesConfirmadas?.length || 0,
          erroresRecepcion,
          continuacion: Boolean(resultado.continuacion)
        });
      } catch {
        console.error("[GRUK AUDITORIA] ciclo no disponible");
      }
    }, { noOverlap: true });
  }

  // Tras un despliegue no se obliga al dueño a esperar hasta el próximo bloque de 3 horas.
  setImmediate(() => {
    void ejecutarCiclosActivos();
  });
}

module.exports = iniciarCerebroJob;
module.exports.ejecutarCiclosActivos = ejecutarCiclosActivos;
