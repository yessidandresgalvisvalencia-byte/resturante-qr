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
    // Independent bounded integrity sweep; no accounting writes or new collections.
    if(process.env.GRUK_AUDITORIA_CADENA==="true"){
      const {auditarCadenaEmpresa}=require("../../core/finanzas/auditoriaCadena.service");
      let cursorCadena=null;
      cron.schedule("35 * * * *",async()=>{
        try{
          const empresas=await Empresa.find({estado:"activa",...(cursorCadena?{_id:{$gt:cursorCadena}}:{})}).select("_id").sort({_id:1}).limit(10).maxTimeMS(5000).lean();
          for(const empresa of empresas){
            const empresaId=String(empresa._id);
            try{
              let r;
              try{r=await auditarCadenaEmpresa({empresaId});}catch{r={estado:"NO_EVALUABLE",codigo:"CADENA_VERIFICACION_FALLIDA"};}
              const {persistirIncidenteCadena}=require("../../core/finanzas/auditoriaCadena.service");
              const fecha=new Date().toISOString();
              await coordinar({empresaId,ejecutar:async({protegido})=>{
                await protegido(session=>persistirIncidenteCadena({empresaId,resultado:r,fecha},{session,Empresa}));
              }});
              if(r.estado!=="SATISFACTORIO"){
                console.warn("[GRUK AUDITORIA] integridad",{empresaId,estado:r.estado,codigo:r.codigo});
                const {clasificarIncidenteCadena}=require("../../core/finanzas/auditoriaCadena.service");
                const {entregarAlertasAuditoria}=require("../../core/finanzas/auditoriaSocket.service");
                const diagnostico=clasificarIncidenteCadena(r);
                // Company-wide integrity incident: only authenticated owners, never branch admins.
                const sockets=io?.of("/")?.sockets;
                const sedes=new Set();
                if(sockets)for(const s of sockets.values())if(s.connected&&s.auth?.empresaId===empresaId&&s.auth.rol==="DUEÑO"&&typeof s.auth.sedeId==="string")sedes.add(s.auth.sedeId);
                const alertas=[...sedes].map(sedeId=>({empresaId,sedeId,soloDueno:true,clave:require("node:crypto").createHash("sha256").update(JSON.stringify(["CADENA",empresaId,sedeId,r.codigo])).digest("hex"),control:"INTEGRIDAD_CADENA",tipo:"INCIDENTE_INTEGRIDAD",prioridad:diagnostico.nivel,codigo:r.codigo}));
                await coordinar({empresaId,ejecutar:async({protegido})=>entregarAlertasAuditoria(io,alertas,{autorizarEmision:async()=>{try{return await protegido(async()=>true)===true;}catch{return false;}}})});
              }
            }catch{console.error("[GRUK AUDITORIA] integridad no disponible",{empresaId});}
            cursorCadena=empresa._id;
          }
          if(empresas.length<10)cursorCadena=null;
        }catch{console.error("[GRUK AUDITORIA] barrido integridad no disponible");}
      },{noOverlap:true});
    }
    const cursores = new Map();
    const reevaluar = process.env.GRUK_AUDITORIA_FINANCIERA_REEVALUAR === "true";
    cron.schedule("15 * * * *", async () => {
      try {
        const resultado = await ciclo();
        const { entregarAlertasAuditoria } = require('../../core/finanzas/auditoriaSocket.service');
        const pendientes = emisiones.pendientes(resultado.alertas || []);
        const {registrarRecepcion,recuperarRecepciones}=require("../../core/finanzas/auditoriaRecepciones.service");
        const grupos=new Map();
        for(const alerta of pendientes){
          if(!grupos.has(alerta.empresaId))grupos.set(alerta.empresaId,[]);
          grupos.get(alerta.empresaId).push(alerta);
        }
        const entrega={entregas:0,clavesConfirmadas:[]};
        let erroresRecepcion=0;
        for(const [empresaId,alertas] of grupos){
          try{
            await coordinar({empresaId,ejecutar:async({protegido})=>{
              const previas=persistir?new Set(await recuperarRecepciones(alertas,new Date())):new Set();
              const candidatas=alertas.filter(a=>!previas.has(a.clave));
              // Socket.IO is deliberately outside retryable Mongo transactions.
              const lote=await entregarAlertasAuditoria(io,candidatas,{autorizarEmision:async alerta=>{
                if(alerta.empresaId!==empresaId)return false;
                try{return await protegido(async()=>true)===true;}catch{return false;}
              }});
              entrega.entregas+=lote.entregas||0;
              const confirmadas=new Set(lote.clavesConfirmadas||[]);
              const fechaRecepcion=new Date();
              for(const alerta of candidatas){
                if(!confirmadas.has(alerta.clave))continue;
                try{
                  if(persistir){
                    const r=await protegido(session=>registrarRecepcion(alerta,fechaRecepcion,{session}));
                    if(!["REGISTRADO","YA_REGISTRADO"].includes(r.estado))throw Error("RECEPCION_NO_PERSISTIDA");
                  }
                  entrega.clavesConfirmadas.push(alerta.clave);
                  emisiones.registrar([alerta.clave]);
                }catch{erroresRecepcion++;}
              }
            }});
          }catch{erroresRecepcion++;}
        }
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
